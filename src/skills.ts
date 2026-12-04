import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FileMemoCache } from './filememo.ts';

export const DEFAULT_BUNDLED_SKILL_NAME = 'autopilot-memory';
export const DEFAULT_ENABLED_SKILLS: readonly string[] = [DEFAULT_BUNDLED_SKILL_NAME];

export interface BundledSkillInfo {
  name: string;
  description: string;
  source: string;
  dirPath: string;
  skillFilePath: string;
}

const BUNDLED_SKILLS_ROOT = fileURLToPath(new URL('../skills', import.meta.url));
const skillCache = new FileMemoCache();

function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) return { meta: {}, body: raw };

  const meta: Record<string, string> = {};
  const lines = match[1]!.split(/\r?\n/);
  let currentKey: string | null = null;
  let blockLines: string[] = [];

  const flushBlock = () => {
    if (currentKey && blockLines.length) {
      meta[currentKey] = blockLines.join(' ').replace(/\s+/g, ' ').trim();
    }
    currentKey = null;
    blockLines = [];
  };

  for (const line of lines) {
    if (currentKey && (/^\s+/.test(line) || !line.trim())) {
      if (line.trim()) blockLines.push(line.trim());
      continue;
    }
    flushBlock();
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (val === '>' || val === '>-' || val === '|' || val === '|-') {
      currentKey = key;
      blockLines = [];
    } else if (key) {
      meta[key] = val.replace(/^["']|["']$/g, '');
    }
  }
  flushBlock();

  return { meta, body: (match[2] ?? '').trim() };
}

/** Lists all skills bundled inside the dsh-autopilot package (`skills/<name>/SKILL.md`). */
export function listBundledSkillDefinitions(): Array<BundledSkillInfo & { content: string; whenToUse: string }> {
  if (!existsSync(BUNDLED_SKILLS_ROOT)) return [];
  const out = [];
  for (const entry of readdirSync(BUNDLED_SKILLS_ROOT, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (!entry.isDirectory()) continue;
    const dirPath = join(BUNDLED_SKILLS_ROOT, entry.name);
    const skillFilePath = join(dirPath, 'SKILL.md');
    const raw = skillCache.readText(skillFilePath);
    if (!raw) continue;
    const parsed = skillCache.readParsed(skillFilePath, 'bundled-skill-v1', parseFrontmatter) ?? parseFrontmatter(raw);
    out.push({
      name: parsed.meta.name || entry.name,
      description: parsed.meta.description || `Bundled dsh-autopilot skill: ${entry.name}`,
      source: 'bundled:dsh-autopilot',
      content: parsed.body,
      whenToUse: parsed.meta.whenToUse || parsed.meta.description || entry.name,
      dirPath,
      skillFilePath,
    });
  }
  return out;
}

export function listBundledSkills(): BundledSkillInfo[] {
  return listBundledSkillDefinitions().map(({ content, whenToUse, ...summary }) => summary);
}

interface SkillSettings {
  enabledSkills?: readonly string[];
  memorySkillEnabled?: boolean;
}

export function resolveEffectiveSkills(settings: SkillSettings): string[] {
  const names = new Set(settings.enabledSkills?.map(name => name.trim()).filter(Boolean));
  if (settings.memorySkillEnabled === false) names.delete(DEFAULT_BUNDLED_SKILL_NAME);
  else names.add(DEFAULT_BUNDLED_SKILL_NAME);
  return [...names];
}

export function renderBundledSkillsBlock(settings: SkillSettings | readonly string[] = {}): string {
  const wanted = resolveEffectiveSkills(Array.isArray(settings) ? { enabledSkills: settings } : settings as SkillSettings);
  return listBundledSkillDefinitions()
    .filter(skill => wanted.includes(skill.name))
    .map(skill => [
      `### 内置技能：${skill.name}`,
      `> 技能目录：\`${skill.dirPath}\`（模板位于 \`templates/\`，正反例见 \`examples.md\`）`,
      '',
      skill.content,
    ].join('\n'))
    .join('\n\n');
}
