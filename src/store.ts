import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { DEFAULT_ENABLED_SKILLS } from './skills.ts';
import type {
  AutopilotSettings,
  FormalMemorySnapshot,
  MemoryCandidate,
  MemoryItem,
  MemoryLayer,
  MemoryNote,
  MemorySearchHit,
  ProjectMemoryGroup,
  Task,
  TaskStatus,
} from './types.ts';

const DEFAULT_PROFILE = `# Personal Profile & Preferences

- Language: Chinese (concise, direct, low-friction replies)
- Working style: Prefer concrete drafts and next steps over long lectures.
`;

const DEFAULT_SETTINGS: AutopilotSettings = {
  autoSelectWorkspace: true,
  wakeMasterOnWorkerDone: false,
  triageEnabled: true,
  enabledSkills: [...DEFAULT_ENABLED_SKILLS],
};

function atomicWrite(filePath: string, content: string): void {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  writeFileSync(tmpPath, content, 'utf8');
  renameSync(tmpPath, filePath);
}

/** Strips `undefined` keys recursively so writes conform strictly to lossless JSON. */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== undefined).map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

export function slugify(text: string): string {
  const cleaned = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'note';
}

export function isOpenTask(task: Task): boolean {
  return ['triage', 'active', 'waiting_user', 'paused'].includes(task.status);
}

export function normalizeProjectCwd(cwd: string): string {
  const trimmed = cwd.trim();
  if (!trimmed || trimmed === '~') return homedir();
  if (trimmed.startsWith('~/')) return resolve(homedir(), trimmed.slice(2));
  return resolve(trimmed);
}

export function projectKeyForCwd(cwd: string): string {
  const normalized = normalizeProjectCwd(cwd);
  const label = slugify(basename(normalized) || 'root').slice(0, 32);
  const hash = createHash('sha256').update(normalized).digest('hex').slice(0, 8);
  return `${label}-${hash}`;
}

