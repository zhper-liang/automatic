import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import type { DualMemoryStore } from './dual-memory.ts';
import { atomicWriteFile, withFileLock } from './filememo.ts';
import { appendItem, itemBlocks, renderItem } from './memory-items.ts';
import { projectKeyForCwd } from './store.ts';
import type { MemoryCandidate, MemoryItem } from './types.ts';

const profileTemplate = '# Personal Profile & Preferences\n\n- Language: Chinese (concise, direct, low-friction replies)\n- Working style: Prefer concrete drafts and next steps over long lectures.';

export function migrateLegacyV03Memory(dual: DualMemoryStore): void {
  const root = join(dual.stateDir, 'memory');
  if (!existsSync(root)) return;
  withFileLock(join(dual.stateDir, '.memory-migration.lock'), () => {
    if (!existsSync(root)) return;
    const outputs = new Map<string, string>();
    const candidates: MemoryCandidate[] = [];
    function get(target: string): string {
      return outputs.get(target) ?? dual.readMarkdownFile(target)?.content ?? '';
    }
    function merge(target: string, text: string): void {
      const current = get(target);
      if (text.trim() && !current.includes(text.trim())) outputs.set(target, [current.trimEnd(), text.trimEnd()].filter(Boolean).join('\n\n') + '\n');
      else if (current) outputs.set(target, current); // include files written by an interrupted migration in the final commit
    }
    function read(rel: string): string { return readFileSync(join(root, rel), 'utf8'); }
    const handled = new Set<string>();
    const profile = 'long_term/global/user_profile.md';
    const layer = (dir: string, target: string, title: string, cwd?: string) => {
      const itemsPath = dir + '/items.json';
      const items: MemoryItem[] = existsSync(join(root, itemsPath)) ? JSON.parse(read(itemsPath)).items : [];
      if (!Array.isArray(items)) throw new Error('Malformed legacy items: ' + itemsPath);
      handled.add(itemsPath);
      let document = get(target);
      if (cwd && !document.includes('<!-- project-cwd ')) document += `\n<!-- project-cwd ${encodeURIComponent(cwd)} -->\n`;
      for (const item of items) {
        if (typeof item.content !== 'string' || !item.id || !item.createdAt || !item.updatedAt) throw new Error('Malformed memory item: ' + itemsPath);
        const existing = itemBlocks(document).find(b => b.item.id === item.id);
        if (existing) {
          if (existing.item.content !== item.content) throw new Error('Conflicting migrated item: ' + item.id);
          continue;
        }
        const plain = '- ' + item.content;
        const lines = document.split(/\r?\n/);
        const exactIndex = lines.indexOf(plain);
        if (exactIndex >= 0) {
          lines[exactIndex] = renderItem(item);
          document = lines.join('\n');
        } else {
          document = appendItem(document, item);
        }
      }
      if (items.length || cwd) outputs.set(target, document);
      const index = dir + '/index.md';
      if (existsSync(join(root, index))) {
        const derived = '# ' + title + '\n\n' + (items.length ? items.map(i => '- ' + i.content).join('\n') : '_（暂无记忆条目）_');
        const markdown = read(index).replace(/\r\n/g, '\n').trim();
        if (markdown !== derived) merge(target, markdown);
        handled.add(index);
      }
    };
    layer('master', 'long_term/global/persona.md', '主管层记忆 (Master)');
    layer('all-projects', profile, '所有项目通用记忆 (All Projects)');
    if (existsSync(join(root, 'profile.md'))) {
      const raw = read('profile.md').trim();
      if (raw !== profileTemplate) merge(profile, raw.startsWith(profileTemplate) ? raw.slice(profileTemplate.length) : raw);
      handled.add('profile.md');
    }
    if (existsSync(join(root, 'projects'))) {
      for (const dir of readdirSync(join(root, 'projects'), { withFileTypes: true })) {
        if (!dir.isDirectory()) continue;
        const prefix = 'projects/' + dir.name;
        const meta = prefix + '/meta.json';
        const cwd = existsSync(join(root, meta)) ? JSON.parse(read(meta)).cwd : undefined;
        if (cwd !== undefined && typeof cwd !== 'string') throw new Error('Malformed project metadata: ' + meta);
        handled.add(meta);
        layer(prefix, 'long_term/workspaces/' + dir.name + '/rules.md', '项目记忆 (' + (cwd || 'Project') + ')', cwd);
      }
    }
    if (existsSync(join(root, 'candidates.json'))) {
      const list = JSON.parse(read('candidates.json')).candidates;
      if (!Array.isArray(list)) throw new Error('Malformed legacy candidates.json');
      candidates.push(...list);
      handled.add('candidates.json');
    }
    // Never discard an unrecognized legacy file when deleting the old tree.
    function visit(dir: string): void {
      for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
        const rel = dir ? dir + '/' + entry.name : entry.name;
        if (entry.isDirectory()) visit(rel);
        else if (entry.isFile() && handled.has(rel)) continue;
        else if (entry.isFile() && rel.endsWith('.md')) {
          const dest = rel.startsWith('notes/') ? rel : 'notes/legacy/' + rel;
          merge('long_term/global/' + dest, read(rel));
        } else throw new Error('Unrecognized legacy memory file; migration retained original directory: ' + rel);
      }
    }
    visit('');
    const paths = [];
    for (const [target, content] of outputs) {
      const { absPath } = dual.resolveAllowedMarkdownPath(target, ['long_term']);
      if (dual.cache.readText(absPath) !== content) atomicWriteFile(absPath, content, dual.cache);
      paths.push(target.slice('long_term/'.length));
    }
    const cards = [...dual.listProposals('pending'), ...dual.listProposals('archived')];
    for (const candidate of candidates) {
      if (!candidate.content?.trim() || !candidate.id) throw new Error('Malformed legacy candidate');
      const target = candidate.suggestedLayer === 'master' ? 'long_term/global/persona.md'
        : candidate.suggestedLayer === 'project' && candidate.suggestedProject
          ? 'long_term/workspaces/' + projectKeyForCwd(candidate.suggestedProject) + '/rules.md' : profile;
      const sameContent = (value: string) => value.trim().toLowerCase() === candidate.content.trim().toLowerCase();
      const mirror = cards.find(card =>
        (card.candidateId === candidate.id || card.suggestedTarget === target) && sameContent(card.content));
      if (mirror) {
        if (candidate.suggestedProject && !mirror.suggestedProject) {
          dual.annotateProposalProject(mirror, candidate.suggestedProject);
        }
        continue;
      }
      let id = candidate.id;
      while (cards.some(card => card.candidateId === id)) id += '-v03';
      cards.push(dual.createProposal({
        candidateId: id, suggestedTarget: target, suggestedProject: candidate.suggestedProject,
        sourceSession: candidate.source, content: candidate.content, createdAt: candidate.createdAt,
      }));
    }
    dual.commitLegacyMigration(paths);
    rmSync(root, { recursive: true });
  });
}
