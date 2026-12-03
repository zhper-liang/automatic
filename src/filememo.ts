import { createHash } from 'node:crypto';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { dirname } from 'node:path';

interface MemoEntry {
  size: number;
  mtimeMs: number;
  hash: string;
  text: string;
  parsed?: unknown;
  parserKey?: string;
}

const SETTLING_WINDOW_MS = 1_500;
const STALE_LOCK_MS = 15_000;

function sha256(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}

/**
 * Magpie `internal/filememo`-inspired file reader & parser cache.
 * Verifies both filesystem stat AND raw bytes/hash (especially within rapid-write settling windows)
 * so external manual edits to `.md` files are always observed immediately with zero stale snapshots.
 */
export class FileMemoCache {
  private readonly entries = new Map<string, MemoEntry>();

  readText(filePath: string): string | undefined {
    if (!existsSync(filePath)) {
      this.entries.delete(filePath);
      return undefined;
    }

    let st;
    try {
      st = statSync(filePath);
    } catch {
      this.entries.delete(filePath);
      return undefined;
    }

    const cached = this.entries.get(filePath);
    const nowMs = Date.now();
    const withinSettling = Math.abs(nowMs - st.mtimeMs) <= SETTLING_WINDOW_MS;

    // Fast path: stat unchanged and outside rapid-write settling window.
    if (cached && !withinSettling && cached.size === st.size && cached.mtimeMs === st.mtimeMs) {
      return cached.text;
    }

    // Verify raw bytes / hash so same-millisecond writes or external editor saves never go stale.
    const rawBuf = readFileSync(filePath);
    const hash = sha256(rawBuf);
    if (cached && cached.hash === hash) {
      cached.size = st.size;
      cached.mtimeMs = st.mtimeMs;
      return cached.text;
    }

    const text = rawBuf.toString('utf8');
    this.entries.set(filePath, {
      size: st.size,
      mtimeMs: st.mtimeMs,
      hash,
      text,
    });
    return text;
  }

  readParsed<T>(filePath: string, parserKey: string, parser: (text: string) => T): T | undefined {
    const text = this.readText(filePath);
    if (text === undefined) return undefined;
    const entry = this.entries.get(filePath);
    if (entry && entry.parserKey === parserKey && entry.parsed !== undefined) {
      return entry.parsed as T;
    }
    const parsed = parser(text);
    if (entry) {
      entry.parserKey = parserKey;
      entry.parsed = parsed;
    }
    return parsed;
  }

  markWritten(filePath: string, content?: string): void {
    if (content === undefined || !existsSync(filePath)) {
      this.entries.delete(filePath);
      return;
    }
    try {
      const st = statSync(filePath);
      const buf = Buffer.from(content, 'utf8');
      this.entries.set(filePath, {
        size: st.size,
        mtimeMs: st.mtimeMs,
        hash: sha256(buf),
        text: content,
      });
    } catch {
      this.entries.delete(filePath);
    }
  }

  invalidate(filePath?: string): void {
    if (filePath) {
      this.entries.delete(filePath);
    } else {
      this.entries.clear();
    }
  }
}

/** Writes a file atomically (same-directory tmp + renameSync) and updates optional FileMemoCache. */
export function atomicWriteFile(filePath: string, content: string, cache?: FileMemoCache): void {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  writeFileSync(tmpPath, content, 'utf8');
  renameSync(tmpPath, filePath);
  cache?.markWritten(filePath, content);
}

/**
 * Lightweight advisory lock for concurrent same-workspace file updates (e.g. `board.md`).
 * Uses exclusive lockfile creation (`wx`) with stale-lock recovery and guaranteed cleanup.
 */
export function withFileLock<T>(lockPath: string, fn: () => T, timeoutMs = 3_000): T {
  mkdirSync(dirname(lockPath), { recursive: true });
  const deadline = Date.now() + timeoutMs;
  let fd: number | undefined;

  while (fd === undefined) {
    try {
      fd = openSync(lockPath, 'wx');
      writeFileSync(fd, `${process.pid}:${Date.now()}\n`, 'utf8');
      closeSync(fd);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code !== 'EEXIST') throw error;
      try {
        const st = statSync(lockPath);
        if (Date.now() - st.mtimeMs > STALE_LOCK_MS) {
          unlinkSync(lockPath);
          continue;
        }
      } catch {
        continue;
      }
      if (Date.now() >= deadline) {
        throw new Error(`Timed out waiting for file lock: ${lockPath}`);
      }
      // Short synchronous backoff (5ms) using Atomics.wait on a dummy buffer.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }

  try {
    return fn();
  } finally {
    try {
      unlinkSync(lockPath);
    } catch {
      // Ignore already-removed lockfile.
    }
  }
}