function readJson<T>(filePath: string, fallback: T): T {
  if (!existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function renderLayerMarkdown(title: string, items: readonly MemoryItem[]): string {
  const body = items.length ? items.map((item) => `- ${item.content}`).join('\n') : '_（暂无记忆条目）_';
  return `# ${title}\n\n${body}\n`;
}

/**
 * Transparent plain-file storage under `<stateDir>`:
 * - `tasks.json` (persistent task state; never stores runtime `running`)
 * - `settings.json` (board default model/workspace/skills & wake policy)
 * - `memory/candidates.json` (staging hub waiting for user assignment)
 * - `memory/master/`, `memory/all-projects/`, `memory/projects/<key>/`
 */
export class AutopilotStore {
  readonly stateDir: string;
  readonly tasksFile: string;
  readonly settingsFile: string;
  readonly memoryDir: string;
  readonly candidatesFile: string;
  readonly masterMemoryDir: string;
  readonly allProjectsMemoryDir: string;
  readonly projectsMemoryDir: string;
  readonly notesDir: string;
  readonly profileFile: string;

  constructor(stateDir: string) {
    this.stateDir = stateDir;
    this.tasksFile = join(stateDir, 'tasks.json');
    this.settingsFile = join(stateDir, 'settings.json');
    this.memoryDir = join(stateDir, 'memory');
    this.candidatesFile = join(this.memoryDir, 'candidates.json');
    this.masterMemoryDir = join(this.memoryDir, 'master');
    this.allProjectsMemoryDir = join(this.memoryDir, 'all-projects');
    this.projectsMemoryDir = join(this.memoryDir, 'projects');
    this.notesDir = join(this.memoryDir, 'notes');
    this.profileFile = join(this.memoryDir, 'profile.md');

    mkdirSync(this.notesDir, { recursive: true });
    mkdirSync(this.masterMemoryDir, { recursive: true });
    mkdirSync(this.allProjectsMemoryDir, { recursive: true });
    mkdirSync(this.projectsMemoryDir, { recursive: true });

    if (!existsSync(this.tasksFile)) {
      atomicWrite(this.tasksFile, JSON.stringify({ tasks: [] }, null, 2) + '\n');
    }
    if (!existsSync(this.settingsFile)) {
      atomicWrite(this.settingsFile, JSON.stringify(DEFAULT_SETTINGS, null, 2) + '\n');
    }
    if (!existsSync(this.candidatesFile)) {
      atomicWrite(this.candidatesFile, JSON.stringify({ candidates: [] }, null, 2) + '\n');
    }
    if (!existsSync(join(this.masterMemoryDir, 'items.json'))) {
      this.writeLayerItems(this.masterMemoryDir, '主管层记忆 (Master)', []);
    }
    if (!existsSync(join(this.allProjectsMemoryDir, 'items.json'))) {
      const migrated = this.migrateLegacyProfile();
      this.writeLayerItems(this.allProjectsMemoryDir, '所有项目通用记忆 (All Projects)', migrated);
    }
    if (!existsSync(this.profileFile)) {
      atomicWrite(this.profileFile, DEFAULT_PROFILE);
    }
  }

  private migrateLegacyProfile(): MemoryItem[] {
    if (!existsSync(this.profileFile)) return [];
    const nowIso = new Date().toISOString();
    const lines = readFileSync(this.profileFile, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('- '))
      .map((line) => line.slice(2).trim())
      .filter(Boolean);
    return lines.map((content) => ({
      id: randomUUID().slice(0, 8),
      content,
      createdAt: nowIso,
      updatedAt: nowIso,
    }));
  }

  /* ------------------------------ Settings -------------------------------- */

  readSettings(): AutopilotSettings {
    const parsed = readJson<Partial<AutopilotSettings>>(this.settingsFile, {});
    return stripUndefined({
      ...DEFAULT_SETTINGS,
      ...parsed,
      autoSelectWorkspace: parsed.autoSelectWorkspace !== false,
      wakeMasterOnWorkerDone: parsed.wakeMasterOnWorkerDone === true,
      triageEnabled: parsed.triageEnabled !== false,
      enabledSkills: Array.isArray(parsed.enabledSkills) ? parsed.enabledSkills : [...DEFAULT_ENABLED_SKILLS],
    });
  }

  updateSettings(patch: Partial<AutopilotSettings>): AutopilotSettings {
    const current = this.readSettings() as unknown as Record<string, unknown>;
    for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
      if (value === undefined || value === null) {
        delete current[key];
      } else {
        current[key] = value;
      }
    }
    const next: AutopilotSettings = stripUndefined({
      ...DEFAULT_SETTINGS,
      ...(current as Partial<AutopilotSettings>),
      autoSelectWorkspace: current.autoSelectWorkspace !== false,
      wakeMasterOnWorkerDone: current.wakeMasterOnWorkerDone === true,
      triageEnabled: current.triageEnabled !== false,
      enabledSkills: Array.isArray(current.enabledSkills) ? (current.enabledSkills as string[]) : [...DEFAULT_ENABLED_SKILLS],
    });
    atomicWrite(this.settingsFile, JSON.stringify(next, null, 2) + '\n');
    return next;
  }

  /* -------------------------------- Tasks --------------------------------- */

  listTasks(filter?: { status?: TaskStatus | 'open' }): Task[] {
    const all = this.readTasks();
    if (!filter?.status) return all;
    if (filter.status === 'open') {
      return all.filter(isOpenTask);
    }
    return all.filter((task) => task.status === filter.status);
  }

  getTask(id: string): Task | undefined {
    return this.readTasks().find((task) => task.id === id);
  }

  getTaskBySession(sessionId: string): Task | undefined {
    return this.readTasks().find((task) => task.sessionId === sessionId);
  }

  saveTask(task: Task): Task {
    // Never persist transient live runtime projection fields (`running`, `column`).
    const { running: _r, column: _c, ...rest } = task as Task & { running?: unknown; column?: unknown };
    const clean = stripUndefined(rest) as Task;
    const tasks = this.readTasks();
    const index = tasks.findIndex((item) => item.id === clean.id);
    if (index >= 0) {
      tasks[index] = clean;
    } else {
      tasks.push(clean);
    }
    atomicWrite(this.tasksFile, JSON.stringify({ tasks }, null, 2) + '\n');
    return clean;
  }

  updateTask(id: string, patch: Partial<Omit<Task, 'id' | 'createdAt'>>, nowIso: string): Task | undefined {
    const existing = this.getTask(id);
    if (!existing) return undefined;
    const merged: Record<string, unknown> = { ...existing };
    for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
      if (value === undefined) {
        delete merged[key];
      } else {
        merged[key] = value;
      }
    }
    merged.updatedAt = nowIso;
    return this.saveTask(merged as unknown as Task);
  }

  deleteTask(id: string): boolean {
    const tasks = this.readTasks();
    const next = tasks.filter((item) => item.id !== id);
    if (next.length === tasks.length) return false;
    atomicWrite(this.tasksFile, JSON.stringify({ tasks: next }, null, 2) + '\n');
    return true;
  }

  private readTasks(): Task[] {
    const parsed = readJson<{ tasks?: Task[] }>(this.tasksFile, {});
    return Array.isArray(parsed.tasks) ? parsed.tasks : [];
  }

  /* ------------------------- Candidate Staging Hub ------------------------ */

  listCandidates(): MemoryCandidate[] {
    const parsed = readJson<{ candidates?: MemoryCandidate[] }>(this.candidatesFile, {});
    return Array.isArray(parsed.candidates) ? parsed.candidates : [];
  }

  addCandidate(input: Omit<MemoryCandidate, 'id' | 'createdAt'> & { id?: string; createdAt?: string }): {
    candidate: MemoryCandidate;
    deduplicated: boolean;
  } {
    const content = input.content.trim();
    const existingList = this.listCandidates();
    const dup = existingList.find((item) => item.content.trim().toLowerCase() === content.toLowerCase());
    if (dup) return { candidate: dup, deduplicated: true };

    const candidate: MemoryCandidate = stripUndefined({
      id: input.id ?? randomUUID().slice(0, 8),
      content,
      source: input.source.trim() || 'autopilot',
      suggestedLayer: input.suggestedLayer,
      ...(input.suggestedProject ? { suggestedProject: normalizeProjectCwd(input.suggestedProject) } : {}),
      createdAt: input.createdAt ?? new Date().toISOString(),
    });
    atomicWrite(this.candidatesFile, JSON.stringify({ candidates: [candidate, ...existingList] }, null, 2) + '\n');
    return { candidate, deduplicated: false };
  }

  removeCandidate(id: string): MemoryCandidate | undefined {
    const candidates = this.listCandidates();
    const index = candidates.findIndex((item) => item.id === id);
    if (index < 0) return undefined;
    const [removed] = candidates.splice(index, 1);
    atomicWrite(this.candidatesFile, JSON.stringify({ candidates }, null, 2) + '\n');
    return removed;
  }

  /* --------------------------- 3-Layer Memory ----------------------------- */

  listLayerItems(layer: MemoryLayer, projectCwd?: string): MemoryItem[] {
    const dir = this.layerDir(layer, projectCwd, false);
    if (!dir) return [];
    const parsed = readJson<{ items?: MemoryItem[] }>(join(dir, 'items.json'), {});
    return Array.isArray(parsed.items) ? parsed.items : [];
  }

  listFormalMemories(): FormalMemorySnapshot {
    const projects: ProjectMemoryGroup[] = [];
    if (existsSync(this.projectsMemoryDir)) {
      for (const key of readdirSync(this.projectsMemoryDir).sort()) {
        const dir = join(this.projectsMemoryDir, key);
        if (!statSync(dir).isDirectory()) continue;
        const meta = readJson<{ key?: string; cwd?: string }>(join(dir, 'meta.json'), {});
        const parsed = readJson<{ items?: MemoryItem[] }>(join(dir, 'items.json'), {});
        const items = Array.isArray(parsed.items) ? parsed.items : [];
        if (meta.cwd || items.length) {
          projects.push({ key, cwd: meta.cwd ?? key, items });
        }
      }
    }
    return {
      master: this.listLayerItems('master'),
      allProjects: this.listLayerItems('all-projects'),
      projects,
    };
  }

  addFormalItem(layer: MemoryLayer, content: string, nowIso: string, projectCwd?: string): MemoryItem {
    const trimmed = content.trim();
    const dir = this.layerDir(layer, projectCwd, true)!;
    const items = this.listLayerItems(layer, projectCwd);
    const existing = items.find((item) => item.content.trim().toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;

    const item: MemoryItem = {
      id: randomUUID().slice(0, 8),
      content: trimmed,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.writeLayerItems(dir, this.layerTitle(layer, projectCwd), [...items, item]);
    return item;
  }

  updateFormalItem(
    layer: MemoryLayer,
    id: string,
    content: string,
    nowIso: string,
    projectCwd?: string,
  ): MemoryItem | undefined {
    const dir = this.layerDir(layer, projectCwd, false);
    if (!dir) return undefined;
    const items = this.listLayerItems(layer, projectCwd);
    const target = items.find((item) => item.id === id);
    if (!target) return undefined;
    target.content = content.trim();
    target.updatedAt = nowIso;
    this.writeLayerItems(dir, this.layerTitle(layer, projectCwd), items);
    return target;
  }

  deleteFormalItem(layer: MemoryLayer, id: string, projectCwd?: string): MemoryItem | undefined {
    const dir = this.layerDir(layer, projectCwd, false);
    if (!dir) return undefined;
    const items = this.listLayerItems(layer, projectCwd);
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) return undefined;
    const [removed] = items.splice(index, 1);
    this.writeLayerItems(dir, this.layerTitle(layer, projectCwd), items);
    return removed;
  }

  private layerDir(layer: MemoryLayer, projectCwd: string | undefined, ensure: boolean): string | undefined {
    if (layer === 'master') return this.masterMemoryDir;
    if (layer === 'all-projects') return this.allProjectsMemoryDir;
    if (!projectCwd?.trim()) throw new Error('projectCwd is required for project memory layer');
    const normalized = normalizeProjectCwd(projectCwd);
    const key = projectKeyForCwd(normalized);
    const dir = join(this.projectsMemoryDir, key);
    if (!existsSync(dir)) {
      if (!ensure) return undefined;
      mkdirSync(dir, { recursive: true });
      atomicWrite(join(dir, 'meta.json'), JSON.stringify({ key, cwd: normalized }, null, 2) + '\n');
    } else if (ensure && !existsSync(join(dir, 'meta.json'))) {
      atomicWrite(join(dir, 'meta.json'), JSON.stringify({ key, cwd: normalized }, null, 2) + '\n');
    }
    return dir;
  }

  private layerTitle(layer: MemoryLayer, projectCwd?: string): string {
    if (layer === 'master') return '主管层记忆 (Master)';
    if (layer === 'all-projects') return '所有项目通用记忆 (All Projects)';
    return `项目记忆 (${projectCwd ? normalizeProjectCwd(projectCwd) : 'Project'})`;
  }

  private writeLayerItems(dir: string, title: string, items: readonly MemoryItem[]): void {
    atomicWrite(join(dir, 'items.json'), JSON.stringify({ items }, null, 2) + '\n');
    atomicWrite(join(dir, 'index.md'), renderLayerMarkdown(title, items));
  }

  /* -------------------- Legacy & Unified Search Helpers ------------------- */

  readProfile(): string {
    if (!existsSync(this.profileFile)) return DEFAULT_PROFILE;
    return readFileSync(this.profileFile, 'utf8').trim();
  }

  appendProfileBullets(bullets: string[]): boolean {
    const cleaned = bullets.map((item) => item.trim()).filter(Boolean);
    if (!cleaned.length) return false;
    const current = this.readProfile();
    const existingLines = new Set(current.split('\n').map((line) => line.trim().toLowerCase()));
    const fresh = cleaned
      .map((line) => (line.startsWith('- ') ? line : `- ${line}`))
      .filter((line) => !existingLines.has(line.toLowerCase()));
    if (!fresh.length) return false;
    atomicWrite(this.profileFile, `${current}\n${fresh.join('\n')}\n`);
    return true;
  }

  upsertNote(topic: string, content: string, mode: 'append' | 'replace' = 'append'): MemoryNote {
    const slug = slugify(topic);
    const filePath = join(this.notesDir, `${slug}.md`);
    const trimmed = content.trim();
    const nowIso = new Date().toISOString();

    if (existsSync(filePath) && mode === 'append') {
      const prev = readFileSync(filePath, 'utf8').trimEnd();
      if (!prev.includes(trimmed)) {
        atomicWrite(filePath, `${prev}\n\n---\n_Updated ${nowIso}_\n\n${trimmed}\n`);
      }
    } else {
      atomicWrite(filePath, `# ${topic.trim() || slug}\n\n${trimmed}\n`);
    }

    return {
      slug,
      title: topic.trim() || slug,
      path: filePath,
      content: readFileSync(filePath, 'utf8'),
      updatedAt: nowIso,
    };
  }

  listNotes(): MemoryNote[] {
    if (!existsSync(this.notesDir)) return [];
    const entries = readdirSync(this.notesDir).filter((name) => name.endsWith('.md')).sort();
    return entries.map((name) => {
      const filePath = join(this.notesDir, name);
      const content = readFileSync(filePath, 'utf8');
      const firstHeading = content.match(/^#\s+(.+)$/m)?.[1]?.trim();
      const slug = name.replace(/\.md$/, '');
      return {
        slug,
        title: firstHeading ?? slug,
        path: filePath,
        content,
        updatedAt: statSync(filePath).mtime.toISOString(),
      };
    });
  }

  searchNotes(query: string, limit = 5): MemorySearchHit[] {
    const tokens = query
      .normalize('NFKC')
      .toLowerCase()
      .split(/[\s,，。；;、/]+/)
      .filter((token) => token.length >= 2);
    const fallback = query.normalize('NFKC').toLowerCase().trim();
    const terms = tokens.length ? tokens : fallback ? [fallback] : [];
    if (!terms.length) return [];

    const hits: MemorySearchHit[] = [];
    for (const note of this.listNotes()) {
      const titleLower = note.title.toLowerCase();
      const bodyLower = note.content.toLowerCase();
      let score = 0;
      let firstMatchIdx = -1;

      for (const term of terms) {
        if (titleLower.includes(term)) score += 3;
        const idx = bodyLower.indexOf(term);
        if (idx >= 0) {
          score += 1;
          if (firstMatchIdx < 0 || idx < firstMatchIdx) firstMatchIdx = idx;
        }
      }

      if (score > 0) {
        const start = Math.max(0, firstMatchIdx - 80);
        const snippet = note.content.slice(start, start + 360).trim();
        hits.push({ slug: note.slug, title: note.title, path: note.path, score, snippet });
      }
    }

    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }

  searchFormal(
    query: string,
    options?: { cwd?: string; includeMaster?: boolean; limit?: number },
  ): MemorySearchHit[] {
    const terms = query
      .normalize('NFKC')
      .toLowerCase()
      .split(/[\s,，。；;、/]+/)
      .filter((t) => t.length >= 2);
    const fallback = query.normalize('NFKC').toLowerCase().trim();
    const tokens = terms.length ? terms : fallback ? [fallback] : [];
    if (!tokens.length) return [];

    const snapshot = this.listFormalMemories();
    const targetCwd = options?.cwd ? normalizeProjectCwd(options.cwd) : undefined;
    const buckets: Array<{ layer: MemoryLayer; title: string; path: string; projectCwd?: string; items: MemoryItem[] }> = [
      { layer: 'all-projects', title: '所有项目层', path: join(this.allProjectsMemoryDir, 'index.md'), items: snapshot.allProjects },
    ];
    if (options?.includeMaster !== false) {
      buckets.push({ layer: 'master', title: '主管层', path: join(this.masterMemoryDir, 'index.md'), items: snapshot.master });
    }
    for (const proj of snapshot.projects) {
      if (targetCwd && normalizeProjectCwd(proj.cwd) !== targetCwd) continue;
      buckets.push({
        layer: 'project',
        title: `项目 ${proj.cwd}`,
        path: join(this.projectsMemoryDir, proj.key, 'index.md'),
        projectCwd: proj.cwd,
        items: proj.items,
      });
    }

    const hits: MemorySearchHit[] = [];
    for (const bucket of buckets) {
      for (const item of bucket.items) {
        const lower = item.content.toLowerCase();
        const score = tokens.reduce((acc, t) => acc + (lower.includes(t) ? 2 : 0), 0);
        if (score > 0) {
          hits.push(
            stripUndefined({
              slug: item.id,
              title: bucket.title,
              path: bucket.path,
              score,
              snippet: item.content,
              layer: bucket.layer,
              ...(bucket.projectCwd ? { projectCwd: bucket.projectCwd } : {}),
            }),
          );
        }
      }
    }

    const combined = [...hits, ...this.searchNotes(query, options?.limit ?? 5)];
    return combined.sort((a, b) => b.score - a.score).slice(0, options?.limit ?? 5);
  }
}
