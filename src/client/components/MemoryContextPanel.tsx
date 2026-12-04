import { useEffect, useMemo, useState } from 'react';
import { fetchContextPreview } from '../api.ts';
import { useAutopilotStore } from '../store.ts';
import type { MemoryContextPreview } from '../types.ts';
import { DshSelect, type DshSelectOption } from './DshPrimitives.tsx';
import { shortPath } from './helpers.ts';

const ROLE_OPTIONS: DshSelectOption[] = [
  { value: 'master', label: '总管' },
  { value: 'worker', label: 'Worker' },
];

export function MemoryContextPanel() {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<'master' | 'worker'>('master');
  const [selectedCwd, setSelectedCwd] = useState('');
  const [preview, setPreview] = useState<MemoryContextPreview | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  const workspaces = useMemo(() => {
    const set = new Set<string>([
      ...(snapshot?.workspaces ?? []).map((w) => w.path),
      ...(snapshot?.tasks ?? []).map((t) => t.cwd),
      ...(snapshot?.defaultCwd ? [snapshot.defaultCwd] : []),
    ]);
    return [...set].filter(Boolean);
  }, [snapshot?.workspaces, snapshot?.tasks, snapshot?.defaultCwd]);

  const cwd = workspaces.includes(selectedCwd) ? selectedCwd : workspaces[0] || '';

  const workspaceOptions = useMemo<DshSelectOption[]>(
    () => workspaces.map((path) => ({ value: path, label: shortPath(path), description: path })),
    [workspaces],
  );

  // Only fetch when opened, role/cwd changes, or user explicitly clicks 刷新预览 (no SSE thrashing!)
  useEffect(() => {
    if (!open || (role === 'worker' && !cwd)) return;
    let current = true;
    setPreview(null);
    setError('');
    fetchContextPreview(role, cwd).then(
      (result) => { if (current) setPreview(result); },
      (reason: Error) => { if (current) setError(reason.message); },
    );
    return () => { current = false; };
  }, [open, role, cwd, revision]);

  return (
    <section className="ap-section">
      <div className="ap-section-head">
        <strong style={{ fontSize: 13.5, fontWeight: 500 }}>上下文实时预览</strong>
        <button
          type="button"
          className="ap-btn ap-btn-sm ap-btn-ghost"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? '收起预览' : '展开预览'}
        </button>
      </div>
      {open && (
        <>
          <div className="ap-toolbar-row">
            <DshSelect
              variant="subtle"
              ariaLabel="预览角色"
              value={role}
              options={ROLE_OPTIONS}
              onChange={(val) => setRole(val === 'worker' ? 'worker' : 'master')}
            />
            {role === 'worker' && (
              <DshSelect
                variant="subtle"
                searchable
                ariaLabel="预览工作区"
                value={cwd}
                options={workspaceOptions}
                onChange={setSelectedCwd}
              />
            )}
            <button
              type="button"
              className="ap-btn ap-btn-sm"
              onClick={() => setRevision((n) => n + 1)}
            >
              刷新预览
            </button>
          </div>
          {role === 'worker' && !cwd ? (
            <span className="ap-empty-hint">暂无工作区</span>
          ) : error ? (
            <span className="ap-card-error-text" role="alert">{error}</span>
          ) : preview ? (
            <>
              <span className="ap-pill" style={{ alignSelf: 'flex-start' }}>
                估算 {preview.estimatedTokens} tokens
              </span>
              {preview.sections.map((section, index) => (
                <div key={index} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <strong style={{ fontSize: 12.5, fontWeight: 500 }}>{section.title}</strong>
                  <pre className="ap-preview-box">{section.content}</pre>
                </div>
              ))}
            </>
          ) : (
            <span className="ap-empty-hint">正在生成预览…</span>
          )}
        </>
      )}
    </section>
  );
}
