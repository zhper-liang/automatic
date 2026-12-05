import { createHash } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { atomicWriteFile, FileMemoCache } from './filememo.ts';
import { DEFAULT_ENABLED_SKILLS } from './skills.ts';
import type {
  AutopilotSettings,
  Task,
  TaskStatus,
} from './types.ts';

export const DEFAULT_MEMORY_PROPOSAL_COOLDOWN_MINUTES = 600;

const DEFAULT_SETTINGS: AutopilotSettings = {
  autoSelectWorkspace: true,
  wakeMasterOnWorkerDone: false,
  triageEnabled: true,
  memorySkillEnabled: true,
  memoryProposalCooldownMinutes: DEFAULT_MEMORY_PROPOSAL_COOLDOWN_MINUTES,
  enabledSkills: [...DEFAULT_ENABLED_SKILLS],
};

function normalizeCooldownMinutes(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.min(24 * 60, Math.round(value));
  }
  return DEFAULT_MEMORY_PROPOSAL_COOLDOWN_MINUTES;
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

export class AutopilotStore {
  readonly stateDir: string;
  readonly tasksFile: string;
  readonly settingsFile: string;
  private readonly cache = new FileMemoCache();

  constructor(stateDir: string) {
    this.stateDir = stateDir;
    this.tasksFile = join(stateDir, 'tasks.json');
    this.settingsFile = join(stateDir, 'settings.json');
    mkdirSync(stateDir, { recursive: true });

    if (!existsSync(this.tasksFile)) {
      atomicWriteFile(this.tasksFile, JSON.stringify({ tasks: [] }, null, 2) + '\n', this.cache);
    }
    if (!existsSync(this.settingsFile)) {
      atomicWriteFile(this.settingsFile, JSON.stringify(DEFAULT_SETTINGS, null, 2) + '\n', this.cache);
    }
  }

  private readJson<T>(filePath: string, key: string, fallback: T): T {
    const parsed = this.cache.readParsed<T>(filePath, key, (raw) => {
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    });
    return parsed ?? fallback;
  }

  /* ------------------------------ Settings -------------------------------- */

  readSettings(): AutopilotSettings {
    const parsed = this.readJson<Partial<AutopilotSettings>>(this.settingsFile, 'settings-v1', {});
    return stripUndefined({
      ...DEFAULT_SETTINGS,
      ...parsed,
      autoSelectWorkspace: parsed.autoSelectWorkspace !== false,
      wakeMasterOnWorkerDone: parsed.wakeMasterOnWorkerDone === true,
      triageEnabled: parsed.triageEnabled !== false,
      memorySkillEnabled: parsed.memorySkillEnabled !== false,
      memoryProposalCooldownMinutes: normalizeCooldownMinutes(parsed.memoryProposalCooldownMinutes),
      enabledSkills: Array.isArray(parsed.enabledSkills) ? [...parsed.enabledSkills] : [...DEFAULT_ENABLED_SKILLS],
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
      memorySkillEnabled: current.memorySkillEnabled !== false,
      memoryProposalCooldownMinutes: normalizeCooldownMinutes(current.memoryProposalCooldownMinutes),
      enabledSkills: Array.isArray(current.enabledSkills) ? [...(current.enabledSkills as string[])] : [...DEFAULT_ENABLED_SKILLS],
    });
    atomicWriteFile(this.settingsFile, JSON.stringify(next, null, 2) + '\n', this.cache);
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
    atomicWriteFile(this.tasksFile, JSON.stringify({ tasks }, null, 2) + '\n', this.cache);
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
    atomicWriteFile(this.tasksFile, JSON.stringify({ tasks: next }, null, 2) + '\n', this.cache);
    return true;
  }

  private readTasks(): Task[] {
    const parsed = this.readJson<{ tasks?: Task[] }>(this.tasksFile, 'tasks-v1', {});
    return Array.isArray(parsed.tasks) ? parsed.tasks.map((task) => ({ ...task })) : [];
  }
}
