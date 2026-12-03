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
export function listBundledSkills(): BundledSkillInfo[] {
  if (!existsSync(BUNDLED_SKILLS_ROOT)) return [];
  const out: BundledSkillInfo[] = [];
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
      dirPath,
      skillFilePath,
    });
  }
  return out;
}

/**
 * Renders the Markdown instructions for any enabled bundled skills so Master & Worker
 * work out-of-the-box without requiring manual symlinks into DSH's global skills folder.
 */
export function renderBundledSkillsBlock(enabledSkills?: readonly string[]): string {
  if (!enabledSkills?.length) return '';
  const wanted = new Set(enabledSkills.map((s) => s.trim()).filter(Boolean));
  if (!wanted.size) return '';

  const blocks: string[] = [];
  for (const info of listBundledSkills()) {
    if (!wanted.has(info.name)) continue;
    const raw = skillCache.readText(info.skillFilePath);
    if (!raw) continue;
    const parsed = skillCache.readParsed(info.skillFilePath, 'bundled-skill-v1', parseFrontmatter) ?? parseFrontmatter(raw);
    blocks.push(
      [
        `### 内置技能：${info.name}`,
        `> 技能目录：\`${info.dirPath}\`（模板位于 \`templates/\`，正反例见 \`examples.md\`，按需用原生读文件工具查看）`,
        '',
        parsed.body,
      ].join('\n'),
    );
  }
  return blocks.join('\n\n').trim();
}
