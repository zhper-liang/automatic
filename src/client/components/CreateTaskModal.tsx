import { useEffect, useMemo, useRef, useState } from 'react';
import {
  buildScheduleTimingPayload,
  COMMON_TIMEZONES,
  defaultScheduleFormDraft,
  zonedReminderIso,
  WEEKDAY_LABELS,
  type ScheduleFormDraft,
  type ScheduleFrequencyKind,
} from '../../schedule.ts';
import { clientStore, useAutopilotStore } from '../store.ts';
import type { CreateModalMode, SnoozeAction } from '../types.ts';
import { DshFormCard, DshFormRow, DshSelect, type DshSelectGroup, type DshSelectOption } from './DshPrimitives.tsx';
import { ClockIcon, LayersIcon, PlayIcon, RepeatIcon, SlidersIcon, XIcon } from './Icons.tsx';
import { SkillPicker } from './SkillPicker.tsx';
import { computeSnoozeIso, decodeModelKey, encodeModelKey, shortPath } from './helpers.ts';

const RECUR_FREQ_OPTIONS: DshSelectOption[] = [
  { value: 'daily', label: '每天' },
  { value: 'weekly', label: '每周' },
  { value: 'monthly', label: '每月' },
  { value: 'hourly', label: '每小时' },
  { value: 'minutely', label: '每分钟' },
  { value: 'cron', label: 'Cron 表达式' },
  { value: 'rrule', label: '自定义 RRULE' },
];

const PRIORITY_OPTIONS: DshSelectOption[] = [
  { value: '0', label: '普通' },
  { value: '1', label: '较高 (P1)' },
  { value: '2', label: '紧急 (P2)' },
];

type TargetOption = 'kanban' | 'new_once' | 'new' | 'master';

const TARGET_OPTIONS: DshSelectOption[] = [
  { value: 'kanban', label: '看板专属子会话（推荐）', description: '生成看板任务卡片并绑定独立子会话，支持验收与追踪' },
  { value: 'new_once', label: '新建会话并复用', description: '首次运行时创建原生会话，之后沿用' },
  { value: 'new', label: '每次新建会话', description: '每次触发都创建全新独立会话' },
  { value: 'master', label: '发送给总管助理', description: '到点直接在总管助理会话中触发' },
];

