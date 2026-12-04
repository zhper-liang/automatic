const STYLE_ELEMENT_ID = 'dsh-autopilot-styles';

const CSS_TEXT = `
[data-autopilot-hidden-master-row="true"],
[data-autopilot-hidden-master-ws="true"] {
  display: none !important;
}

.ap-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 13px;
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}

.ap-page *,
.ap-modal *,
.ap-drawer *,
.ap-dock * {
  box-sizing: border-box;
}

/* -------------------------------------------------------------------------- */
/* Top Workbench Header & DSH-native Segmented Switcher                       */
/* -------------------------------------------------------------------------- */

.ap-header {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 48px;
  padding: 0 18px;
  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  background: var(--dsw-alias-bg-base, transparent);
  flex-shrink: 0;
}

.ap-brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-weight: 600;
  font-size: 14px;
  color: var(--dsw-alias-label-primary, inherit);
  letter-spacing: -0.01em;
}

.ap-brand-title {
  white-space: nowrap;
}

.ap-header-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ap-segmented {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.1));
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.14));
}

.ap-seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  border-radius: 6px;
  padding: 4px 11px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.35;
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease, border-color 120ms ease, box-shadow 120ms ease;
}

.ap-seg-btn:hover {
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-seg-btn.active {
  background: var(--dsw-alias-bg-base, rgba(255,255,255,0.08));
  border-color: var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
  color: var(--dsw-alias-label-primary, inherit);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0,0,0,0.08);
}

.ap-count-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 16%, transparent);
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

/* -------------------------------------------------------------------------- */
/* DSH-native Buttons, Inputs & Controls                                      */
/* -------------------------------------------------------------------------- */

.ap-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.26));
  background: var(--dsw-alias-bg-layer-1, transparent);
  color: var(--dsw-alias-label-primary, inherit);
  border-radius: 7px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 500;
  line-height: 1.35;
  cursor: pointer;
  white-space: nowrap;
  transition: background 120ms ease, border-color 120ms ease, color 120ms ease, opacity 120ms ease;
}

.ap-btn:hover:not(:disabled) {
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.12));
  border-color: var(--dsw-alias-border-l3, rgba(128,128,128,0.38));
}

.ap-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
}

.ap-btn-sm {
  padding: 3px 8px;
  font-size: 11.5px;
  border-radius: 6px;
}

.ap-btn-ghost {
  border-color: transparent;
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-btn-ghost:hover:not(:disabled),
.ap-btn-ghost.active {
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.12));
  border-color: transparent;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-btn-primary {
  background: var(--dsw-alias-brand-primary, #1f6feb);
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
  color: var(--dsw-alias-label-on-color, #fff);
}

.ap-btn-primary:hover:not(:disabled) {
  opacity: 0.92;
  background: var(--dsw-alias-brand-primary, #1f6feb);
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-btn-danger,
.ap-btn-accent {
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary, #cf222e) 42%, transparent);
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
  width: 26px;
  height: 26px;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-secondary, inherit);
  cursor: pointer;
  transition: background 120ms ease, color 120ms ease;
}

.ap-icon-btn:hover {
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.14));
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-input,
.ap-select,
.ap-textarea {
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.26));
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.05));
  color: var(--dsw-alias-label-primary, inherit);
  border-radius: 7px;
  padding: 6px 10px;
  font: inherit;
  font-size: 12.5px;
  outline: none;
  transition: border-color 120ms ease, box-shadow 120ms ease, background 120ms ease;
}

.ap-input:focus,
.ap-select:focus,
.ap-textarea:focus {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 20%, transparent);
}

.ap-kbd {
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.28));
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.1));
  color: var(--dsw-alias-label-secondary, inherit);
}

/* -------------------------------------------------------------------------- */
/* Option A Hero Composer & Hermes Board Control Strip                        */
/* -------------------------------------------------------------------------- */

.ap-board-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.ap-hero-wrap {
  padding: 12px 18px 10px;
  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.16));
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
  padding: 5px 6px 5px 13px;
  border-radius: 10px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.28));
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.04));
  transition: border-color 120ms ease, box-shadow 120ms ease;
}

.ap-hero-composer:focus-within {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 18%, transparent);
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
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.1));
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

.ap-select-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
  background: var(--dsw-alias-bg-layer-1, transparent);
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-select-subtle {
  border: none;
  background: transparent;
  padding: 2px 2px 2px 0;
  font-size: 12px;
  box-shadow: none !important;
}

.ap-search-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 8px;
  height: 28px;
  width: 220px;
  max-width: 100%;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
  background: var(--dsw-alias-bg-layer-1, transparent);
  color: var(--dsw-alias-label-secondary, inherit);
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
  font-size: 12px;
  outline: none;
}

.ap-inline-hint {
  font-size: 11.5px;
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-defaults-panel {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.04));
  font-size: 12px;
}

.ap-inline-field {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-check-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-primary, inherit);
  cursor: pointer;
  user-select: none;
}

/* -------------------------------------------------------------------------- */
/* 5-Column Auto-Collapsing Kanban & Airy Cards                               */
/* -------------------------------------------------------------------------- */

.ap-kanban {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 10px;
  padding: 14px 18px;
  overflow-x: auto;
  overflow-y: hidden;
  align-items: stretch;
}

.ap-col {
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.035));
  display: flex;
  flex-direction: column;
  min-height: 0;
  transition: width 160ms ease, flex-basis 160ms ease;
}

.ap-col.expanded {
  width: 304px;
  flex: 0 0 304px;
}

.ap-col.collapsed {
  width: 38px;
  flex: 0 0 38px;
  align-items: center;
  padding: 12px 4px;
  user-select: none;
  opacity: 0.78;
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
  font-size: 11.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-col.collapsed .ap-col-count,
.ap-col.collapsed .ap-col-body {
  display: none;
}

.ap-col-head {
  padding: 10px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.15));
  display: flex;
  align-items: center;
  gap: 7px;
  font-weight: 600;
  font-size: 12px;
  flex-shrink: 0;
}

.ap-col-count {
  margin-left: auto;
  font-size: 11px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.1));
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
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  border-radius: 9px;
  background: var(--dsw-alias-bg-base, rgba(255,255,255,0.03));
  padding: 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease, box-shadow 120ms ease;
}

.ap-card:hover {
  border-color: var(--dsw-alias-border-l3, rgba(128,128,128,0.36));
  box-shadow: 0 2px 8px rgba(0,0,0,0.06);
}

.ap-card-needs {
  border-left: 2.5px solid var(--dsw-alias-state-error-primary, #cf222e);
}

.ap-card-native {
  border-left: 2.5px solid var(--dsw-alias-state-error-primary, #cf222e);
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
  font-weight: 600;
  font-size: 13px;
  line-height: 1.35;
  color: var(--dsw-alias-label-primary, inherit);
  word-break: break-word;
}

.ap-status-chip {
  font-size: 10.5px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  padding: 1px 6px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.12));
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

.ap-status-triage {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 12%, transparent);
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-card-summary {
  font-size: 12px;
  line-height: 1.45;
  color: var(--dsw-alias-label-secondary, inherit);
  word-break: break-word;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.ap-card-ask {
  font-size: 12px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-card-error-text {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  padding: 5px 8px;
  border-radius: 6px;
  color: var(--dsw-alias-state-error-primary, #cf222e);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #cf222e) 9%, transparent);
}

.ap-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

.ap-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  padding: 2px 6px;
  border-radius: 5px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.07));
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-pill-accent {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 30%, transparent);
  color: var(--dsw-alias-brand-primary, #1f6feb);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 8%, transparent);
}

.ap-pill-btn {
  cursor: pointer;
}

.ap-pill-btn:hover {
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.16));
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.13));
  padding-top: 6px;
  margin-top: 2px;
}

.ap-snooze-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 7px;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.08));
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
}

/* -------------------------------------------------------------------------- */
/* Hermes-Aligned Side Drawer (DSH Native Slide-In Panel)                     */
/* -------------------------------------------------------------------------- */

@keyframes ap-slide-in {
  from { transform: translateX(24px); opacity: 0.6; }
  to { transform: translateX(0); opacity: 1; }
}

.ap-drawer-backdrop {
  position: fixed;
  inset: 0;
  z-index: 8900;
  background: var(--dsw-alias-bg-mask-2, rgba(0,0,0,0.34));
  backdrop-filter: blur(2px);
  display: flex;
  justify-content: flex-end;
}

.ap-drawer {
  width: 480px;
  max-width: 94vw;
  height: 100%;
  background: var(--dsw-alias-bg-base, #18181b);
  color: var(--dsw-alias-label-primary, inherit);
  border-left: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.28));
  box-shadow: -12px 0 36px rgba(0,0,0,0.24);
  display: flex;
  flex-direction: column;
  animation: ap-slide-in 160ms cubic-bezier(0.16, 1, 0.3, 1);
}

.ap-drawer-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  flex-shrink: 0;
}

.ap-drawer-title-input {
  width: 100%;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-label-primary, inherit);
  font-size: 15px;
  font-weight: 600;
  padding: 2px 4px;
  margin-left: -4px;
  outline: none;
}

.ap-drawer-title-input:hover,
.ap-drawer-title-input:focus {
  border-color: var(--dsw-alias-border-l3, rgba(128,128,128,0.3));
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.06));
}

.ap-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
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
  font-size: 11.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary, inherit);
  letter-spacing: 0.2px;
}

.ap-triage-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 8%, transparent);
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 24%, transparent);
}

.ap-inline-notice {
  font-size: 12px;
  padding: 6px 10px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 10%, transparent);
  color: var(--dsw-alias-brand-primary, #1f6feb);
}

.ap-tail-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ap-tail-item {
  padding: 8px 10px;
  border-radius: 7px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.04));
  font-size: 12px;
}

.ap-tail-role {
  font-size: 10.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-tertiary, gray);
  margin-bottom: 3px;
}

.ap-tail-text {
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.45;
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
  background: var(--dsw-alias-bg-mask-2, rgba(0,0,0,0.42));
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.ap-modal {
  width: 560px;
  max-width: 100%;
  max-height: 90vh;
  overflow-y: auto;
  border-radius: 12px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.3));
  background: var(--dsw-alias-bg-layer-1, #1e1e1e);
  color: var(--dsw-alias-label-primary, inherit);
  box-shadow: 0 20px 48px rgba(0,0,0,0.32);
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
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
  font-size: 14px;
  font-weight: 600;
}

.ap-modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 4px;
}

.ap-quick-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ap-mode-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.ap-mode-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 3px;
  padding: 8px 9px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.24));
  background: var(--dsw-alias-bg-base, transparent);
  color: var(--dsw-alias-label-secondary, inherit);
  cursor: pointer;
  text-align: left;
  transition: border-color 120ms ease, background 120ms ease, color 120ms ease;
}

.ap-mode-card:hover {
  border-color: var(--dsw-alias-border-l3, rgba(128,128,128,0.4));
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-mode-card.active {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 10%, transparent);
  color: var(--dsw-alias-label-primary, inherit);
}

.ap-mode-label {
  font-size: 12px;
  font-weight: 600;
}

.ap-mode-desc {
  font-size: 10.5px;
  opacity: 0.72;
}

.ap-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ap-label {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary, inherit);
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
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  background: var(--dsw-alias-bg-base, rgba(128,128,128,0.03));
}

.ap-dock {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 10px 12px;
  gap: 10px;
  overflow-y: auto;
  font-size: 12px;
}

.ap-dock-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
}

.ap-dock-sec-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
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
  position: absolute;
  top: -5px;
  right: -7px;
  min-width: 15px;
  height: 15px;
  padding: 0 4px;
  border-radius: 999px;
  background: var(--dsw-alias-state-error-primary, #cf222e);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 15px;
  text-align: center;
  pointer-events: none;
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
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l3, rgba(128,128,128,0.28));
  background: var(--dsw-alias-bg-layer-3, #24292f);
  color: var(--dsw-alias-label-primary, #fff);
  box-shadow: 0 10px 28px rgba(0,0,0,0.28);
  font-size: 12px;
}

.ap-placeholder-box {
  margin: 16px 18px;
  padding: 16px;
  border-radius: 9px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.22));
  background: var(--dsw-alias-bg-layer-1, transparent);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* -------------------------------------------------------------------------- */
/* Memory Hub (.md Index Tree + Inline Markdown Editor + Proposals)           */
/* -------------------------------------------------------------------------- */

.ap-scroll-panel {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 14px 18px 24px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ap-section {
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-1, transparent);
  padding: 13px 15px;
  display: flex;
  flex-direction: column;
  gap: 10px;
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
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  border-radius: 8px;
  background: var(--dsw-alias-bg-base, transparent);
  padding: 10px 11px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ap-mem-row {
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  border-radius: 7px;
  background: var(--dsw-alias-bg-base, transparent);
  padding: 8px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.ap-preview-box {
  margin: 0;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  border-radius: 7px;
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.06));
  padding: 10px;
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 11.5px;
  line-height: 1.5;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: 220px;
  overflow-y: auto;
}

.ap-banner {
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-1, rgba(128,128,128,0.05));
  padding: 9px 13px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--dsw-alias-label-secondary, inherit);
}

.ap-mem-split {
  display: grid;
  grid-template-columns: minmax(250px, 320px) minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.ap-md-tree {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 460px;
  overflow-y: auto;
  padding-right: 2px;
}

.ap-md-group-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--dsw-alias-label-secondary, inherit);
  padding: 5px 2px 2px;
  letter-spacing: 0.25px;
}

.ap-md-item {
  text-align: left;
  width: 100%;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.18));
  border-radius: 7px;
  background: var(--dsw-alias-bg-base, transparent);
  color: inherit;
  padding: 7px 9px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 3px;
  transition: background 120ms ease, border-color 120ms ease;
}

.ap-md-item:hover {
  background: var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.09));
}

.ap-md-item.active {
  border-color: var(--dsw-alias-brand-primary, #1f6feb);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary, #1f6feb) 9%, transparent);
}

.ap-md-path {
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, gray);
  word-break: break-all;
}

.ap-md-editor {
  width: 100%;
  min-height: 290px;
  font-family: var(--dsh-font-family-code, ui-monospace, monospace);
  font-size: 12px;
  line-height: 1.55;
  resize: vertical;
}

.ap-git-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  color: var(--dsw-alias-label-secondary, inherit);
  max-height: 150px;
  overflow-y: auto;
}

@media (max-width: 820px) {
  .ap-mem-split,
  .ap-grid-2 {
    grid-template-columns: 1fr;
  }
  .ap-mode-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .ap-col,
  .ap-btn,
  .ap-seg-btn,
  .ap-card,
  .ap-input,
  .ap-select,
  .ap-textarea,
  .ap-mode-card,
  .ap-md-item {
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
