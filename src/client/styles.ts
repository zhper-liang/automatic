const STYLE_ELEMENT_ID = 'dsh-autopilot-styles';

const CSS_TEXT = `
[data-autopilot-hidden-master-row="true"],
[data-autopilot-hidden-master-ws="true"],
[data-row-key="session:autopilot-master"],
[data-row-key^="session:autopilot-triage-"],
[data-row-key^="session:autopilot-distill-"],
[data-row-key^="session:autopilot-consolidate-"],
nav div:has(> button[aria-label="自动化任务"]),
nav div:has(> button[aria-label="Automation tasks"]),
nav div:has(> button[aria-label="Automations"]),
nav div:has(> button[aria-label="Scheduled tasks"]),
nav div:has(> button[aria-label="自動化タスク"]),
nav div:has(> button[aria-label="Tareas de automatización"]),
nav div:has(> button[aria-label="Tâches d'automatisation"]),
nav div:has(> button[aria-label="Automatisierungsaufgaben"]),
nav div:has(> button[aria-label="Задачи автоматизации"]),
nav div:has(> button[aria-label="Tarefas de automação"]) {
  display: none !important;
}

.ap-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 13.5px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

.ap-page *,
.ap-modal *,
.ap-drawer *,
.ap-dock *,
.ap-settings * {
  box-sizing: border-box;
}

/* -------------------------------------------------------------------------- */
/* Top Workbench Header & DSH-native Segmented Switcher                       */
/* -------------------------------------------------------------------------- */

.ap-header {
  display: flex;
  align-items: center;
  gap: 14px;
  min-height: 52px;
  padding: 0 20px;
  padding-inline-start: max(20px, var(--dsh-frame-leading-clearance, 0px));
  border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  background: var(--dsw-alias-bg-base, transparent);
  flex-shrink: 0;
}

.ap-brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 500;
  font-size: 15px;
  color: var(--dsw-alias-label-primary, inherit);
  letter-spacing: -0.01em;
}

.ap-brand-title {
  white-space: nowrap;
}

.ap-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.ap-segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: var(--dsw-radius-md, 10px);
  background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.09)));
}

.ap-seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0.5px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  border-radius: calc(var(--dsw-radius-md, 10px) - 2px);
  padding: 4px 12px;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.4;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.ap-seg-btn:hover {
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-seg-btn.active {
  background: var(--dsw-alias-bg-base, #fff);
  border-color: var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  color: var(--dsw-alias-label-primary, inherit);
  font-weight: 500;
  box-shadow: 0 1px 2px rgba(0,0,0,0.06);
}

.ap-count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 14%, transparent);
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

/* -------------------------------------------------------------------------- */
/* DSH-native Buttons, Inputs & Primitives                                    */
/* -------------------------------------------------------------------------- */

.ap-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border: 0.5px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.26));
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  border-radius: var(--dsw-radius-md, 9px);
  padding: 6px 12px;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.35;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease, opacity 120ms ease;
}

.ap-btn:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
}

.ap-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.ap-btn-sm {
  padding: 4px 10px;
  font-size: 12px;
  border-radius: var(--dsw-radius-sm, 7px);
}

.ap-btn-ghost {
  border-color: transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-btn-ghost:hover:not(:disabled),
.ap-btn-ghost.active {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
  border-color: transparent;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-btn-primary {
  background: var(--dsw-alias-label-primary, #18181b);
  border-color: var(--dsw-alias-label-primary, #18181b);
  color: var(--dsw-alias-bg-base, #fff);
}

.ap-btn-primary:hover:not(:disabled) {
  opacity: 0.88;
  background: var(--dsw-alias-label-primary, #18181b);
  border-color: var(--dsw-alias-label-primary, #18181b);
}

.ap-btn-brand {
  background: var(--dsw-alias-brand-primary, #1f6feb);
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
  color: var(--dsw-alias-label-on-color, #fff);
}

.ap-btn-brand:hover:not(:disabled) {
  opacity: 0.9;
  background: var(--dsw-alias-brand-primary, #1f6feb);
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-btn-danger,
.ap-btn-accent {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #cf222e) 38%, transparent);
  color: var(--dsw-alias-state-error-primary, #cf222e);
  background: transparent;
}

.ap-btn-danger:hover:not(:disabled),
.ap-btn-accent:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #cf222e) 10%, transparent);
  border-color: var(--dsw-alias-state-error-primary, #cf222e);
}

.ap-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 7px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.ap-icon-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.12));
  color: var(--dsw-alias-label-primary, inherit);
}

/* Split primary button (replicates DSH "+ 新建 | ▾") */
.ap-split-btn-wrap {
  position: relative;
  display: inline-flex;
}

.ap-split-btn {
  display: inline-flex;
  align-items: stretch;
  height: 32px;
  border-radius: 16px;
  overflow: hidden;
  background: var(--dsw-alias-label-primary, #18181b);
  color: var(--dsw-alias-bg-base, #fff);
}

.ap-split-primary {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: inherit;
  padding: 0 12px 0 13px;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.ap-split-more {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-left: 0.5px solid color-mix(in srgb, var(--dsw-alias-bg-base, #fff) 22%, transparent);
  background: transparent;
  color: inherit;
  width: 30px;
  padding: 0;
  cursor: pointer;
}

.ap-split-primary:hover:not(:disabled),
.ap-split-more:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-bg-base, #fff) 14%, transparent);
}

/* DshSelect custom dropdown (replaces ugly native <select>) */
.ap-dsh-select {
  position: relative;
  display: inline-flex;
  max-width: 100%;
}

.ap-dsh-select-trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  min-width: 0;
  width: 100%;
  padding: 0 12px;
  border-radius: var(--dsw-radius-md, 9px);
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.24));
  background: var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.06)));
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
  text-align: left;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.ap-dsh-select-trigger:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.12));
}

.ap-dsh-select-trigger:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ap-dsh-select-subtle .ap-dsh-select-trigger {
  height: 30px;
  padding: 0 10px;
  font-size: 12.5px;
  background: var(--dsw-alias-bg-base, transparent);
}

.ap-dsh-select-row .ap-dsh-select-trigger {
  height: 32px;
  padding: 0 8px;
  border-color: transparent;
  background: transparent;
  justify-content: flex-end;
  font-size: 13.5px;
}

.ap-dsh-select-row .ap-dsh-select-trigger:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
}

.ap-dsh-select-pill .ap-dsh-select-trigger {
  height: 32px;
  padding: 0 12px;
  border-radius: 16px;
  font-size: 12.5px;
}

.ap-dsh-select-icon {
  display: inline-flex;
  color: var(--dsw-alias-label-secondary, inherit);
  flex-shrink: 0;
}

.ap-dsh-select-value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-dsh-select-value.placeholder {
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-dsh-select-chevron {
  display: inline-flex;
  color: var(--dsw-alias-label-tertiary, gray);
  flex-shrink: 0;
  transition: transform 140ms ease;
}

.ap-dsh-select.open .ap-dsh-select-chevron {
  transform: rotate(180deg);
}

/* Floating popover menu (exact DSH --dsw-specific-menu look) */
.ap-dsh-menu {
  position: absolute;
  top: calc(100% + 5px);
  z-index: 9500;
  min-width: 196px;
  max-width: min(360px, 90vw);
  border-radius: 14px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-layer-2, #ffffff));
  color: var(--dsw-alias-label-primary, inherit);
  box-shadow: var(--dsw-elevation-prominent, 0 12px 32px rgba(0,0,0,0.16));
  padding: 4px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.ap-dsh-menu-start { left: 0; }
.ap-dsh-menu-end { right: 0; }
.ap-dsh-menu-up {
  top: auto;
  bottom: calc(100% + 5px);
}

.ap-dsh-menu-search {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 9px;
  margin: 2px 2px 4px;
  border-radius: 9px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.08));
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-dsh-menu-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 12.5px;
  outline: none;
}

.ap-dsh-menu-scroll {
  max-height: 260px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.ap-dsh-menu-group {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.ap-dsh-menu-group + .ap-dsh-menu-group {
  margin-top: 4px;
  padding-top: 4px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.14));
}

.ap-dsh-menu-group-label {
  padding: 5px 10px 3px;
  font-size: 11.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-dsh-menu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  padding: 7px 10px;
  font: inherit;
  font-size: 13px;
  line-height: 1.4;
  text-align: left;
  cursor: pointer;
}

.ap-dsh-menu-item:hover:not(:disabled),
.ap-dsh-menu-item.highlighted {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
}

.ap-dsh-menu-item.selected {
  font-weight: 500;
}

.ap-dsh-menu-item-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.ap-dsh-menu-item-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-dsh-menu-item-desc {
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary, gray);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-dsh-menu-item-check {
  width: 15px;
  display: inline-flex;
  justify-content: center;
  color: var(--dsw-alias-brand-primary, #1f6feb);
  flex-shrink: 0;
}

.ap-dsh-menu-empty {
  padding: 12px 10px;
  text-align: center;
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, gray);
}

/* DSH Switch toggle */
.ap-switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  width: 40px;
  height: 22px;
  padding: 2px;
  border: none;
  border-radius: 999px;
  background: var(--dsw-alias-border-l3, rgba(128,128,128,0.34));
  cursor: pointer;
  flex-shrink: 0;
  transition: background-color 150ms ease;
}

.ap-switch.checked {
  background: var(--dsw-alias-brand-primary, #2563eb);
}

.ap-switch:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ap-switch-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(0,0,0,0.22);
  transform: translateX(0);
  transition: transform 150ms cubic-bezier(0.2, 0, 0, 1);
}

.ap-switch.checked .ap-switch-thumb {
  transform: translateX(18px);
}

/* DSH Filter Pills ("已开启 / 已暂停 / 已结束 / 全部") */
.ap-filter-pills {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ap-filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 13px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  font: inherit;
  font-size: 13px;
  font-weight: 400;
  cursor: pointer;
  transition: background-color 120ms ease, color 120ms ease;
}

.ap-filter-pill:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08));
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-filter-pill.active {
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.14));
  color: var(--dsw-alias-label-primary, inherit);
  font-weight: 500;
}

.ap-filter-pill-count {
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  opacity: 0.72;
}

/* DSH Grouped Form Card (replicates Image 1) */
.ap-form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ap-form-group-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-form-card {
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2, rgba(128,128,128,0.2)));
  border-radius: var(--dsw-radius-xl, 14px);
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-base, transparent));
  padding: 0 14px;
  display: flex;
  flex-direction: column;
}

.ap-form-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 46px;
  padding: 8px 0;
}

.ap-form-row + .ap-form-row {
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.14));
}

.ap-form-row-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ap-form-row-label {
  font-size: 13.5px;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-form-row-desc {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-form-row-control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  max-width: 62%;
}

.ap-row-input {
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 13.5px;
  text-align: right;
  padding: 5px 8px;
  border-radius: var(--dsw-radius-sm, 7px);
  outline: none;
}

.ap-row-input:hover,
.ap-row-input:focus {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08));
}

/* Additive SkillPicker (replicates "/" trigger menu Bookmarks 1 & 2) */
.ap-skill-picker {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ap-skill-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ap-skill-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 8px 0 10px;
  border-radius: 999px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.1));
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 12px;
  font-weight: 500;
}

.ap-skill-chip-remove {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--dsw-alias-label-tertiary, gray);
  cursor: pointer;
  padding: 0;
}

.ap-skill-chip-remove:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.18));
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-skill-add-btn {
  border-style: dashed;
  border-radius: 999px;
  height: 26px;
}

.ap-skill-hint {
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-skill-popover {
  width: min(440px, 86vw);
  max-width: min(440px, 86vw);
}

.ap-skill-option {
  display: flex;
  align-items: baseline;
  gap: 10px;
  width: 100%;
  border: none;
  border-radius: 9px;
  background: transparent;
  padding: 8px 10px;
  text-align: left;
  cursor: pointer;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
}

.ap-skill-option:hover,
.ap-skill-option.highlighted {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.1));
}

.ap-skill-option-name {
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  flex-shrink: 0;
}

.ap-skill-option-desc {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, gray);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  flex: 1;
}

.ap-input,
.ap-textarea {
  border: 0.5px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.26));
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  border-radius: var(--dsw-radius-lg, 11px);
  padding: 8px 12px;
  font: inherit;
  font-size: 13px;
  outline: none;
  transition: border-color 120ms ease;
}

.ap-input:focus,
.ap-textarea:focus {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-kbd {
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 10.5px;
  padding: 1px 5px;
  border-radius: 5px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.28));
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.1));
  color: var(--dsw-alias-label-secondary, inherit);
}

/* -------------------------------------------------------------------------- */
/* Settings → 自动挡 (DSH Native Settings Design System)                       */
/* -------------------------------------------------------------------------- */

.ap-settings {
  max-width: 720px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 4px 0 28px;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-set-header {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ap-set-title {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
  line-height: 24px;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-set-intro {
  margin: 0;
  font-size: 13.5px;
  line-height: 21px;
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-set-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ap-set-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ap-set-group-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-set-card {
  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2, rgba(128,128,128,0.2)));
  background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03)));
  border-radius: var(--dsw-radius-xl, 14px);
  padding: 2px 16px;
  display: flex;
  flex-direction: column;
}

.ap-set-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 13px 0;
}

.ap-set-row + .ap-set-row {
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.14));
}

.ap-set-row-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}

.ap-set-row-title {
  font-size: 14px;
  font-weight: 400;
  line-height: 20px;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-set-row-desc {
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-set-control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.ap-set-select {
  width: 230px;
  max-width: 52vw;
}

.ap-set-info-box {
  padding: 12px 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-set-ws-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 0;
  flex-wrap: wrap;
}

.ap-set-ws-row + .ap-set-ws-row {
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.14));
}

.ap-set-ws-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.ap-set-ws-name {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13.5px;
  font-weight: 500;
}

.ap-set-ws-path {
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 11.5px;
  color: var(--dsw-alias-label-tertiary, gray);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-status-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.ap-status-dot-ok { background: var(--dsw-alias-state-success-primary, #1a7f37); }
.ap-status-dot-warn { background: var(--dsw-alias-state-warn-primary, #d29922); }
.ap-status-dot-muted { background: var(--dsw-alias-label-tertiary, #8c959f); }

.ap-set-status-msg {
  font-size: 12.5px;
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

/* -------------------------------------------------------------------------- */
/* Integrated Automation View (Replicates DSH Native "自动化任务")             */
/* -------------------------------------------------------------------------- */

.ap-auto-page {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  contain: layout style;
}

.ap-auto-content {
  max-width: 920px;
  margin: 0 auto;
  padding: 20px clamp(20px, 4vw, 40px) 48px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ap-auto-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.ap-auto-search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 13px;
  border-radius: var(--dsw-radius-lg, 12px);
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.24));
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-auto-search:focus-within {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-auto-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ap-auto-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--dsw-radius-xl, 14px);
  border: 0.5px solid var(--dsw-alias-border-l1, rgba(128,128,128,0.16));
  background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03)));
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.ap-auto-row:hover {
  background: var(--dsw-alias-card-fill-hover, var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08)));
}

.ap-auto-tile {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  border: 0.5px solid var(--dsw-alias-border-l1, rgba(128,128,128,0.16));
  background: var(--dsw-alias-card-tile-fill, var(--dsw-alias-bg-base, transparent));
  color: var(--dsw-alias-label-secondary, inherit);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.ap-auto-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.ap-auto-title-line {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ap-auto-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-auto-sub {
  font-size: 12.5px;
  color: var(--dsw-alias-label-tertiary, gray);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ap-auto-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.ap-auto-empty {
  padding: 40px 20px;
  text-align: center;
  color: var(--dsw-alias-label-tertiary, gray);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

/* -------------------------------------------------------------------------- */
/* Hero Composer & Kanban Board Control Strip                                 */
/* -------------------------------------------------------------------------- */

.ap-board-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.ap-hero-wrap {
  padding: 12px 20px 10px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  background: var(--dsw-alias-bg-base, transparent);
  display: flex;
  flex-direction: column;
  gap: 9px;
  flex-shrink: 0;
}

.ap-hero-composer {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 6px 5px 14px;
  border-radius: 12px;
  border: 0.5px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.26));
  background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.04)));
  transition: border-color 120ms ease;
}

.ap-hero-composer:focus-within {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-hero-input {
  flex: 1;
  min-width: 160px;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 13px;
  outline: none;
  padding: 4px 0;
}

.ap-hero-input::placeholder {
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-hero-hint {
  font-size: 11.5px;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.1));
  color: var(--dsw-alias-label-secondary, inherit);
  white-space: nowrap;
}

.ap-control-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.ap-control-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ap-search-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  height: 30px;
  width: 220px;
  max-width: 100%;
  border-radius: var(--dsw-radius-md, 9px);
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-tertiary, gray);
  transition: border-color 120ms ease;
}

.ap-search-wrap:focus-within {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-search-input {
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font: inherit;
  font-size: 12.5px;
  outline: none;
}

.ap-inline-hint {
  font-size: 12px;
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-check-label {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--dsw-alias-label-primary, inherit);
  cursor: pointer;
  user-select: none;
}

/* -------------------------------------------------------------------------- */
/* 5-Column Auto-Collapsing Kanban & DSH-native Cards                         */
/* -------------------------------------------------------------------------- */

.ap-kanban {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 12px;
  padding: 14px 20px;
  overflow-x: auto;
  overflow-y: hidden;
  align-items: stretch;
}

.ap-col {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  border-radius: var(--dsw-radius-xl, 14px);
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.03));
  display: flex;
  flex-direction: column;
  min-height: 0;
  contain: layout style;
}

.ap-col.expanded {
  width: 312px;
  flex: 0 0 312px;
}

.ap-col.collapsed {
  width: 40px;
  flex: 0 0 40px;
  align-items: center;
  padding: 12px 4px;
  user-select: none;
  opacity: 0.72;
}

.ap-col.collapsed:hover {
  opacity: 1;
}

.ap-col.collapsed .ap-col-head {
  flex-direction: column;
  border-bottom: none;
  padding: 0;
  gap: 10px;
}

.ap-col.collapsed .ap-col-title {
  writing-mode: vertical-rl;
  letter-spacing: 1.5px;
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-col.collapsed .ap-col-count,
.ap-col.collapsed .ap-col-body {
  display: none;
}

.ap-col-head {
  padding: 11px 13px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.14));
  display: flex;
  align-items: center;
  gap: 7px;
  font-weight: 500;
  font-size: 12.5px;
  flex-shrink: 0;
}

.ap-col-count {
  margin-left: auto;
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  padding: 1px 7px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.1));
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-col-body {
  padding: 8px;
  overflow-y: auto;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ap-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}

.ap-dot-triage { background: var(--dsw-alias-brand-primary, #1f6feb); }
.ap-dot-later { background: var(--dsw-alias-label-secondary, #6e7781); }
.ap-dot-running { background: var(--dsw-alias-state-success-primary, #1a7f37); }
.ap-dot-needs { background: var(--dsw-alias-state-error-primary, #cf222e); }
.ap-dot-done { background: var(--dsw-alias-label-tertiary, #8c959f); }
.ap-dot-error { background: var(--dsw-alias-state-warn-primary, #d29922); }

.ap-card {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-base, #fff));
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  cursor: pointer;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.ap-card:hover {
  background: var(--dsw-alias-card-fill-hover, var(--dsw-alias-bg-base, #fff));
  border-color: var(--dsw-alias-border-l3, rgba(128,128,128,0.34));
}

.ap-card-needs {
  border-left: 2.5px solid var(--dsw-alias-state-error-primary, #cf222e);
}

.ap-card-native {
  border-left: 2.5px solid var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-card-error {
  border-left: 2.5px solid var(--dsw-alias-state-warn-primary, #d29922);
}

.ap-card-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.ap-card-title {
  font-weight: 500;
  font-size: 13.5px;
  line-height: 1.4;
  color: var(--dsw-alias-label-primary, inherit);
  word-break: break-word;
}

.ap-status-chip {
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  padding: 2px 7px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.12));
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-status-needs_you {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #cf222e) 12%, transparent);
  color: var(--dsw-alias-state-error-primary, #cf222e);
}

.ap-status-running {
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #1a7f37) 12%, transparent);
  color: var(--dsw-alias-state-success-primary, #1a7f37);
}

.ap-status-triage,
.ap-status-source {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 11%, transparent);
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-card-summary {
  font-size: 12.5px;
  line-height: 1.45;
  color: var(--dsw-alias-label-secondary, inherit);
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ap-card-ask {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-card-error-text {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  padding: 6px 9px;
  border-radius: 8px;
  color: var(--dsw-alias-state-error-primary, #cf222e);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #cf222e) 9%, transparent);
}

.ap-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: center;
}

.ap-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  font-variant-numeric: tabular-nums;
  padding: 2px 7px;
  border-radius: 6px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.06));
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-pill-accent {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 28%, transparent);
  color: var(--dsw-alias-brand-primary, #1f6feb);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 8%, transparent);
}

.ap-pill-ok {
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary, #1a7f37) 28%, transparent);
  color: var(--dsw-alias-state-success-primary, #1a7f37);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary, #1a7f37) 9%, transparent);
}

.ap-pill-btn {
  cursor: pointer;
}

.ap-pill-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.15));
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.12));
  padding-top: 7px;
  margin-top: 2px;
}

.ap-snooze-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 9px;
  border-radius: 9px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.08));
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
}

/* -------------------------------------------------------------------------- */
/* Side Drawer (No backdrop-filter for smooth 60fps compositing)              */
/* -------------------------------------------------------------------------- */

@keyframes ap-slide-in {
  from { transform: translateX(20px); opacity: 0.7; }
  to { transform: translateX(0); opacity: 1; }
}

.ap-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 8900;
  background: var(--dsw-alias-bg-mask-2, rgba(0,0,0,0.32));
  display: flex;
  justify-content: flex-end;
}

.ap-drawer {
  width: 500px;
  max-width: 94vw;
  height: 100%;
  background: var(--dsw-alias-bg-base, #ffffff);
  color: var(--dsw-alias-label-primary, inherit);
  border-left: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
  box-shadow: -12px 0 36px rgba(0,0,0,0.18);
  display: flex;
  flex-direction: column;
  animation: ap-slide-in 140ms cubic-bezier(0.16, 1, 0.3, 1);
}

.ap-drawer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 16px 18px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  flex-shrink: 0;
}

.ap-drawer-title-input {
  width: 100%;
  border: 0.5px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 16px;
  font-weight: 500;
  padding: 2px 5px;
  margin-left: -5px;
  outline: none;
}

.ap-drawer-title-input:hover,
.ap-drawer-title-input:focus {
  border-color: var(--dsw-alias-border-l3, rgba(128,128,128,0.26));
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.05));
}

.ap-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px 18px 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.ap-drawer-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 18px;
  border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  flex-shrink: 0;
}

.ap-drawer-sec {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ap-drawer-sec-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-triage-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 9px 11px;
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 7%, transparent);
  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 22%, transparent);
}

.ap-inline-notice {
  font-size: 12.5px;
  padding: 8px 11px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 10%, transparent);
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-tail-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.ap-tail-item {
  padding: 9px 11px;
  border-radius: 10px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  background: var(--dsw-alias-card-fill, rgba(128,128,128,0.03));
  font-size: 12.5px;
}

.ap-tail-role {
  font-size: 11px;
  font-weight: 500;
  color: var(--dsw-alias-label-tertiary, gray);
  margin-bottom: 3px;
}

.ap-tail-text {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.48;
  max-height: 120px;
  overflow-y: auto;
}

/* -------------------------------------------------------------------------- */
/* Modals, 4-Mode Selector & Right Dock                                       */
/* -------------------------------------------------------------------------- */

.ap-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9000;
  background: var(--dsw-alias-bg-mask-2, rgba(0,0,0,0.38));
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.ap-modal {
  width: 600px;
  max-width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  border-radius: var(--dsw-radius-panel, 16px);
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
  background: var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base, #ffffff));
  color: var(--dsw-alias-label-primary, inherit);
  box-shadow: var(--dsw-elevation-prominent, 0 20px 48px rgba(0,0,0,0.24));
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ap-quick-modal {
  width: 540px;
}

.ap-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ap-modal-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 16px;
  font-weight: 500;
}

.ap-modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 6px;
}

.ap-quick-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ap-mode-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.ap-mode-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 9px 10px;
  border-radius: 11px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-secondary, inherit);
  cursor: pointer;
  text-align: left;
  transition: border-color 120ms ease, background-color 120ms ease, color 120ms ease;
}

.ap-mode-card:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08));
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-mode-card.active {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 9%, transparent);
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-mode-label {
  font-size: 12.5px;
  font-weight: 500;
}

.ap-mode-desc {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, gray);
}

.ap-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.ap-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ap-subpanel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--dsw-radius-xl, 12px);
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  background: var(--dsw-alias-bg-base, rgba(128,128,128,0.03));
}

.ap-dock {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 12px 14px;
  gap: 10px;
  overflow-y: auto;
  font-size: 12.5px;
}

.ap-dock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-bottom: 8px;
  border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
}

.ap-dock-sec-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-empty-hint {
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, gray);
  padding: 2px 0 4px;
}

.ap-icon-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.ap-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--dsw-alias-state-error-primary, #cf222e);
  color: #fff;
  font-size: 10.5px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  text-align: center;
  pointer-events: none;
}

.ap-badge-compact {
  min-width: 14px;
  height: 14px;
  padding: 0 3.5px;
  font-size: 9.5px;
  transform: translate(3px, -3px);
}

.ap-toast {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 9100;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px 8px 14px;
  border-radius: 12px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.24));
  background: var(--dsw-specific-menu, #24292f);
  color: var(--dsw-alias-label-primary, #fff);
  box-shadow: var(--dsw-elevation-prominent, 0 10px 28px rgba(0,0,0,0.24));
  font-size: 12.5px;
}

.ap-placeholder-box {
  margin: 16px 20px;
  padding: 18px;
  border-radius: 12px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  background: var(--dsw-alias-card-fill, transparent);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* -------------------------------------------------------------------------- */
/* Memory Hub (Decluttered, Unified Filter+Search, Isolated Editor)           */
/* -------------------------------------------------------------------------- */

.ap-scroll-panel {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px 28px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  contain: layout style;
}

.ap-section {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  border-radius: var(--dsw-radius-xl, 14px);
  background: var(--dsw-alias-card-fill, var(--dsw-alias-bg-layer-1, transparent));
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.ap-section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.ap-toolbar-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ap-mem-card {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  border-radius: 10px;
  background: var(--dsw-alias-bg-base, transparent);
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ap-mem-row {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  border-radius: 9px;
  background: var(--dsw-alias-bg-base, transparent);
  padding: 9px 11px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ap-preview-box {
  margin: 0;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  border-radius: 9px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.06));
  padding: 10px 12px;
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 220px;
  overflow-y: auto;
}

.ap-banner {
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  border-radius: 11px;
  background: var(--dsw-alias-card-fill, rgba(128,128,128,0.04));
  padding: 10px 14px;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-mem-split {
  display: grid;
  grid-template-columns: minmax(250px, 310px) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}

.ap-md-tree {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 490px;
  overflow-y: auto;
  padding-right: 2px;
  contain: layout style;
}

.ap-md-tree details summary { cursor: pointer; }
.ap-md-tree details > button { width: 100%; }
.ap-md-tree details > summary + .ap-md-item { margin-top: 4px; }
.ap-md-tree details > .ap-md-item + .ap-md-item { margin-top: 5px; }

.ap-settings code,
.ap-scroll-panel code:not(.ap-md-path),
.ap-banner code,
.ap-skill-hint code {
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 0.9em;
  padding: 1px 5px;
  border-radius: 5px;
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.1));
}

.ap-md-group-label {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-tertiary, gray);
  padding: 6px 2px 3px;
}

.ap-md-item {
  text-align: left;
  width: 100%;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
  border-radius: 9px;
  background: var(--dsw-alias-bg-base, transparent);
  color: inherit;
  padding: 8px 10px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
  transition: background-color 120ms ease, border-color 120ms ease;
}

.ap-md-item:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.08));
}

.ap-md-item.active {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 8%, transparent);
}

.ap-md-path {
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, gray);
  word-break: break-all;
}

.ap-md-editor {
  width: 100%;
  min-height: 320px;
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 12.5px;
  line-height: 1.58;
  resize: vertical;
}

.ap-git-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--dsw-alias-label-secondary, inherit);
  max-height: 220px;
  overflow-y: auto;
}

.ap-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  background: var(--dsw-alias-bg-module-platform, rgba(128,128,128,0.08));
  color: var(--dsw-alias-label-secondary, inherit);
  font-size: 11.5px;
}

@media (max-width: 820px) {
  .ap-mem-split,
  .ap-grid-2 {
    grid-template-columns: 1fr;
  }
  .ap-mode-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ap-set-select {
    width: 180px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ap-btn,
  .ap-seg-btn,
  .ap-card,
  .ap-input,
  .ap-textarea,
  .ap-mode-card,
  .ap-md-item,
  .ap-switch,
  .ap-switch-thumb,
  .ap-dsh-select-chevron {
    transition: none;
  }
  .ap-drawer {
    animation: none;
  }
}
`;

declare const __DSH_PLUGIN_ID__: string | undefined;

export function ensureAutopilotStyles(): () => void {
  if (typeof document === 'undefined' || !document.head) {
    return () => {};
  }
  let el = document.getElementById(STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ELEMENT_ID;
    el.setAttribute('data-plugin', typeof __DSH_PLUGIN_ID__ === 'string' ? __DSH_PLUGIN_ID__ : 'dsh-autopilot');
    document.head.appendChild(el);
  }
  el.textContent = CSS_TEXT;
  return () => {
    const cur = document.getElementById(STYLE_ELEMENT_ID);
    cur?.remove();
  };
}