export function CreateTaskModal() {
  const open = useAutopilotStore((s) => s.createModalOpen);
  const initialMode = useAutopilotStore((s) => s.createModalMode);
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const schedules = useAutopilotStore((s) => s.schedules);

  const [mode, setMode] = useState<CreateModalMode>('running');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cwd, setCwd] = useState('');
  const [priority, setPriority] = useState(0);
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [modelKey, setModelKey] = useState('');
  const [effort, setEffort] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Schedule target & timing (exact DSH native automation parity)
  const [targetKind, setTargetKind] = useState<TargetOption>('kanban');
  const [oncePreset, setOncePreset] = useState<'custom' | '2h' | 'tomorrow9' | 'nextMon9'>('custom');
  const [onceAction, setOnceAction] = useState<SnoozeAction>('wake_worker');
  const [scheduleDraft, setScheduleDraft] = useState<ScheduleFormDraft>(() => defaultScheduleFormDraft());

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const baseDraft = defaultScheduleFormDraft();
    setMode(initialMode);
    setTitle('');
    setDescription('');
    setPriority(0);
    setCwd(snapshot?.settings.autoSelectWorkspace === false ? snapshot.settings.defaultCwd || '' : '');
    setSelectedSkills([]);
    setModelKey(encodeModelKey(snapshot?.settings.workerDefaultModel));
    setEffort(snapshot?.settings.workerDefaultModel?.reasoningEffort ?? '');
    setShowAdvanced(false);
    setTargetKind('kanban');
    setOncePreset('custom');
    setOnceAction('wake_worker');
    setScheduleDraft({
      ...baseDraft,
      frequency: initialMode === 'recurring' ? 'daily' : 'once',
    });
    setErrorMsg(null);
    const id = typeof window !== 'undefined' ? window.setTimeout(() => titleRef.current?.focus(), 20) : undefined;
    return () => {
      if (id !== undefined) window.clearTimeout(id);
    };
  }, [open, initialMode]);

  const workspaceOptions = useMemo<DshSelectOption[]>(() => {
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
    return [
      { value: '', label: '自动（由总管根据任务选择）' },
      ...[...map.entries()].map(([value, label]) => ({ value, label, description: value })),
    ];
  }, [catalog, snapshot]);

  const modelGroups = useMemo<DshSelectGroup[]>(() => {
    const groups: DshSelectGroup[] = [
      { label: '', options: [{ value: '', label: '跟随子任务默认模型' }] },
    ];
    for (const g of catalog?.models?.groups ?? []) {
      groups.push({
        label: g.name || g.id,
        options: g.models.map((m) => ({
          value: `${g.id}/${m.id}`,
          label: m.name || m.id,
          description: `${g.id}/${m.id}`,
        })),
      });
    }
    return groups;
  }, [catalog]);

  const availableEfforts = useMemo<DshSelectOption[]>(() => {
    if (!modelKey || !catalog?.models?.groups) return [];
    const spec = decodeModelKey(modelKey);
    if (!spec) return [];
    const grp = catalog.models.groups.find((g) => g.id === spec.provider);
    const mod = grp?.models.find((m) => m.id === spec.model);
    const list = [...(mod?.reasoning?.supportedEfforts ?? mod?.reasoning?.efforts ?? [])];
    if (!list.length) return [];
    return [{ value: '', label: '默认' }, ...list.map((ef) => ({ value: ef, label: ef }))];
  }, [modelKey, catalog]);

  const timezoneOptions = useMemo<DshSelectOption[]>(() => {
    const list: DshSelectOption[] = COMMON_TIMEZONES.map((z) => ({ value: z.value, label: z.label }));
    if (scheduleDraft.timeZone && !list.some((z) => z.value === scheduleDraft.timeZone)) {
      list.unshift({ value: scheduleDraft.timeZone, label: scheduleDraft.timeZone });
    }
    return list;
  }, [scheduleDraft.timeZone]);

  if (!open) return null;

  const isScheduledMode = mode === 'once' || mode === 'recurring';
  const memorySkillActive = snapshot?.settings.memorySkillEnabled !== false;

  const toggleWeekday = (num: number) => {
    setScheduleDraft((prev) => {
      const next = prev.weekdays.includes(num)
        ? prev.weekdays.filter((d) => d !== num)
        : [...prev.weekdays, num].sort((a, b) => a - b);
      return { ...prev, weekdays: next.length ? next : prev.weekdays };
    });
  };

  const handleModeSwitch = (next: CreateModalMode) => {
    setMode(next);
    if (next === 'once') {
      setScheduleDraft((prev) => ({ ...prev, frequency: 'once' }));
    } else if (next === 'recurring' && scheduleDraft.frequency === 'once') {
      setScheduleDraft((prev) => ({ ...prev, frequency: 'daily' }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const model = modelKey ? decodeModelKey(modelKey) : undefined;
      const cleanPrompt = description.trim() || title.trim();
      const base = {
        title: title.trim(),
        prompt: cleanPrompt,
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
        if (schedules.available && onceAction === 'wake_worker') {
          let timing: Record<string, unknown>;
          let summary: string;
          if (oncePreset === 'custom') {
            const built = buildScheduleTimingPayload({ ...scheduleDraft, frequency: 'once' });
            timing = built.timing;
            summary = built.summary;
          } else {
            const targetIso = computeSnoozeIso(oncePreset);
            timing = { kind: 'at', at: targetIso };
            summary = '仅一次定时';
          }
          if (targetKind !== 'kanban') {
            const target =
              targetKind === 'master'
                ? { kind: 'master' }
                : targetKind === 'new_once'
                  ? { kind: 'new_once', create: cwd ? { cwd } : {} }
                  : { kind: 'new', create: cwd ? { cwd } : {} };
            await clientStore.createSchedule({ title: base.title, prompt: cleanPrompt, timing, target });
          } else {
            await clientStore.createTask({
              ...base,
              startMode: 'later',
              schedule: { mode: 'once', summary, timing },
            });
          }
        } else {
          // 0-token board reminder or fallback when dsh-schedule is unavailable
          let targetIso: string;
          if (oncePreset === 'custom') {
            targetIso = zonedReminderIso(scheduleDraft);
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
        }
      } else {
        const built = buildScheduleTimingPayload(scheduleDraft);
        if (targetKind !== 'kanban') {
          const target =
            targetKind === 'master'
              ? { kind: 'master' }
              : targetKind === 'new_once'
                ? { kind: 'new_once', create: cwd ? { cwd } : {} }
                : { kind: 'new', create: cwd ? { cwd } : {} };
          await clientStore.createSchedule({
            title: base.title,
            prompt: cleanPrompt,
            timing: built.timing,
            target,
          });
        } else {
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
      <form className="ap-modal" data-create-task-modal="" onSubmit={(e) => void handleSubmit(e)}>
        <div className="ap-modal-head">
          <strong className="ap-modal-title">
            {isScheduledMode ? '手动创建自动化任务' : '新建看板待办'}
          </strong>
          <button
            type="button"
            className="ap-icon-btn"
            aria-label="关闭"
            onClick={() => clientStore.setCreateModalOpen(false)}
          >
            <XIcon size={15} />
          </button>
        </div>

        {/* 4-mode unified execution / automation selector */}
        <div className="ap-mode-grid" role="radiogroup" aria-label="执行与时间绑定模式">
          <button
            type="button"
            className={`ap-mode-card${mode === 'running' ? ' active' : ''}`}
            onClick={() => handleModeSwitch('running')}
          >
            <PlayIcon size={14} />
            <span className="ap-mode-label">立即执行</span>
            <span className="ap-mode-desc">立刻派发子会话</span>
          </button>
          <button
            type="button"
            className={`ap-mode-card${mode === 'triage' ? ' active' : ''}`}
            onClick={() => handleModeSwitch('triage')}
          >
            <LayersIcon size={14} />
            <span className="ap-mode-label">先放分诊</span>
            <span className="ap-mode-desc">记录想法待完善</span>
          </button>
          <button
            type="button"
            className={`ap-mode-card${mode === 'once' ? ' active' : ''}`}
            onClick={() => handleModeSwitch('once')}
          >
            <ClockIcon size={14} />
            <span className="ap-mode-label">仅一次定时</span>
            <span className="ap-mode-desc">指定日期时间触发</span>
          </button>
          <button
            type="button"
            className={`ap-mode-card${mode === 'recurring' ? ' active' : ''}`}
            onClick={() => handleModeSwitch('recurring')}
          >
            <RepeatIcon size={14} />
            <span className="ap-mode-label">重复自动化</span>
            <span className="ap-mode-desc">绑定周期调度规则</span>
          </button>
        </div>

        <div className="ap-field">
          <label className="ap-label">{isScheduledMode ? '自动化任务名称 *' : '任务名称 *'}</label>
          <input
            ref={titleRef}
            className="ap-input"
            required
            placeholder={
              mode === 'triage'
                ? '先记下粗略想法，稍后在抽屉里补充或请总管细化…'
                : isScheduledMode
                  ? '例如：每日阅读摘要'
                  : '例如：排查接口超时并给出最小修复方案'
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="ap-field">
          <label className="ap-label">
            {mode === 'triage'
              ? '初步想法 / 背景说明（可选）'
              : isScheduledMode
                ? '自动化任务内容'
                : '执行指令 / 验收说明（可选）'}
          </label>
          <textarea
            className="ap-textarea"
            rows={3}
            placeholder={
              isScheduledMode
                ? '说明任务内容和预期结果\n例如：汇总阅读清单中的新文章，并附原文链接'
                : '补充目标、路径线索、约束条件或预期交付物…'
            }
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        {/* Grouped DSH-style Execution & Workspace card */}
        <DshFormCard>
          {isScheduledMode && schedules.available && (
            <DshFormRow label="执行位置">
              <DshSelect
                variant="row"
                align="end"
                ariaLabel="执行位置"
                value={targetKind}
                options={TARGET_OPTIONS}
                onChange={(val) => setTargetKind(val as TargetOption)}
              />
            </DshFormRow>
          )}
          {(!isScheduledMode || targetKind !== 'master') && (
            <DshFormRow label="关联工作区">
              <DshSelect
                variant="row"
                align="end"
                searchable
                ariaLabel="关联工作区"
                value={cwd}
                options={workspaceOptions}
                onChange={setCwd}
              />
            </DshFormRow>
          )}
          {(!isScheduledMode || targetKind === 'kanban') && (
            <DshFormRow label="优先级">
              <DshSelect
                variant="row"
                align="end"
                ariaLabel="优先级"
                value={String(priority)}
                options={PRIORITY_OPTIONS}
                onChange={(val) => setPriority(Number(val))}
              />
            </DshFormRow>
          )}
        </DshFormCard>

        {/* Grouped DSH-style Run Time card (replicates Image 1) */}
        {mode === 'once' && (
          <DshFormCard title="运行时间">
            <DshFormRow label="触发方式">
              <div className="ap-pills">
                {(
                  [
                    ['custom', '指定时间'],
                    ['2h', '2 小时后'],
                    ['tomorrow9', '明早 09:00'],
                    ['nextMon9', '下周一'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    className={`ap-btn ap-btn-sm${oncePreset === k ? ' ap-btn-brand' : ''}`}
                    onClick={() => setOncePreset(k)}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </DshFormRow>

            {oncePreset === 'custom' && (
              <>
                <DshFormRow label="日期">
                  <input
                    type="date"
                    className="ap-row-input"
                    value={scheduleDraft.date}
                    onChange={(e) => setScheduleDraft((prev) => ({ ...prev, date: e.target.value }))}
                  />
                </DshFormRow>
                <DshFormRow label="时间">
                  <input
                    type="time"
                    step="1"
                    className="ap-row-input"
                    value={scheduleDraft.time}
                    onChange={(e) => setScheduleDraft((prev) => ({ ...prev, time: e.target.value }))}
                  />
                </DshFormRow>
                <DshFormRow label="时区">
                  <DshSelect
                    variant="row"
                    align="end"
                    searchable
                    ariaLabel="时区"
                    value={scheduleDraft.timeZone}
                    options={timezoneOptions}
                    onChange={(val) => setScheduleDraft((prev) => ({ ...prev, timeZone: val }))}
                  />
                </DshFormRow>
              </>
            )}

            <DshFormRow label="到点动作">
              <div className="ap-segmented">
                <button
                  type="button"
                  className={`ap-seg-btn${onceAction === 'wake_worker' ? ' active' : ''}`}
                  onClick={() => setOnceAction('wake_worker')}
                >
                  自动拉起执行
                </button>
                <button
                  type="button"
                  className={`ap-seg-btn${onceAction === 'notify' ? ' active' : ''}`}
                  onClick={() => setOnceAction('notify')}
                >
                  仅浮回提醒 (0 Token)
                </button>
              </div>
            </DshFormRow>
          </DshFormCard>
        )}

        {mode === 'recurring' && (
          <DshFormCard title="运行时间">
            {!schedules.available && (
              <div style={{ padding: '10px 0' }}>
                <div className="ap-card-error-text">
                  当前环境未启用 DSH 原生 dsh-schedule 服务，无法创建周期重复任务；请先启用调度服务或改用「仅一次定时」。
                </div>
              </div>
            )}
            <DshFormRow label="重复">
              <DshSelect
                variant="row"
                align="end"
                ariaLabel="重复频率"
                value={scheduleDraft.frequency}
                options={RECUR_FREQ_OPTIONS}
                onChange={(val) =>
                  setScheduleDraft((prev) => ({ ...prev, frequency: val as ScheduleFrequencyKind }))
                }
              />
            </DshFormRow>

            {(scheduleDraft.frequency === 'minutely' ||
              scheduleDraft.frequency === 'hourly' ||
              scheduleDraft.frequency === 'daily' ||
              scheduleDraft.frequency === 'weekly' ||
              scheduleDraft.frequency === 'monthly') && (
              <DshFormRow
                label="重复间隔"
                description={
                  scheduleDraft.frequency === 'minutely'
                    ? '分钟'
                    : scheduleDraft.frequency === 'hourly'
                      ? '小时'
                      : scheduleDraft.frequency === 'daily'
                        ? '天'
                        : scheduleDraft.frequency === 'weekly'
                          ? '周'
                          : '月'
                }
              >
                <input
                  type="number"
                  min={1}
                  className="ap-row-input"
                  style={{ width: 76 }}
                  value={scheduleDraft.interval}
                  onChange={(e) =>
                    setScheduleDraft((prev) => ({
                      ...prev,
                      interval: Math.max(1, Number(e.target.value) || 1),
                    }))
                  }
                />
              </DshFormRow>
            )}

            {scheduleDraft.frequency === 'weekly' && (
              <DshFormRow label="重复星期">
                <div className="ap-pills">
                  {WEEKDAY_LABELS.map((w) => (
                    <button
                      key={w.num}
                      type="button"
                      className={`ap-btn ap-btn-sm${scheduleDraft.weekdays.includes(w.num) ? ' ap-btn-brand' : ''}`}
                      onClick={() => toggleWeekday(w.num)}
                    >
                      周{w.label}
                    </button>
                  ))}
                </div>
              </DshFormRow>
            )}

            {scheduleDraft.frequency === 'monthly' && (
              <DshFormRow label="每月日期">
                <input
                  type="number"
                  min={1}
                  max={31}
                  className="ap-row-input"
                  style={{ width: 76 }}
                  value={scheduleDraft.monthDay}
                  onChange={(e) =>
                    setScheduleDraft((prev) => ({
                      ...prev,
                      monthDay: Math.max(1, Math.min(31, Number(e.target.value) || 1)),
                    }))
                  }
                />
              </DshFormRow>
            )}

            {(scheduleDraft.frequency === 'daily' ||
              scheduleDraft.frequency === 'weekly' ||
              scheduleDraft.frequency === 'monthly') && (
              <DshFormRow label="时间">
                <input
                  type="time"
                  step="1"
                  className="ap-row-input"
                  value={scheduleDraft.time}
                  onChange={(e) => setScheduleDraft((prev) => ({ ...prev, time: e.target.value }))}
                />
              </DshFormRow>
            )}

            {scheduleDraft.frequency === 'cron' && (
              <DshFormRow label="Cron 表达式">
                <input
                  className="ap-row-input"
                  style={{ width: 170 }}
                  placeholder="0 9 * * 1-5"
                  value={scheduleDraft.cronExpr}
                  onChange={(e) => setScheduleDraft((prev) => ({ ...prev, cronExpr: e.target.value }))}
                />
              </DshFormRow>
            )}

            {scheduleDraft.frequency === 'rrule' && (
              <div style={{ padding: '8px 0' }}>
                <textarea
                  className="ap-textarea"
                  rows={2}
                  style={{ width: '100%' }}
                  placeholder="DTSTART;TZID=Asia/Shanghai:20261205T090000&#10;RRULE:FREQ=DAILY"
                  value={scheduleDraft.rruleText}
                  onChange={(e) => setScheduleDraft((prev) => ({ ...prev, rruleText: e.target.value }))}
                />
              </div>
            )}

            {scheduleDraft.frequency !== 'minutely' && scheduleDraft.frequency !== 'hourly' && (
              <DshFormRow label="时区">
                <DshSelect
                  variant="row"
                  align="end"
                  searchable
                  ariaLabel="时区"
                  value={scheduleDraft.timeZone}
                  options={timezoneOptions}
                  onChange={(val) => setScheduleDraft((prev) => ({ ...prev, timeZone: val }))}
                />
              </DshFormRow>
            )}
          </DshFormCard>
        )}

        {/* Progressive disclosure for Model & Additive SkillPicker (only for Kanban tasks) */}
        {(!isScheduledMode || targetKind === 'kanban') && (
          <>
            <div>
              <button
                type="button"
                className="ap-btn ap-btn-ghost ap-btn-sm"
                onClick={() => setShowAdvanced((v) => !v)}
              >
                <SlidersIcon size={13} />
                <span>{showAdvanced ? '收起模型与技能配置' : '模型与技能配置（按需覆盖）'}</span>
              </button>
            </div>

            {showAdvanced && (
              <div className="ap-subpanel">
                <DshFormCard>
                  <DshFormRow label="子任务模型">
                    <DshSelect
                      variant="row"
                      align="end"
                      searchable
                      ariaLabel="模型"
                      value={modelKey}
                      groups={modelGroups}
                      onChange={setModelKey}
                    />
                  </DshFormRow>
                  {availableEfforts.length > 0 && (
                    <DshFormRow label="思考深度">
                      <DshSelect
                        variant="row"
                        align="end"
                        ariaLabel="思考深度"
                        value={effort}
                        options={availableEfforts}
                        onChange={setEffort}
                      />
                    </DshFormRow>
                  )}
                </DshFormCard>

                <div className="ap-field">
                  <label className="ap-label">任务技能</label>
                  <SkillPicker
                    selected={selectedSkills}
                    available={catalog?.skills ?? []}
                    memorySkillActive={memorySkillActive}
                    onChange={setSelectedSkills}
                  />
                </div>
              </div>
            )}
          </>
        )}

        {errorMsg && <div className="ap-card-error-text">{errorMsg}</div>}

        <div className="ap-modal-foot">
          <button
            type="button"
            className="ap-btn ap-btn-ghost"
            onClick={() => clientStore.setCreateModalOpen(false)}
          >
            放弃
          </button>
          <button
            type="submit"
            className="ap-btn ap-btn-primary"
            disabled={submitting || !title.trim() || (mode === 'recurring' && !schedules.available)}
          >
            {submitting
              ? '创建中…'
              : mode === 'triage'
                ? '放入分诊'
                : mode === 'once'
                  ? '创建定时任务'
                  : mode === 'recurring'
                    ? '创建自动化任务'
                    : '创建并运行'}
          </button>
        </div>
      </form>
    </div>
  );
}
