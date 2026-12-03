import { useEffect, useMemo, useRef, useState } from 'react';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { SnoozeAction } from '../types.ts';
import { ClockIcon, LayersIcon, PlayIcon, RepeatIcon, SlidersIcon, XIcon } from './Icons.tsx';
import {
  buildRecurringTimingPayload,
  computeSnoozeIso,
  decodeModelKey,
  encodeModelKey,
  shortPath,
  WEEKDAY_LABELS,
} from './helpers.ts';

type CreateMode = 'running' | 'triage' | 'once' | 'recurring';

export function CreateTaskModal() {
  const open = useAutopilotStore((s) => s.createModalOpen);
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const schedules = useAutopilotStore((s) => s.schedules);

  const [mode, setMode] = useState<CreateMode>('running');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cwd, setCwd] = useState(''); // empty string = auto (Master selects)
  const [priority, setPriority] = useState(0);
  const [skillsText, setSkillsText] = useState('');
  const [modelKey, setModelKey] = useState('');
  const [effort, setEffort] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // One-shot timed execution state
  const [oncePreset, setOncePreset] = useState<'2h' | 'tomorrow9' | 'nextMon9' | 'custom'>('2h');
  const [customDateTime, setCustomDateTime] = useState('');
  const [onceAction, setOnceAction] = useState<SnoozeAction>('wake_worker');

  // Recurring schedule state (binds directly to DSH native dsh-schedule)
  const [recurKind, setRecurKind] = useState<'daily' | 'weekly' | 'every' | 'cron'>('daily');
  const [clockTime, setClockTime] = useState('09:00');
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [intervalMinutes, setIntervalMinutes] = useState('60');
  const [cronExpr, setCronExpr] = useState('0 9 * * 1-5');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setMode('running');
    setTitle('');
    setDescription('');
    setPriority(0);
    setCwd(snapshot?.settings.autoSelectWorkspace === false ? snapshot.settings.defaultCwd || '' : '');
    setSkillsText((snapshot?.settings.enabledSkills ?? []).join(', '));
    setModelKey(encodeModelKey(snapshot?.settings.workerDefaultModel));
    setEffort(snapshot?.settings.workerDefaultModel?.reasoningEffort ?? '');
    setShowAdvanced(false);
    setOncePreset('2h');
    setCustomDateTime('');
    setOnceAction('wake_worker');
    setRecurKind('daily');
    setClockTime('09:00');
    setWeekdays([1, 2, 3, 4, 5]);
    setIntervalMinutes('60');
    setCronExpr('0 9 * * 1-5');
    setErrorMsg(null);
    const id = window.setTimeout(() => titleRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open, snapshot]);

  const workspaceOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const w of snapshot?.workspaces ?? []) {
      if (w.path) map.set(w.path, w.title && w.title !== w.path ? `${w.title} (${shortPath(w.path)})` : shortPath(w.path));
    }
    for (const w of catalog?.workspaces ?? []) {
      if (w.path && !map.has(w.path)) {
        map.set(w.path, w.title && w.title !== w.path ? `${w.title} (${shortPath(w.path)})` : shortPath(w.path));
      }
    }
    const def = snapshot?.settings.defaultCwd || snapshot?.defaultCwd;
    if (def && !map.has(def)) map.set(def, shortPath(def));
    return [...map.entries()].map(([path, label]) => ({ path, label }));
  }, [catalog, snapshot]);

  const availableEfforts = useMemo(() => {
    if (!modelKey || !catalog?.models?.groups) return [] as string[];
    const spec = decodeModelKey(modelKey);
    if (!spec) return [];
    const grp = catalog.models.groups.find((g) => g.id === spec.provider);
    const mod = grp?.models.find((m) => m.id === spec.model);
    return [...(mod?.reasoning?.supportedEfforts ?? mod?.reasoning?.efforts ?? [])];
  }, [modelKey, catalog]);

  if (!open) return null;

  const selectedSkills = skillsText
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const toggleSkillChip = (name: string) => {
    const next = selectedSkills.includes(name)
      ? selectedSkills.filter((s) => s !== name)
      : [...selectedSkills, name];
    setSkillsText(next.join(', '));
  };

  const toggleWeekday = (num: number) => {
    setWeekdays((prev) => {
      const next = prev.includes(num) ? prev.filter((d) => d !== num) : [...prev, num].sort((a, b) => a - b);
      return next.length ? next : prev;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const model = modelKey ? decodeModelKey(modelKey) : undefined;
      const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai';
      const base = {
        title: title.trim(),
        prompt: description.trim() || title.trim(),
        description: description.trim() || undefined,
        cwd: cwd.trim() || undefined,
        priority,
        model,
        reasoningEffort: model && effort ? effort : undefined,
        skills: selectedSkills,
      };

      if (mode === 'running') {
        await clientStore.createTask({ ...base, startMode: 'running' });
      } else if (mode === 'triage') {
        await clientStore.createTask({ ...base, startMode: 'triage' });
      } else if (mode === 'once') {
        let targetIso: string;
        if (oncePreset === 'custom') {
          const parsed = new Date(customDateTime);
          if (!customDateTime || !Number.isFinite(parsed.getTime())) {
            throw new Error('请选择有效的到期日期时间');
          }
          targetIso = parsed.toISOString();
        } else {
          targetIso = computeSnoozeIso(oncePreset);
        }
        await clientStore.createTask({
          ...base,
          startMode: 'later',
          nextNudgeAt: targetIso,
          snoozeAction: onceAction,
          schedule: {
            mode: 'once',
            summary: onceAction === 'wake_worker' ? '到期自动执行' : '到期浮回提醒',
            nextRunAt: targetIso,
          },
        });
      } else {
        const built = buildRecurringTimingPayload({
          kind: recurKind,
          clockTime,
          weekdays,
          intervalMinutes: Number(intervalMinutes),
          cronExpr,
          timeZone: localTimeZone,
        });
        await clientStore.createTask({
          ...base,
          startMode: 'later',
          schedule: {
            mode: 'recurring',
            summary: built.summary,
            timing: built.timing,
          },
        });
      }

      clientStore.setCreateModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="ap-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) clientStore.setCreateModalOpen(false);
      }}
    >
      <form className="ap-modal" onSubmit={(e) => void handleSubmit(e)}>
        <div className="ap-modal-head">
          <strong className="ap-modal-title">新建看板待办</strong>
          <button
            type="button"
            className="ap-icon-btn"
            aria-label="关闭"
            onClick={() => clientStore.setCreateModalOpen(false)}
          >
            <XIcon size={14} />
          </button>
        </div>

        {/* 4-mode unified execution / automation selector */}
        <div className="ap-mode-grid" role="radiogroup" aria-label="执行与时间绑定模式">
          <button
            type="button"
            className={`ap-mode-card${mode === 'running' ? ' active' : ''}`}
            onClick={() => setMode('running')}
          >
            <PlayIcon size={14} />
            <span className="ap-mode-label">立即执行</span>
            <span className="ap-mode-desc">立刻派发子会话</span>
          </button>
          <button
            type="button"
            className={`ap-mode-card${mode === 'triage' ? ' active' : ''}`}
            onClick={() => setMode('triage')}
          >
            <LayersIcon size={14} />
            <span className="ap-mode-label">先放分诊</span>
            <span className="ap-mode-desc">记录想法待完善</span>
          </button>
          <button
            type="button"
            className={`ap-mode-card${mode === 'once' ? ' active' : ''}`}
            onClick={() => setMode('once')}
          >
            <ClockIcon size={14} />
            <span className="ap-mode-label">到期执行</span>
            <span className="ap-mode-desc">一次性定时触发</span>
          </button>
          <button
            type="button"
            className={`ap-mode-card${mode === 'recurring' ? ' active' : ''}`}
            onClick={() => setMode('recurring')}
          >
            <RepeatIcon size={14} />
            <span className="ap-mode-label">重复执行</span>
            <span className="ap-mode-desc">绑定原生周期调度</span>
          </button>
        </div>

        <div className="ap-field">
          <label className="ap-label">标题 *</label>
          <input
            ref={titleRef}
            className="ap-input"
            required
            placeholder={
              mode === 'triage'
                ? '先记下粗略想法，稍后在抽屉里补充或请总管细化…'
                : mode === 'recurring'
                  ? '例如：每天 09:00 巡检训练日志并汇总异常'
                  : '例如：排查接口超时并给出最小修复方案'
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="ap-field">
          <label className="ap-label">
            {mode === 'triage' ? '初步想法 / 背景说明（可选）' : '执行指令 / 验收说明（可选）'}
          </label>
          <textarea
            className="ap-textarea"
            rows={3}
            placeholder="补充目标、路径线索、约束条件或预期交付物…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* One-shot timed execution controls */}
        {mode === 'once' && (
          <div className="ap-subpanel">
            <div className="ap-field">
              <label className="ap-label">触发时间</label>
              <div className="ap-pills">
                {(
                  [
                    ['2h', '2 小时后'],
                    ['tomorrow9', '明早 09:00'],
                    ['nextMon9', '下周一 09:00'],
                    ['custom', '自定义时间'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    className={`ap-btn ap-btn-sm${oncePreset === k ? ' ap-btn-primary' : ''}`}
                    onClick={() => setOncePreset(k)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              {oncePreset === 'custom' && (
                <input
                  type="datetime-local"
                  className="ap-input"
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                />
              )}
            </div>
            <div className="ap-field">
              <label className="ap-label">到点动作</label>
              <div className="ap-segmented">
                <button
                  type="button"
                  className={`ap-seg-btn${onceAction === 'wake_worker' ? ' active' : ''}`}
                  onClick={() => setOnceAction('wake_worker')}
                >
                  自动拉起子会话执行
                </button>
                <button
                  type="button"
                  className={`ap-seg-btn${onceAction === 'notify' ? ' active' : ''}`}
                  onClick={() => setOnceAction('notify')}
                >
                  仅浮回看板提醒 (0 Token)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Recurring dsh-schedule controls */}
        {mode === 'recurring' && (
          <div className="ap-subpanel">
            {!schedules.available && (
              <div className="ap-card-error-text">
                当前环境未启用 DSH 原生 dsh-schedule 服务；保存后仍会创建周期标记待办，启用服务后可自动触发。
              </div>
            )}
            <div className="ap-grid-2">
              <div className="ap-field">
                <label className="ap-label">重复频率</label>
                <select
                  className="ap-select"
                  value={recurKind}
                  onChange={(e) => setRecurKind(e.target.value as 'daily' | 'weekly' | 'every' | 'cron')}
                >
                  <option value="daily">每天定时</option>
                  <option value="weekly">每周指定日期</option>
                  <option value="every">固定间隔（分钟）</option>
                  <option value="cron">Cron 表达式</option>
                </select>
              </div>
              {(recurKind === 'daily' || recurKind === 'weekly') && (
                <div className="ap-field">
                  <label className="ap-label">执行时间</label>
                  <input
                    type="time"
                    className="ap-input"
                    value={clockTime}
                    onChange={(e) => setClockTime(e.target.value)}
                  />
                </div>
              )}
              {recurKind === 'every' && (
                <div className="ap-field">
                  <label className="ap-label">间隔（分钟）</label>
                  <input
                    type="number"
                    min={1}
                    className="ap-input"
                    value={intervalMinutes}
                    onChange={(e) => setIntervalMinutes(e.target.value)}
                  />
                </div>
              )}
              {recurKind === 'cron' && (
                <div className="ap-field">
                  <label className="ap-label">Cron 表达式</label>
                  <input
                    className="ap-input"
                    placeholder="0 9 * * 1-5"
                    value={cronExpr}
                    onChange={(e) => setCronExpr(e.target.value)}
                  />
                </div>
              )}
            </div>
            {recurKind === 'weekly' && (
              <div className="ap-field">
                <label className="ap-label">重复星期</label>
                <div className="ap-pills">
                  {WEEKDAY_LABELS.map((w) => (
                    <button
                      key={w.num}
                      type="button"
                      className={`ap-btn ap-btn-sm${weekdays.includes(w.num) ? ' ap-btn-primary' : ''}`}
                      onClick={() => toggleWeekday(w.num)}
                    >
                      周{w.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Workspace selection (default: Auto selected by Master) */}
        <div className="ap-grid-2">
          <div className="ap-field">
            <label className="ap-label">工作区</label>
            <select className="ap-select" value={cwd} onChange={(e) => setCwd(e.target.value)}>
              <option value="">自动（由总管根据任务选择）</option>
              {workspaceOptions.map((w) => (
                <option key={w.path} value={w.path}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>
          <div className="ap-field">
            <label className="ap-label">优先级</label>
            <select
              className="ap-select"
              value={priority}
              onChange={(e) => setPriority(Number(e.target.value))}
            >
              <option value={0}>普通</option>
              <option value={1}>较高 (P1)</option>
              <option value={2}>紧急 (P2)</option>
            </select>
          </div>
        </div>

        {/* Progressive disclosure for Model / Skills */}
        <div>
          <button
            type="button"
            className="ap-btn ap-btn-ghost ap-btn-sm"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <SlidersIcon size={13} />
            <span>{showAdvanced ? '收起模型与技能配置' : '模型与技能配置（默认跟随全局）'}</span>
          </button>
        </div>

        {showAdvanced && (
          <div className="ap-subpanel">
            <div className="ap-grid-2">
              <div className="ap-field">
                <label className="ap-label">模型</label>
                <select className="ap-select" value={modelKey} onChange={(e) => setModelKey(e.target.value)}>
                  <option value="">跟随子任务默认模型</option>
                  {(catalog?.models?.groups ?? []).map((g) => (
                    <optgroup key={g.id} label={g.name || g.id}>
                      {g.models.map((m) => (
                        <option key={`${g.id}/${m.id}`} value={`${g.id}/${m.id}`}>
                          {g.id} / {m.name || m.id}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              {availableEfforts.length > 0 && (
                <div className="ap-field">
                  <label className="ap-label">思考深度</label>
                  <select className="ap-select" value={effort} onChange={(e) => setEffort(e.target.value)}>
                    <option value="">默认</option>
                    {availableEfforts.map((ef) => (
                      <option key={ef} value={ef}>
                        {ef}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="ap-field">
              <label className="ap-label">优先技能（逗号分隔）</label>
              <input
                className="ap-input"
                placeholder="例如：git-review, paper-notes"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
              />
              {catalog?.skills && catalog.skills.length > 0 && (
                <div className="ap-pills">
                  {catalog.skills.slice(0, 10).map((sk) => {
                    const active = selectedSkills.includes(sk.name);
                    return (
                      <button
                        key={sk.name}
                        type="button"
                        className={`ap-btn ap-btn-sm${active ? ' ap-btn-primary' : ''}`}
                        title={sk.description}
                        onClick={() => toggleSkillChip(sk.name)}
                      >
                        {sk.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {errorMsg && <div className="ap-card-error-text">{errorMsg}</div>}

        <div className="ap-modal-foot">
          <button
            type="button"
            className="ap-btn ap-btn-ghost"
            onClick={() => clientStore.setCreateModalOpen(false)}
          >
            取消
          </button>
          <button type="submit" className="ap-btn ap-btn-primary" disabled={submitting || !title.trim()}>
            {submitting
              ? '创建中…'
              : mode === 'triage'
                ? '放入分诊'
                : mode === 'once'
                  ? '创建定时待办'
                  : mode === 'recurring'
                    ? '创建周期待办'
                    : '创建并运行'}
          </button>
        </div>
      </form>
    </div>
  );
}
