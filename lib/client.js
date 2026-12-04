// Built by scripts/build-client.mjs from src/client/index.tsx — do not edit manually.
window.__ModuleLoader__.load({
  id: "@zhper-liang/dsh-autopilot",
  factory: function (require) {
    var module = { exports: {} };
    var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject,
  name: () => name
});
module.exports = __toCommonJS(index_exports);
var import_react11 = require("react");

// src/client/components/AutopilotWorkbench.tsx
var import_react6 = require("react");

// src/client/store.ts
var import_react = require("react");

// src/client/api.ts
var API_BASE = "/api/autopilot";
async function requestJson(path, init) {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body !== void 0 && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "same-origin",
    ...init,
    headers
  });
  const text = await res.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
  }
  if (!res.ok) {
    const msg = parsed && typeof parsed === "object" && "error" in parsed && typeof parsed.error === "string" ? parsed.error : `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return parsed;
}
function fetchSnapshot() {
  return requestJson("/snapshot");
}
function fetchCatalog(cwd) {
  const query = cwd ? `?cwd=${encodeURIComponent(cwd)}` : "";
  return requestJson(`/catalog${query}`);
}
function patchSettings(patch) {
  return requestJson("/settings", {
    method: "PATCH",
    body: JSON.stringify(patch)
  });
}
function sendMasterMessage(text, mode = "steer") {
  return requestJson("/master/message", {
    method: "POST",
    body: JSON.stringify({ text, mode })
  });
}
function createTask(payload) {
  return requestJson("/tasks", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
function updateTask(id, patch) {
  return requestJson(`/tasks/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(patch)
  });
}
function completeTask(id, forceArchive = false) {
  return requestJson(`/tasks/${encodeURIComponent(id)}/complete`, {
    method: "POST",
    body: JSON.stringify(forceArchive ? { forceArchive: true } : {})
  });
}
function reopenTask(id, restore) {
  return requestJson(`/tasks/${encodeURIComponent(id)}/reopen`, {
    method: "POST",
    body: JSON.stringify(restore ?? {})
  });
}
function snoozeTask(id, until, action = "notify") {
  return requestJson(`/tasks/${encodeURIComponent(id)}/snooze`, {
    method: "POST",
    body: JSON.stringify({ until, action })
  });
}
function wakeTask(id, prompt) {
  return requestJson(`/tasks/${encodeURIComponent(id)}/wake`, {
    method: "POST",
    body: JSON.stringify(prompt ? { prompt } : {})
  });
}
function answerTaskOption(id, option) {
  return requestJson(`/tasks/${encodeURIComponent(id)}/option`, {
    method: "POST",
    body: JSON.stringify({ option })
  });
}
function replyTask(id, text, mode = "queue") {
  return requestJson(`/tasks/${encodeURIComponent(id)}/reply`, {
    method: "POST",
    body: JSON.stringify({ text, mode })
  });
}
function retryTask(id, prompt) {
  return requestJson(`/tasks/${encodeURIComponent(id)}/retry`, {
    method: "POST",
    body: JSON.stringify(prompt ? { prompt } : {})
  });
}
function fetchTaskTail(id, limit = 6) {
  return requestJson(
    `/tasks/${encodeURIComponent(id)}/tail?limit=${encodeURIComponent(String(limit))}`
  );
}
function nudgeHeartbeat() {
  return requestJson("/heartbeat/nudge", {
    method: "POST",
    body: JSON.stringify({})
  });
}
function deleteTask(id) {
  return requestJson(`/tasks/${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
}
function proposeMemoryCandidate(payload) {
  return requestJson("/memory/candidates", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
function promoteMemoryCandidate(id, payload) {
  return requestJson(`/memory/candidates/${encodeURIComponent(id)}/promote`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
function dropMemoryCandidate(id) {
  return requestJson(`/memory/candidates/${encodeURIComponent(id)}`, {
    method: "DELETE"
  });
}
function addFormalMemory(payload) {
  return requestJson("/memory/formal", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
function updateFormalMemory(id, payload) {
  return requestJson(`/memory/formal/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}
function deleteFormalMemory(id, payload) {
  const params = new URLSearchParams({ layer: payload.layer });
  if (payload.projectCwd) params.set("projectCwd", payload.projectCwd);
  return requestJson(`/memory/formal/${encodeURIComponent(id)}?${params.toString()}`, {
    method: "DELETE"
  });
}
function demoteFormalMemory(id, payload) {
  return requestJson(`/memory/formal/${encodeURIComponent(id)}/demote`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
function fetchMemoryFiles() {
  return requestJson("/memory/files");
}
function revertLongTermDirty() {
  return requestJson("/memory/audit/revert", {
    method: "POST",
    body: JSON.stringify({})
  });
}
function commitLongTermDirty(message) {
  return requestJson("/memory/audit/commit", {
    method: "POST",
    body: JSON.stringify(message ? { message } : {})
  });
}
function requestWorkspaceProfile(payload) {
  return requestJson("/memory/workspace-profile", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
function readMemoryFile(path) {
  return requestJson(`/memory/file?path=${encodeURIComponent(path)}`);
}
function saveMemoryFile(path, content, message) {
  return requestJson("/memory/file", {
    method: "PUT",
    body: JSON.stringify({ path, content, ...message ? { message } : {} })
  });
}
function searchMemories(q, cwd) {
  const params = new URLSearchParams({ q });
  if (cwd) params.set("cwd", cwd);
  return requestJson(`/memory/search?${params.toString()}`);
}
function approveMemoryProposal(id, overrides) {
  return requestJson(`/memory/proposals/${encodeURIComponent(id)}/approve`, {
    method: "POST",
    body: JSON.stringify(overrides ?? {})
  });
}
function rejectMemoryProposal(id) {
  return requestJson(`/memory/proposals/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: JSON.stringify({})
  });
}
function tidyMemories() {
  return requestJson("/memory/tidy", { method: "POST", body: JSON.stringify({}) });
}
function distillMemoriesNow() {
  return requestJson("/memory/distill", { method: "POST", body: JSON.stringify({}) });
}
function fetchSchedules() {
  return requestJson("/schedules");
}
function createSchedule(payload) {
  return requestJson("/schedules", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}
function updateSchedule(id, payload) {
  return requestJson(`/schedules/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}
function deleteSchedule(id, expectedUpdatedAt) {
  const params = new URLSearchParams();
  if (expectedUpdatedAt) params.set("expectedUpdatedAt", expectedUpdatedAt);
  const query = params.toString();
  return requestJson(`/schedules/${encodeURIComponent(id)}${query ? `?${query}` : ""}`, {
    method: "DELETE"
  });
}
function runSchedule(id) {
  return requestJson(`/schedules/${encodeURIComponent(id)}/run`, {
    method: "POST",
    body: JSON.stringify({})
  });
}

// src/client/store.ts
var WORKSPACE_STORAGE_KEY = "dsh-autopilot:board-workspace";
function loadSavedWorkspace() {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage.getItem(WORKSPACE_STORAGE_KEY) || "all";
    }
  } catch {
  }
  return "all";
}
var EMPTY_TASK_MAP = /* @__PURE__ */ new Map();
var INITIAL_STATE = {
  snapshot: null,
  tasksBySession: EMPTY_TASK_MAP,
  catalog: null,
  schedules: { available: true, items: [], loading: false, error: null },
  memoryLibrary: { files: [], proposals: [], archivedProposals: [], gitHistory: [], loading: false, error: null },
  loading: true,
  error: null,
  activeTab: "kanban",
  selectedTaskId: null,
  selectedWorkspace: loadSavedWorkspace(),
  searchQuery: "",
  nudging: false,
  quickCaptureOpen: false,
  createModalOpen: false,
  undoToast: null
};
function stripUndefinedProps(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== void 0) out[k] = v;
  }
  return out;
}
var AutopilotClientStore = class {
  state = INITIAL_STATE;
  listeners = /* @__PURE__ */ new Set();
  eventSource = null;
  retryTimer;
  debounceTimer;
  undoTimer;
  undoSeq = 0;
  retryAttempt = 0;
  disposed = false;
  schedulesLoaded = false;
  catalogInFlight = null;
  schedulesInFlight = null;
  getSnapshot = () => this.state;
  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  setState(patch) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
      }
    }
  }
  start() {
    this.disposed = false;
    void this.refreshSnapshot();
    this.connectSse();
  }
  dispose() {
    this.disposed = true;
    this.schedulesLoaded = false;
    this.catalogInFlight = null;
    this.schedulesInFlight = null;
    if (this.retryTimer !== void 0) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = void 0;
    }
    if (this.debounceTimer !== void 0) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = void 0;
    }
    if (this.undoTimer !== void 0) {
      window.clearTimeout(this.undoTimer);
      this.undoTimer = void 0;
    }
    if (this.eventSource) {
      try {
        this.eventSource.close();
      } catch {
      }
      this.eventSource = null;
    }
    this.listeners.clear();
  }
  scheduleRefresh = (opts) => {
    if (this.disposed) return;
    if (this.debounceTimer !== void 0) window.clearTimeout(this.debounceTimer);
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = void 0;
      void this.refreshSnapshot();
      if (this.state.selectedTaskId || this.state.createModalOpen || opts?.schedules && this.schedulesLoaded) {
        void this.refreshSchedules();
      }
      if (this.state.activeTab === "memory") {
        void this.refreshMemoryLibrary();
      }
    }, 120);
  };
  connectSse() {
    if (this.disposed || typeof EventSource !== "function") return;
    let errCount = 0;
    const source = new EventSource("/api/autopilot/events");
    this.eventSource = source;
    source.onopen = () => {
      errCount = 0;
      this.retryAttempt = 0;
    };
    source.addEventListener("ready", () => {
      errCount = 0;
      this.retryAttempt = 0;
    });
    source.addEventListener("change", (ev) => {
      errCount = 0;
      let isSched = false;
      let isMem = false;
      try {
        const data = JSON.parse(ev.data || "{}");
        isSched = typeof data.reason === "string" && data.reason.startsWith("schedule");
        isMem = typeof data.reason === "string" && data.reason.startsWith("memory");
      } catch {
        isSched = false;
        isMem = false;
      }
      this.scheduleRefresh({ schedules: isSched, memory: isMem });
    });
    source.onerror = () => {
      errCount += 1;
      if (errCount < 4) return;
      try {
        source.close();
      } catch {
      }
      this.eventSource = null;
      if (this.disposed || this.retryTimer !== void 0) return;
      const delay = Math.min(5e3 * 2 ** this.retryAttempt, 6e4);
      this.retryAttempt += 1;
      this.retryTimer = window.setTimeout(() => {
        this.retryTimer = void 0;
        this.connectSse();
      }, delay);
    };
  }
  async refreshAll() {
    await Promise.all([
      this.refreshSnapshot(),
      this.refreshCatalog(),
      ...this.schedulesLoaded || this.state.selectedTaskId || this.state.createModalOpen ? [this.refreshSchedules()] : [],
      ...this.state.activeTab === "memory" ? [this.refreshMemoryLibrary()] : []
    ]);
  }
  ensureCatalog(cwd) {
    if (this.state.catalog !== null) return Promise.resolve();
    if (!this.catalogInFlight) {
      this.catalogInFlight = this.refreshCatalog(cwd).finally(() => {
        this.catalogInFlight = null;
      });
    }
    return this.catalogInFlight;
  }
  ensureSchedules() {
    if (this.schedulesLoaded) return Promise.resolve();
    if (!this.schedulesInFlight) {
      this.schedulesInFlight = this.refreshSchedules().finally(() => {
        this.schedulesInFlight = null;
      });
    }
    return this.schedulesInFlight;
  }
  async refreshMemoryLibrary() {
    this.setState({ memoryLibrary: { ...this.state.memoryLibrary, loading: true, error: null } });
    try {
      const data = await fetchMemoryFiles();
      if (this.disposed) return;
      this.setState({
        memoryLibrary: {
          files: data.files ?? [],
          proposals: data.proposals ?? [],
          archivedProposals: data.archivedProposals ?? [],
          gitHistory: data.gitHistory ?? [],
          audit: data.audit,
          workspaceProfiles: data.workspaceProfiles ?? [],
          loading: false,
          error: null
        }
      });
    } catch (err) {
      if (this.disposed) return;
      const msg = err instanceof Error ? err.message : String(err);
      this.setState({ memoryLibrary: { ...this.state.memoryLibrary, loading: false, error: msg } });
    }
  }
  async refreshSchedules() {
    this.setState({ schedules: { ...this.state.schedules, loading: true, error: null } });
    try {
      const res = await fetchSchedules();
      if (this.disposed) return;
      this.schedulesLoaded = true;
      this.setState({
        schedules: { available: res.available !== false, items: res.items ?? [], loading: false, error: null }
      });
    } catch (err) {
      if (this.disposed) return;
      const msg = err instanceof Error ? err.message : String(err);
      const unavailable = /unavailable|501/i.test(msg);
      if (unavailable) this.schedulesLoaded = true;
      this.setState({
        schedules: {
          available: !unavailable,
          items: unavailable ? [] : this.state.schedules.items,
          loading: false,
          error: unavailable ? null : msg
        }
      });
    }
  }
  async refreshSnapshot() {
    try {
      const snapshot = await fetchSnapshot();
      if (this.disposed) return;
      const tasksBySession = /* @__PURE__ */ new Map();
      for (const task of snapshot.tasks) tasksBySession.set(task.sessionId, task);
      this.setState({ snapshot, tasksBySession, loading: false, error: null });
    } catch (err) {
      if (this.disposed) return;
      const msg = err instanceof Error ? err.message : String(err);
      this.setState({ loading: false, error: msg });
    }
  }
  async refreshCatalog(cwd) {
    try {
      const catalog = await fetchCatalog(cwd);
      if (this.disposed) return;
      this.setState({ catalog });
    } catch {
    }
  }
  setActiveTab(activeTab) {
    this.setState({ activeTab });
  }
  openTaskDrawer(taskId) {
    if (taskId) {
      void this.refreshSchedules();
      void this.refreshCatalog();
    }
    this.setState({ selectedTaskId: taskId });
  }
  setSelectedWorkspace(selectedWorkspace) {
    const clean = selectedWorkspace || "all";
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(WORKSPACE_STORAGE_KEY, clean);
      }
    } catch {
    }
    this.setState({ selectedWorkspace: clean });
  }
  setSearchQuery(searchQuery) {
    this.setState({ searchQuery });
  }
  setQuickCaptureOpen(quickCaptureOpen) {
    this.setState({ quickCaptureOpen });
  }
  setCreateModalOpen(createModalOpen) {
    if (createModalOpen) {
      void this.refreshCatalog(this.state.snapshot?.settings.defaultCwd ?? this.state.snapshot?.defaultCwd);
      void this.ensureSchedules();
    }
    this.setState({ createModalOpen });
  }
  showUndoToast(message, onUndo) {
    if (this.undoTimer !== void 0) window.clearTimeout(this.undoTimer);
    const id = ++this.undoSeq;
    this.setState({ undoToast: { id, message, onUndo } });
    this.undoTimer = window.setTimeout(() => {
      this.undoTimer = void 0;
      if (this.state.undoToast?.id === id) {
        this.setState({ undoToast: null });
      }
    }, 5e3);
  }
  dismissUndoToast() {
    if (this.undoTimer !== void 0) {
      window.clearTimeout(this.undoTimer);
      this.undoTimer = void 0;
    }
    this.setState({ undoToast: null });
  }
  async triggerUndo() {
    const toast = this.state.undoToast;
    if (!toast || toast.busy) return;
    if (this.undoTimer !== void 0) {
      window.clearTimeout(this.undoTimer);
      this.undoTimer = void 0;
    }
    this.setState({ undoToast: { ...toast, busy: true } });
    try {
      await toast.onUndo();
    } finally {
      this.setState({ undoToast: null });
    }
  }
  /* ------------------------------ Mutations ------------------------------- */
  async sendMasterMessage(text) {
    await sendMasterMessage(text, "steer");
    await this.refreshSnapshot();
  }
  async patchSettings(patch) {
    await patchSettings(patch);
    await this.refreshSnapshot();
  }
  async createTask(payload) {
    const { task } = await createTask(payload);
    await Promise.all([this.refreshSnapshot(), payload.schedule?.timing ? this.refreshSchedules() : Promise.resolve()]);
    return task;
  }
  async updateTask(id, patch) {
    const { task } = await updateTask(id, patch);
    await this.refreshSnapshot();
    return task;
  }
  async deleteTask(id) {
    await deleteTask(id);
    if (this.state.selectedTaskId === id) {
      this.setState({ selectedTaskId: null });
    }
    await this.refreshSnapshot();
  }
  async completeTaskWithUndo(task, forceArchive = false) {
    const prev = stripUndefinedProps({
      status: task.status,
      attention: task.attention,
      attentionReason: task.attentionReason,
      ask: task.ask,
      options: task.options,
      lastError: task.lastError,
      snoozedUntil: task.snoozedUntil,
      summary: task.summary
    });
    const { task: next } = await completeTask(task.id, forceArchive);
    await this.refreshSnapshot();
    const isRecurringAck = !forceArchive && task.schedule?.mode === "recurring" && !task.schedule.paused && next.column === "later";
    const toastMsg = isRecurringAck ? `\u5DF2\u9605\u672C\u6B21\u7ED3\u679C\uFF0C\u300C${task.title}\u300D\u5DF2\u56DE\u5230\u6392\u671F\u7B49\u5F85\u4E0B\u6B21\u89E6\u53D1` : `\u5DF2\u5B8C\u6210\u300C${task.title}\u300D`;
    this.showUndoToast(toastMsg, async () => {
      await reopenTask(task.id, prev);
      await this.refreshSnapshot();
    });
  }
  async snoozeTaskWithUndo(task, untilIso, label, action = "notify") {
    const prev = stripUndefinedProps({
      status: task.status,
      attention: task.attention,
      attentionReason: task.attentionReason,
      ask: task.ask,
      options: task.options,
      lastError: task.lastError,
      snoozedUntil: task.snoozedUntil,
      snoozeAction: task.snoozeAction,
      summary: task.summary
    });
    await snoozeTask(task.id, untilIso, action);
    await this.refreshSnapshot();
    const suffix = action === "wake_worker" ? "\uFF08\u5230\u70B9\u81EA\u52A8\u6267\u884C\uFF09" : "\uFF08\u5230\u70B9\u6D6E\u56DE\u770B\u677F\uFF09";
    this.showUndoToast(`\u5DF2\u5C06\u300C${task.title}\u300D\u63A8\u8FDF\u81F3 ${label}${suffix}`, async () => {
      await reopenTask(task.id, prev);
      await this.refreshSnapshot();
    });
  }
  async nudgeNow() {
    this.setState({ nudging: true });
    try {
      const { result } = await nudgeHeartbeat();
      await this.refreshSnapshot();
      return result;
    } finally {
      this.setState({ nudging: false });
    }
  }
  async triageAssistTask(task, mode) {
    const baseInfo = [
      `\u4EFB\u52A1 ID\uFF1A${task.id}`,
      `\u6807\u9898\uFF1A${task.title}`,
      task.description ? `\u73B0\u6709\u63CF\u8FF0\uFF1A${task.description}` : task.summary ? `\u73B0\u6709\u8BF4\u660E\uFF1A${task.summary}` : "",
      task.cwd ? `\u5F53\u524D\u76EE\u5F55\uFF1A${task.cwd}` : ""
    ].filter(Boolean).join("\n");
    const prompt = mode === "specify" ? `\u8BF7\u5E2E\u6211\u7EC6\u5316\u5206\u8BCA\u5361\u7247\uFF08Specify\uFF09\uFF1A
${baseInfo}

\u8BF7\u8865\u5145\u6E05\u6670\u7684\u76EE\u6807\u3001\u5B9E\u65BD\u8DEF\u5F84\u548C\u9A8C\u6536\u6807\u51C6\uFF0C\u5E76\u7528 autopilot_task_update \u66F4\u65B0\u8BE5\u4EFB\u52A1\u7684 description \u548C summary\uFF08\u6682\u4FDD\u6301 triage \u72B6\u6001\u6216\u8BE2\u95EE\u6211\u662F\u5426\u542F\u52A8\uFF09\u3002` : `\u8BF7\u5E2E\u6211\u62C6\u89E3\u5206\u8BCA\u5361\u7247\uFF08Decompose\uFF09\uFF1A
${baseInfo}

\u8BF7\u5C06\u8BE5\u60F3\u6CD5\u62C6\u6210 2\uFF5E4 \u4E2A\u53EF\u6267\u884C\u5B50\u4EFB\u52A1\uFF08\u5408\u7406\u6311\u9009\u5BF9\u5E94\u5DE5\u4F5C\u533A cwd\uFF09\uFF0C\u5E76\u901A\u8FC7 autopilot_task_create \u521B\u5EFA\uFF08startMode="later" \u6216\u76F4\u63A5\u8BF4\u660E\u8BA1\u5212\u4F9B\u6211\u786E\u8BA4\uFF09\u3002`;
    await this.sendMasterMessage(prompt);
  }
  async wakeTaskNow(taskId) {
    await wakeTask(taskId);
    await this.refreshSnapshot();
  }
  async pickTaskOption(taskId, option) {
    await answerTaskOption(taskId, option);
    await this.refreshSnapshot();
  }
  async replyToTask(taskId, text) {
    await replyTask(taskId, text, "queue");
    await this.refreshSnapshot();
  }
  async retryTask(taskId) {
    await retryTask(taskId);
    await this.refreshSnapshot();
  }
  /* --------------------------- Memory Hub Actions ------------------------- */
  async proposeMemoryCandidate(payload) {
    await proposeMemoryCandidate(payload);
    await this.refreshSnapshot();
  }
  async promoteMemoryCandidate(candidateId, target) {
    const res = await promoteMemoryCandidate(candidateId, target);
    await this.refreshSnapshot();
    const label = target.layer === "master" ? "\u4E3B\u7BA1\u5C42" : target.layer === "all-projects" ? "\u6240\u6709\u9879\u76EE\u5C42" : "\u9879\u76EE\u5C42";
    this.showUndoToast(`\u5DF2\u5F52\u5165\u300C${label}\u300D\u6B63\u5F0F\u8BB0\u5FC6`, async () => {
      await demoteFormalMemory(res.item.id, { layer: target.layer, projectCwd: target.projectCwd });
      await this.refreshSnapshot();
    });
  }
  async dropMemoryCandidate(cand) {
    await dropMemoryCandidate(cand.id);
    await this.refreshSnapshot();
    this.showUndoToast("\u5DF2\u4E22\u5F03\u8BE5\u6761\u8BB0\u5FC6\u5019\u9009", async () => {
      await proposeMemoryCandidate({
        content: cand.content,
        source: cand.source,
        suggestedLayer: cand.suggestedLayer,
        suggestedProject: cand.suggestedProject
      });
      await this.refreshSnapshot();
    });
  }
  async addFormalMemory(payload) {
    await addFormalMemory(payload);
    await this.refreshSnapshot();
  }
  async updateFormalMemory(id, payload) {
    await updateFormalMemory(id, payload);
    await this.refreshSnapshot();
  }
  async deleteFormalMemoryWithUndo(item, layer, projectCwd) {
    await deleteFormalMemory(item.id, { layer, projectCwd });
    await this.refreshSnapshot();
    this.showUndoToast("\u5DF2\u5220\u9664\u4E00\u6761\u6B63\u5F0F\u8BB0\u5FC6", async () => {
      await addFormalMemory({ layer, projectCwd, content: item.content });
      await this.refreshSnapshot();
    });
  }
  async demoteFormalMemoryWithUndo(item, layer, projectCwd) {
    const res = await demoteFormalMemory(item.id, { layer, projectCwd });
    await this.refreshSnapshot();
    this.showUndoToast("\u5DF2\u5C06\u6B63\u5F0F\u8BB0\u5FC6\u9000\u56DE\u5019\u9009\u533A", async () => {
      await promoteMemoryCandidate(res.candidate.id, { layer, projectCwd });
      await this.refreshSnapshot();
    });
  }
  async saveMemoryMarkdown(path, content, message) {
    const saved = await saveMemoryFile(path, content, message);
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return saved;
  }
  async approveProposal(id, overrides) {
    const res = await approveMemoryProposal(id, overrides);
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }
  async rejectProposal(id) {
    const res = await rejectMemoryProposal(id);
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }
  async tidyMemoryLibrary() {
    const res = await tidyMemories();
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res.result;
  }
  async distillMemoryNow() {
    const res = await distillMemoriesNow();
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }
  async revertLongTermDirty() {
    const res = await revertLongTermDirty();
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res.audit;
  }
  async commitLongTermDirty(message) {
    const res = await commitLongTermDirty(message);
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }
  async requestWorkspaceProfile(cwd, title) {
    const res = await requestWorkspaceProfile({ cwd, title });
    await Promise.all([this.refreshMemoryLibrary(), this.refreshSnapshot()]);
    return res;
  }
  /* --------------------------- Schedule Actions --------------------------- */
  async createSchedule(payload) {
    await createSchedule(payload);
    await this.refreshSchedules();
  }
  async toggleScheduleActive(id, active, expectedUpdatedAt) {
    await updateSchedule(id, {
      patch: { active },
      ...expectedUpdatedAt ? { expectedUpdatedAt } : {}
    });
    await this.refreshSchedules();
  }
  async deleteSchedule(id, expectedUpdatedAt) {
    await deleteSchedule(id, expectedUpdatedAt);
    await this.refreshSchedules();
  }
  async runScheduleNow(id) {
    await runSchedule(id);
    await this.refreshSchedules();
  }
};
var clientStore = new AutopilotClientStore();
function useAutopilotStore(selector) {
  return (0, import_react.useSyncExternalStore)(
    clientStore.subscribe,
    () => selector(clientStore.getSnapshot()),
    () => selector(INITIAL_STATE)
  );
}

// src/client/components/Icons.tsx
var import_jsx_runtime = require("react/jsx-runtime");
function Svg({ size = 14, children }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.65,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
      style: { flexShrink: 0 },
      children
    }
  );
}
function CompassIcon({ size = 15 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "9.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "15.8 8.2 13.7 13.7 8.2 15.8 10.3 10.3 15.8 8.2" })
  ] });
}
function KanbanIcon({ size = 15 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "3", width: "18", height: "18", rx: "2.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "9", y1: "3", x2: "9", y2: "21" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "15", y1: "3", x2: "15", y2: "21" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "6", y1: "8", x2: "6", y2: "14" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "8", x2: "12", y2: "11" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "18", y1: "8", x2: "18", y2: "16" })
  ] });
}
function SparklesIcon({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8L12 3z" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" })
  ] });
}
function PlusIcon({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M12 5v14M5 12h14" }) });
}
function SendIcon({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M22 2L11 13" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "22 2 15 22 11 13 2 9 22 2" })
  ] });
}
function SearchIcon({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "11", cy: "11", r: "7.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 21l-4.35-4.35" })
  ] });
}
function RefreshIcon({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 12a9 9 0 1 1-2.64-6.36" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "21 3 21 9 15 9" })
  ] });
}
function ClockIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "9.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "12 7 12 12 15.5 14" })
  ] });
}
function RepeatIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "17 1 21 5 17 9" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 11V9a4 4 0 0 1 4-4h14" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "7 23 3 19 7 15" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 13v2a4 4 0 0 1-4 4H3" })
  ] });
}
function CheckIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "20 6 9 17 4 12" }) });
}
function PlayIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "6 4 20 12 6 20 6 4" }) });
}
function FolderIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" }) });
}
function SlidersIcon({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "6", x2: "20", y2: "6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "12", x2: "20", y2: "12" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "4", y1: "18", x2: "20", y2: "18" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "9", cy: "6", r: "2", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "15", cy: "12", r: "2", fill: "currentColor" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "11", cy: "18", r: "2", fill: "currentColor" })
  ] });
}
function XIcon({ size = 14 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "18", y1: "6", x2: "6", y2: "18" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "6", y1: "6", x2: "18", y2: "18" })
  ] });
}
function ExternalLinkIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "15 3 21 3 21 9" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "10", y1: "14", x2: "21", y2: "3" })
  ] });
}
function TrashIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "3 6 5 6 21 6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M10 11v6M14 11v6" })
  ] });
}
function MessageIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" }) });
}
function LayersIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polygon", { points: "12 2 2 7 12 12 22 7 12 2" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "2 12 12 17 22 12" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "2 17 12 22 22 17" })
  ] });
}
function AlertIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", { cx: "12", cy: "12", r: "9.5" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "8", x2: "12", y2: "13" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", { x1: "12", y1: "16.5", x2: "12.01", y2: "16.5" })
  ] });
}

// src/client/components/KanbanBoard.tsx
var import_react3 = require("react");

// src/client/components/TaskCard.tsx
var import_react2 = require("react");

// src/client/components/helpers.ts
var WEEKDAY_LABELS = [
  { num: 1, label: "\u4E00" },
  { num: 2, label: "\u4E8C" },
  { num: 3, label: "\u4E09" },
  { num: 4, label: "\u56DB" },
  { num: 5, label: "\u4E94" },
  { num: 6, label: "\u516D" },
  { num: 7, label: "\u65E5" }
];
function collectNativePendingSessions(statusMap, sessionList, tasks) {
  if (!statusMap || typeof statusMap.entries !== "function") return [];
  const handledTaskSessions = new Set(
    tasks.filter((t) => t.column === "needs_you" || t.column === "done").map((t) => t.sessionId)
  );
  const out = [];
  for (const [sessionId, status] of statusMap.entries()) {
    if (sessionId.startsWith("autopilot-triage-") || sessionId.startsWith("autopilot-distill-")) continue;
    if (!status?.pendingInteraction) continue;
    if (handledTaskSessions.has(sessionId)) continue;
    const summary = sessionList?.byId?.[sessionId];
    const title = summary?.displayTitle || summary?.title || sessionId;
    out.push({
      sessionId,
      title,
      cwd: summary?.cwd,
      kind: status.pendingInteraction.kind || "interaction",
      key: status.pendingInteraction.key
    });
  }
  return out;
}
function countNeedsYouTotal(tasks, nativePending) {
  return tasks.filter((t) => t.column === "needs_you").length + nativePending.length;
}
function computeSnoozeIso(preset, now = /* @__PURE__ */ new Date()) {
  const d = new Date(now.getTime());
  if (preset === "2h") {
    d.setTime(d.getTime() + 2 * 60 * 60 * 1e3);
    return d.toISOString();
  }
  if (preset === "tomorrow9") {
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    return d.toISOString();
  }
  const day = d.getDay();
  const daysUntilMon = (8 - day) % 7 || 7;
  d.setDate(d.getDate() + daysUntilMon);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}
function encodeModelKey(spec) {
  if (!spec) return "";
  return `${spec.provider}/${spec.model}`;
}
function decodeModelKey(raw) {
  const trimmed = raw.trim();
  const slash = trimmed.indexOf("/");
  if (slash <= 0 || slash === trimmed.length - 1) return void 0;
  return {
    provider: trimmed.slice(0, slash),
    model: trimmed.slice(slash + 1)
  };
}
function formatModelLabel(spec) {
  if (!spec) return "\u8DDF\u968F\u9ED8\u8BA4";
  return spec.reasoningEffort ? `${spec.model} (${spec.reasoningEffort})` : spec.model;
}
function shortPath(cwd) {
  const clean = cwd.trim();
  if (!clean) return "~";
  const parts = clean.split("/").filter(Boolean);
  return parts.length >= 2 ? parts.slice(-2).join("/") : clean;
}
function formatCompactTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function formatTaskStatusLabel(task) {
  if (task.lastError) return "\u51FA\u9519";
  if (task.running) return "\u8FD0\u884C\u4E2D";
  if (task.column === "triage") return "\u5F85\u5B8C\u5584";
  if (task.column === "done") return "\u5DF2\u5B8C\u6210";
  if (task.column === "later") {
    if (task.schedule?.mode === "recurring") {
      return task.schedule.paused ? "\u5468\u671F\u5DF2\u6682\u505C" : task.schedule.summary || "\u5468\u671F\u6267\u884C";
    }
    if (task.snoozedUntil) {
      return `${formatCompactTime(task.snoozedUntil)}${task.snoozeAction === "wake_worker" ? " \u81EA\u52A8\u6267\u884C" : ""}`;
    }
    if (task.schedule?.nextRunAt) {
      return formatCompactTime(task.schedule.nextRunAt);
    }
    return "\u5DF2\u6392\u671F";
  }
  if (task.attentionReason === "followup") return "\u8DDF\u8FDB\u5230\u671F";
  if (task.attentionReason === "blocked") return "\u5F85\u62CD\u677F";
  return "\u5F85\u9A8C\u6536";
}
function nativePendingLabel(kind) {
  if (kind.includes("approval")) return "\u7B49\u5F85\u6279\u51C6\u5DE5\u5177\u6216\u547D\u4EE4\u6267\u884C";
  if (kind.includes("question") || kind.includes("ask")) return "\u7B49\u5F85\u56DE\u7B54\u4EE3\u7406\u63D0\u95EE";
  return `\u7B49\u5F85\u4EA4\u4E92 (${kind})`;
}
function formatScheduleRule(item) {
  const shortTime = item.time ? item.time.slice(0, 5) : "";
  switch (item.kind) {
    case "daily":
      return `\u6BCF\u5929 ${shortTime}`;
    case "weekly": {
      const days = (item.weekdays ?? []).map((d) => WEEKDAY_LABELS.find((w) => w.num === d)?.label ?? String(d)).join("\u3001");
      return `\u6BCF\u5468${days} ${shortTime}`;
    }
    case "every": {
      const mins = Math.round((item.everySeconds ?? 60) / 60);
      return `\u6BCF ${mins >= 1 ? `${mins} \u5206\u949F` : `${item.everySeconds} \u79D2`}`;
    }
    case "after": {
      const mins = Math.round((item.afterSeconds ?? 60) / 60);
      return `${mins >= 1 ? `${mins} \u5206\u949F\u540E` : `${item.afterSeconds} \u79D2\u540E`}`;
    }
    case "at":
      return "\u4E00\u6B21\u6027\u5B9A\u65F6";
    case "cron":
      return `Cron: ${item.expression || ""}`;
    case "rrule":
      return "RRULE";
    default:
      return item.kind;
  }
}
function buildRecurringTimingPayload(input) {
  const normalizedTime = input.clockTime.length === 5 ? `${input.clockTime}:00` : input.clockTime;
  const shortClock = input.clockTime.slice(0, 5);
  if (input.kind === "daily") {
    return {
      timing: { kind: "daily", daily: { time: normalizedTime, time_zone: input.timeZone } },
      summary: `\u6BCF\u5929 ${shortClock}`
    };
  }
  if (input.kind === "weekly") {
    const days = input.weekdays.length ? input.weekdays : [1, 2, 3, 4, 5];
    const labels = days.map((d) => WEEKDAY_LABELS.find((w) => w.num === d)?.label ?? String(d)).join("\u3001");
    return {
      timing: { kind: "weekly", weekly: { time: normalizedTime, time_zone: input.timeZone, weekdays: days } },
      summary: `\u6BCF\u5468${labels} ${shortClock}`
    };
  }
  if (input.kind === "every") {
    const mins = Math.max(1, Math.round(input.intervalMinutes || 60));
    return {
      timing: { kind: "every", every_seconds: mins * 60 },
      summary: `\u6BCF ${mins} \u5206\u949F`
    };
  }
  const expr = input.cronExpr.trim() || "0 9 * * 1-5";
  return {
    timing: { kind: "cron", cron: { expression: expr, time_zone: input.timeZone } },
    summary: `Cron: ${expr}`
  };
}
function filterTasksForBoard(tasks, workspaceFilter, searchQuery) {
  const ws = workspaceFilter && workspaceFilter !== "all" ? workspaceFilter.trim() : "";
  const q = searchQuery.trim().toLowerCase();
  return tasks.filter((task) => {
    if (ws && task.cwd !== ws) return false;
    if (!q) return true;
    return task.title.toLowerCase().includes(q) || task.summary.toLowerCase().includes(q) || (task.description?.toLowerCase().includes(q) ?? false) || task.cwd.toLowerCase().includes(q) || (task.schedule?.summary?.toLowerCase().includes(q) ?? false);
  });
}
var HIDDEN_MASTER_ROW_ATTR = "data-autopilot-hidden-master-row";
var HIDDEN_MASTER_WS_ATTR = "data-autopilot-hidden-master-ws";
var SIDEBAR_STOP_TAGS = /* @__PURE__ */ new Set(["ASIDE", "NAV", "MAIN", "BODY", "HTML"]);
var UNSAFE_WS_BASES = /* @__PURE__ */ new Set(["", "~", "home", "users", "root"]);
function isDedicatedMasterWorkspacePath(masterCwd) {
  if (!masterCwd?.trim()) return "autopilot";
  const clean = masterCwd.replace(/\\/g, "/").replace(/\/+$/, "");
  const base = clean.split("/").pop()?.toLowerCase() ?? "";
  if (UNSAFE_WS_BASES.has(base)) return null;
  if (base === "autopilot" || clean.toLowerCase().includes("/.dsh/")) {
    return base || "autopilot";
  }
  return null;
}
function findMasterRowElement(anchor) {
  const matched = anchor.closest?.('li, [role="treeitem"], [role="listitem"], [data-session-id], button, a, [role="button"]') ?? null;
  let row = matched ?? anchor.parentElement;
  if (!row || SIDEBAR_STOP_TAGS.has(row.tagName.toUpperCase())) return null;
  if (row.tagName.toUpperCase() !== "LI" && row.parentElement && row.parentElement.tagName.toUpperCase() === "LI" && row.parentElement.children.length <= 2) {
    row = row.parentElement;
  }
  return SIDEBAR_STOP_TAGS.has(row.tagName.toUpperCase()) ? null : row;
}
function hasOtherVisibleSiblings(row) {
  const parent = row.parentElement;
  if (!parent) return false;
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (!child || child === row) continue;
    if (child.getAttribute(HIDDEN_MASTER_ROW_ATTR) === "true") continue;
    return true;
  }
  return false;
}
function findDedicatedWorkspaceGroup(row, expectedBase) {
  if (hasOtherVisibleSiblings(row)) return null;
  const rowText = (row.textContent ?? "").trim().toLowerCase();
  let cur = row.parentElement;
  for (let depth = 0; depth < 5 && cur; depth++) {
    if (SIDEBAR_STOP_TAGS.has(cur.tagName.toUpperCase())) break;
    const totalText = (cur.textContent ?? "").trim().toLowerCase();
    const withoutRow = rowText ? totalText.replace(rowText, "").trim() : totalText;
    const titleAttr = (cur.getAttribute("title") ?? cur.getAttribute("aria-label") ?? "").toLowerCase();
    if ((withoutRow.includes(expectedBase) || titleAttr.includes(expectedBase)) && withoutRow.length < 160) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return null;
}
function hasOtherHiddenSiblings(row) {
  const parent = row.parentElement;
  if (!parent) return false;
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (!child || child === row) continue;
    if (child.getAttribute(HIDDEN_MASTER_ROW_ATTR) === "true") return true;
  }
  return false;
}
function hideMasterSidebarRow(anchor, masterCwd) {
  if (!anchor) return () => {
  };
  const row = findMasterRowElement(anchor);
  if (!row) return () => {
  };
  row.setAttribute(HIDDEN_MASTER_ROW_ATTR, "true");
  const expectedBase = isDedicatedMasterWorkspacePath(masterCwd);
  let wsGroup = null;
  const syncWorkspaceGroup = () => {
    if (!expectedBase) return;
    if (hasOtherVisibleSiblings(row)) {
      if (wsGroup) {
        wsGroup.removeAttribute(HIDDEN_MASTER_WS_ATTR);
        wsGroup = null;
      }
      return;
    }
    if (!wsGroup) {
      wsGroup = findDedicatedWorkspaceGroup(row, expectedBase);
    }
    if (wsGroup) {
      wsGroup.setAttribute(HIDDEN_MASTER_WS_ATTR, "true");
    }
  };
  syncWorkspaceGroup();
  let observer;
  if (typeof MutationObserver === "function" && row.parentElement && "nodeType" in row.parentElement) {
    observer = new MutationObserver(() => syncWorkspaceGroup());
    observer.observe(row.parentElement, { childList: true });
  }
  return () => {
    observer?.disconnect();
    row.removeAttribute(HIDDEN_MASTER_ROW_ATTR);
    if (!hasOtherHiddenSiblings(row)) {
      wsGroup?.removeAttribute(HIDDEN_MASTER_WS_ATTR);
    }
  };
}

// src/client/components/TaskCard.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function TaskCard({
  task,
  compact = false,
  openSession
}) {
  const [snoozeOpen, setSnoozeOpen] = (0, import_react2.useState)(false);
  const [snoozeAction, setSnoozeAction] = (0, import_react2.useState)("notify");
  const [busy, setBusy] = (0, import_react2.useState)(false);
  const isRecurring = task.schedule?.mode === "recurring" && !task.schedule.paused;
  const runAction = async (fn) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    "article",
    {
      className: `ap-card${task.lastError ? " ap-card-error" : ""}${task.column === "needs_you" ? " ap-card-needs" : ""}`,
      "data-task-id": task.id,
      onClick: () => clientStore.openTaskDrawer(task.id),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-card-top", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-card-title", children: task.title }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: `ap-status-chip ap-status-${task.column}`, children: formatTaskStatusLabel(task) })
        ] }),
        task.summary && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-card-summary", children: task.summary }),
        task.ask && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-card-ask", children: task.ask }),
        task.lastError && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-card-error-text", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(AlertIcon, { size: 12 }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: task.lastError })
        ] }),
        !compact && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-pills", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ap-pill", title: task.cwd, children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(FolderIcon, { size: 11 }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: shortPath(task.cwd) })
          ] }),
          task.schedule?.mode === "recurring" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ap-pill ap-pill-accent", title: task.schedule.nextRunAt ? `\u4E0B\u6B21\uFF1A${formatCompactTime(task.schedule.nextRunAt)}` : void 0, children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(RepeatIcon, { size: 11 }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: task.schedule.summary || "\u5468\u671F\u6267\u884C" })
          ] }),
          task.snoozedUntil && task.column === "later" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ap-pill", children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ClockIcon, { size: 11 }),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: formatCompactTime(task.snoozedUntil) })
          ] }),
          task.priority ? /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ap-pill", children: [
            "P",
            task.priority
          ] }) : null,
          task.model && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-pill", children: formatModelLabel(task.model) })
        ] }),
        task.options && task.options.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-pills", style: { paddingTop: 2 }, onClick: (e) => e.stopPropagation(), children: task.options.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-primary",
            disabled: busy,
            onClick: () => void runAction(() => clientStore.pickTaskOption(task.id, opt)),
            children: opt
          },
          opt
        )) }),
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-card-actions", onClick: (e) => e.stopPropagation(), children: [
          task.column === "triage" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-primary",
                disabled: busy,
                onClick: () => void runAction(() => clientStore.wakeTaskNow(task.id)),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PlayIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "\u5F00\u59CB\u6267\u884C" })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                disabled: busy,
                title: "\u8BF7\u603B\u7BA1\u534F\u52A9\u7EC6\u5316\u9700\u6C42\u4E0E\u9A8C\u6536\u6807\u51C6",
                onClick: () => void runAction(() => clientStore.triageAssistTask(task, "specify")),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SparklesIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "\u603B\u7BA1\u7EC6\u5316" })
                ]
              }
            )
          ] }),
          task.column === "later" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-primary",
              disabled: busy,
              onClick: () => void runAction(() => clientStore.wakeTaskNow(task.id)),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(PlayIcon, { size: 11 }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "\u7ACB\u5373\u63A8\u8FDB" })
              ]
            }
          ),
          task.column !== "triage" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              onClick: () => openSession(task.sessionId),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ExternalLinkIcon, { size: 11 }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "\u4F1A\u8BDD" })
              ]
            }
          ),
          task.column === "needs_you" && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(import_jsx_runtime2.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                disabled: busy,
                onClick: () => void runAction(() => clientStore.completeTaskWithUndo(task)),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CheckIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: isRecurring ? "\u672C\u6B21\u5DF2\u9605" : "\u5B8C\u6210" })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                disabled: busy,
                onClick: () => setSnoozeOpen((v) => !v),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ClockIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "\u63A8\u8FDF" })
                ]
              }
            )
          ] }),
          task.lastError && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-danger",
              disabled: busy,
              onClick: () => void runAction(() => clientStore.retryTask(task.id)),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(RefreshIcon, { size: 11 }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "\u91CD\u8BD5" })
              ]
            }
          ),
          task.column === "done" && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              disabled: busy,
              onClick: () => void runAction(async () => {
                await clientStore.updateTask(task.id, { status: "waiting_user", attention: true });
              }),
              children: "\u91CD\u5F00"
            }
          )
        ] }),
        snoozeOpen && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-snooze-box", onClick: (e) => e.stopPropagation(), children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-pills", children: [
            ["2h", "2 \u5C0F\u65F6\u540E"],
            ["tomorrow9", "\u660E\u65E9 09:00"],
            ["nextMon9", "\u4E0B\u5468\u4E00"]
          ].map(([preset, lbl]) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              disabled: busy,
              onClick: () => void runAction(async () => {
                await clientStore.snoozeTaskWithUndo(task, computeSnoozeIso(preset), lbl, snoozeAction);
                setSnoozeOpen(false);
              }),
              children: lbl
            },
            preset
          )) }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("label", { className: "ap-check-label", style: { fontSize: 11 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
              "input",
              {
                type: "checkbox",
                checked: snoozeAction === "wake_worker",
                onChange: (e) => setSnoozeAction(e.target.checked ? "wake_worker" : "notify")
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "\u5230\u70B9\u81EA\u52A8\u62C9\u8D77\u5B50\u4F1A\u8BDD\u6267\u884C" })
          ] })
        ] })
      ]
    }
  );
}
function NativePendingCard({
  item,
  openSession
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("article", { className: "ap-card ap-card-native", "data-native-session": item.sessionId, children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-card-top", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-card-title", children: item.title }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-status-chip ap-status-needs_you", children: "\u539F\u751F\u4F1A\u8BDD" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-card-summary", children: nativePendingLabel(item.kind) }),
    item.cwd && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-pills", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ap-pill", title: item.cwd, children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(FolderIcon, { size: 11 }),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: shortPath(item.cwd) })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-card-actions", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        type: "button",
        className: "ap-btn ap-btn-sm ap-btn-primary",
        onClick: () => openSession(item.sessionId),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ExternalLinkIcon, { size: 11 }),
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: "\u524D\u5F80\u6279\u51C6 / \u56DE\u590D" })
        ]
      }
    ) })
  ] });
}

// src/client/components/KanbanBoard.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function KanbanBoard({
  nativePending,
  openSession
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const selectedWorkspace = useAutopilotStore((s) => s.selectedWorkspace);
  const searchQuery = useAutopilotStore((s) => s.searchQuery);
  const nudging = useAutopilotStore((s) => s.nudging);
  const [captureText, setCaptureText] = (0, import_react3.useState)("");
  const [sending, setSending] = (0, import_react3.useState)(false);
  const [captureError, setCaptureError] = (0, import_react3.useState)(null);
  const [configOpen, setConfigOpen] = (0, import_react3.useState)(false);
  const [nudgeFeedback, setNudgeFeedback] = (0, import_react3.useState)(null);
  const allTasks = snapshot?.tasks ?? [];
  const settings = snapshot?.settings;
  const autoSelectWorkspace = settings?.autoSelectWorkspace !== false;
  const workspaceOptions = (0, import_react3.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    const add = (path, title) => {
      if (!path?.trim()) return;
      if (!map.has(path)) {
        map.set(path, {
          path,
          label: title && title !== path ? `${title} (${shortPath(path)})` : shortPath(path),
          count: 0
        });
      }
    };
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    if (settings?.defaultCwd) add(settings.defaultCwd);
    for (const t of allTasks) add(t.cwd);
    for (const t of allTasks) {
      if (t.column !== "done") {
        const entry = map.get(t.cwd);
        if (entry) entry.count += 1;
      }
    }
    return [...map.values()];
  }, [snapshot, catalog, settings, allTasks]);
  const filteredTasks = (0, import_react3.useMemo)(
    () => filterTasksForBoard(allTasks, selectedWorkspace, searchQuery),
    [allTasks, selectedWorkspace, searchQuery]
  );
  const filteredNative = (0, import_react3.useMemo)(() => {
    const ws = selectedWorkspace !== "all" ? selectedWorkspace : "";
    const q = searchQuery.trim().toLowerCase();
    return nativePending.filter((item) => {
      if (ws && item.cwd && item.cwd !== ws) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q) || (item.cwd?.toLowerCase().includes(q) ?? false);
    });
  }, [nativePending, selectedWorkspace, searchQuery]);
  const columns = (0, import_react3.useMemo)(
    () => [
      {
        key: "triage",
        title: "\u5206\u8BCA / \u5F85\u5B8C\u5584",
        dotClass: "ap-dot-triage",
        items: filteredTasks.filter((t) => t.column === "triage"),
        native: []
      },
      {
        key: "later",
        title: "\u5DF2\u6392\u671F / \u6302\u8D77",
        dotClass: "ap-dot-later",
        items: filteredTasks.filter((t) => t.column === "later"),
        native: []
      },
      {
        key: "running",
        title: "\u8FD0\u884C\u4E2D",
        dotClass: "ap-dot-running",
        items: filteredTasks.filter((t) => t.column === "running"),
        native: []
      },
      {
        key: "needs_you",
        title: "\u9700\u8981\u4F60\u5904\u7406 / \u53D7\u963B",
        dotClass: "ap-dot-needs",
        items: filteredTasks.filter((t) => t.column === "needs_you"),
        native: filteredNative
      },
      {
        key: "done",
        title: "\u5B8C\u6210",
        dotClass: "ap-dot-done",
        items: filteredTasks.filter((t) => t.column === "done"),
        native: []
      }
    ],
    [filteredTasks, filteredNative]
  );
  const handleSendToMaster = async () => {
    const text = captureText.trim();
    if (!text || sending) return;
    setSending(true);
    setCaptureError(null);
    try {
      await clientStore.sendMasterMessage(text);
      setCaptureText("");
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };
  const handleNudge = async () => {
    if (nudging) return;
    setNudgeFeedback(null);
    try {
      const res = await clientStore.nudgeNow();
      const woke = res.wokenSnoozedIds.length + res.wokenWorkerIds.length + res.nudgedTaskIds.length;
      setNudgeFeedback(
        woke > 0 ? `\u5DE1\u68C0\u5B8C\u6210\uFF1A\u5524\u9192 ${woke} \u9879` : res.skipped === "quiet-hours" ? "\u5F53\u524D\u5904\u4E8E\u514D\u6253\u6270\u65F6\u6BB5" : "\u5F53\u524D\u65E0\u5230\u671F\u4E8B\u9879"
      );
      window.setTimeout(() => setNudgeFeedback(null), 3500);
    } catch (err) {
      setNudgeFeedback(`\u5DE1\u68C0\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    }
  };
  const toggleDefaultSkill = (skillName) => {
    const cur = settings?.enabledSkills ?? [];
    const next = cur.includes(skillName) ? cur.filter((s) => s !== skillName) : [...cur, skillName];
    void clientStore.patchSettings({ enabledSkills: next });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-board-shell", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-hero-wrap", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-hero-composer", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
          "input",
          {
            className: "ap-hero-input",
            placeholder: "\u5BF9\u603B\u7BA1\u52A9\u7406\u8BF4\u4E00\u53E5\u8BDD\uFF1A\u4E22\u4E2A\u60F3\u6CD5\u3001\u62C6\u591A\u4EF6\u5F85\u529E\u3001\u6216\u53E3\u5934\u6307\u5B9A\u6A21\u578B/\u5DE5\u4F5C\u533A\uFF08Enter \u53D1\u9001\uFF09\u2026",
            value: captureText,
            onChange: (e) => setCaptureText(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void handleSendToMaster();
              }
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ap-hero-hint", title: "\u5DE5\u4F5C\u533A\u8DEF\u7531\u6A21\u5F0F", children: autoSelectWorkspace ? "\u81EA\u52A8\u9009\u533A" : shortPath(settings?.defaultCwd || "~") }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-primary",
            disabled: sending || !captureText.trim(),
            onClick: () => void handleSendToMaster(),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(SendIcon, { size: 13 }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: sending ? "\u53D1\u9001\u4E2D\u2026" : "\u53D1\u7ED9\u603B\u7BA1" })
            ]
          }
        )
      ] }),
      captureError && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ap-card-error-text", children: captureError }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-control-bar", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-control-group", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "ap-select-wrap", title: "\u6309\u5DE5\u4F5C\u533A\u5207\u6362\u770B\u677F\u89C6\u56FE (BoardSwitcher)", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(FolderIcon, { size: 13 }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
              "select",
              {
                className: "ap-select ap-select-subtle",
                value: selectedWorkspace,
                onChange: (e) => clientStore.setSelectedWorkspace(e.target.value),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("option", { value: "all", children: [
                    "\u5168\u90E8\u5DE5\u4F5C\u533A (",
                    allTasks.filter((t) => t.column !== "done").length,
                    ")"
                  ] }),
                  workspaceOptions.map((ws) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("option", { value: ws.path, children: [
                    ws.label,
                    " (",
                    ws.count,
                    ")"
                  ] }, ws.path))
                ]
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-search-wrap", children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(SearchIcon, { size: 13 }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "input",
              {
                className: "ap-search-input",
                placeholder: "\u7B5B\u9009\u6807\u9898\u3001\u6458\u8981\u6216\u8DEF\u5F84\u2026",
                value: searchQuery,
                onChange: (e) => clientStore.setSearchQuery(e.target.value)
              }
            ),
            searchQuery && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "button",
              {
                type: "button",
                className: "ap-icon-btn",
                "aria-label": "\u6E05\u7A7A\u641C\u7D22",
                onClick: () => clientStore.setSearchQuery(""),
                children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(XIcon, { size: 12 })
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-control-group", children: [
          nudgeFeedback && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ap-inline-hint", children: nudgeFeedback }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-ghost ap-btn-sm",
              disabled: nudging,
              title: "\u7ACB\u5373\u8FD0\u884C\u4E00\u6B21\u5B88\u95E8\u5458\u5FC3\u8DF3\u68C0\u67E5\uFF08\u5524\u9192\u5230\u671F\u63A8\u8FDF\u4E0E\u8DDF\u8FDB\uFF09",
              onClick: () => void handleNudge(),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(RefreshIcon, { size: 13 }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: nudging ? "\u5DE1\u68C0\u4E2D\u2026" : "\u7ACB\u5373\u5DE1\u68C0" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-btn ap-btn-ghost ap-btn-sm${configOpen ? " active" : ""}`,
              onClick: () => setConfigOpen((v) => !v),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(SlidersIcon, { size: 13 }),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u9ED8\u8BA4\u914D\u7F6E" })
              ]
            }
          )
        ] })
      ] }),
      configOpen && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-defaults-panel", children: [
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "ap-check-label", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "input",
            {
              type: "checkbox",
              checked: autoSelectWorkspace,
              onChange: (e) => void clientStore.patchSettings({ autoSelectWorkspace: e.target.checked })
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u7531\u603B\u7BA1\u81EA\u52A8\u9009\u62E9" })
        ] }),
        !autoSelectWorkspace && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "ap-inline-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u56FA\u5B9A\u9ED8\u8BA4\u5DE5\u4F5C\u533A" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
            "select",
            {
              className: "ap-select",
              value: settings?.defaultCwd || snapshot?.defaultCwd || "~",
              onChange: (e) => void clientStore.patchSettings({ defaultCwd: e.target.value }),
              children: workspaceOptions.map((w) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: w.path, children: w.label }, w.path))
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "ap-inline-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u603B\u7BA1\u6A21\u578B" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "select",
            {
              className: "ap-select",
              value: encodeModelKey(settings?.masterModel),
              onChange: (e) => {
                const spec = decodeModelKey(e.target.value) ?? null;
                void clientStore.patchSettings({ masterModel: spec });
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "", children: "\u8DDF\u968F DSH \u5168\u5C40" }),
                (catalog?.models?.groups ?? []).map((g) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("optgroup", { label: g.name || g.id, children: g.models.map((m) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("option", { value: `${g.id}/${m.id}`, children: [
                  g.id,
                  "/",
                  m.id
                ] }, `${g.id}/${m.id}`)) }, g.id))
              ]
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "ap-inline-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u5B50\u4EFB\u52A1\u9ED8\u8BA4\u6A21\u578B" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "select",
            {
              className: "ap-select",
              value: encodeModelKey(settings?.workerDefaultModel),
              onChange: (e) => {
                const spec = decodeModelKey(e.target.value) ?? null;
                void clientStore.patchSettings({ workerDefaultModel: spec });
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "", children: "\u8DDF\u968F DSH \u5168\u5C40" }),
                (catalog?.models?.groups ?? []).map((g) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("optgroup", { label: g.name || g.id, children: g.models.map((m) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("option", { value: `${g.id}/${m.id}`, children: [
                  g.id,
                  "/",
                  m.id
                ] }, `${g.id}/${m.id}`)) }, g.id))
              ]
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "ap-inline-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u5DE1\u68C0\u5206\u8BCA\u6A21\u578B" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "select",
            {
              className: "ap-select",
              value: encodeModelKey(settings?.triageModel),
              onChange: (e) => {
                const spec = decodeModelKey(e.target.value) ?? null;
                void clientStore.patchSettings({ triageModel: spec });
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "", children: "\u8DDF\u968F\u5B50\u4EFB\u52A1\u9ED8\u8BA4\u6A21\u578B" }),
                (catalog?.models?.groups ?? []).map((g) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("optgroup", { label: g.name || g.id, children: g.models.map((m) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("option", { value: `${g.id}/${m.id}`, children: [
                  g.id,
                  "/",
                  m.id
                ] }, `${g.id}/${m.id}`)) }, g.id))
              ]
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("label", { className: "ap-inline-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u8BB0\u5FC6\u751F\u6210\u6A21\u578B" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
            "select",
            {
              className: "ap-select",
              value: encodeModelKey(settings?.memoryModel),
              onChange: (e) => {
                const spec = decodeModelKey(e.target.value) ?? null;
                void clientStore.patchSettings({ memoryModel: spec });
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("option", { value: "", children: "\u8DDF\u968F\u5DE1\u68C0/\u5B50\u4EFB\u52A1\u6A21\u578B" }),
                (catalog?.models?.groups ?? []).map((g) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("optgroup", { label: g.name || g.id, children: g.models.map((m) => /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("option", { value: `${g.id}/${m.id}`, children: [
                  g.id,
                  "/",
                  m.id
                ] }, `${g.id}/${m.id}`)) }, g.id))
              ]
            }
          )
        ] }),
        catalog?.skills && catalog.skills.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-inline-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u5E38\u7528\u6280\u80FD" }),
          /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ap-pills", children: catalog.skills.slice(0, 6).map((sk) => {
            const on = (settings?.enabledSkills ?? []).includes(sk.name);
            return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
              "button",
              {
                type: "button",
                className: `ap-btn ap-btn-sm${on ? " ap-btn-primary" : ""}`,
                title: sk.description,
                onClick: () => toggleDefaultSkill(sk.name),
                children: sk.name
              },
              sk.name
            );
          }) })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ap-kanban", children: columns.map((col) => {
      const total = col.items.length + col.native.length;
      const collapsed = total === 0;
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
        "section",
        {
          className: `ap-col ${collapsed ? "collapsed" : "expanded"}`,
          "data-column": col.key,
          "data-collapsed": collapsed ? "true" : "false",
          title: collapsed ? `${col.title}\uFF08\u7A7A\u5217\u81EA\u52A8\u6298\u53E0\uFF09` : void 0,
          "aria-label": `${col.title} (${total})`,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("header", { className: "ap-col-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: `ap-dot ${col.dotClass}` }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ap-col-title", children: col.title }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ap-col-count", children: total })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-col-body", children: [
              col.items.map((t) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(TaskCard, { task: t, openSession }, t.id)),
              col.native.map((n) => /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(NativePendingCard, { item: n, openSession }, n.sessionId))
            ] })
          ]
        },
        col.key
      );
    }) })
  ] });
}

// src/client/components/MemoryHub.tsx
var import_react4 = require("react");
var import_jsx_runtime4 = require("react/jsx-runtime");
function formatShortTime(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function ProposalCardRow({
  card,
  longTermPaths,
  onApproved,
  onRejected
}) {
  const [content, setContent] = (0, import_react4.useState)(card.content);
  const [target, setTarget] = (0, import_react4.useState)(card.suggestedTarget);
  const [section, setSection] = (0, import_react4.useState)(card.suggestedSection ?? "");
  const [action, setAction] = (0, import_react4.useState)(card.action);
  const [showEvidence, setShowEvidence] = (0, import_react4.useState)(false);
  const [busy, setBusy] = (0, import_react4.useState)(false);
  (0, import_react4.useEffect)(() => {
    setContent(card.content);
    setTarget(card.suggestedTarget);
    setSection(card.suggestedSection ?? "");
    setAction(card.action);
  }, [card]);
  const handleApprove = async () => {
    if (busy || !content.trim() || !target.trim()) return;
    setBusy(true);
    try {
      const res = await clientStore.approveProposal(card.candidateId, {
        target: target.trim(),
        section: section.trim() || void 0,
        action,
        content: content.trim()
      });
      onApproved(
        `\u5DF2\u6279\u51C6 ${card.candidateId} \u2192 ${res.target}${res.commitHash ? ` (git ${res.commitHash})` : ""}`
      );
    } finally {
      setBusy(false);
    }
  };
  const handleReject = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await clientStore.rejectProposal(card.candidateId);
      onRejected(`\u5DF2\u4E22\u5F03\u5E76\u5F52\u6863\u63D0\u6848 ${card.candidateId}`);
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-mem-card", "data-proposal-id": card.candidateId, children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11, opacity: 0.78, flexWrap: "wrap" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: card.candidateId }),
        " \xB7 \u6765\u6E90\uFF1A",
        card.sourceSession
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: formatShortTime(card.createdAt) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
      "textarea",
      {
        className: "ap-textarea",
        rows: 2,
        value: content,
        onChange: (e) => setContent(e.target.value)
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "grid", gridTemplateColumns: "minmax(200px, 2fr) minmax(120px, 1fr) 120px", gap: 6 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        "input",
        {
          className: "ap-input",
          list: "ap-long-term-paths",
          placeholder: "\u76EE\u6807 .md \u8DEF\u5F84\uFF08\u5982 long_term/global/user_profile.md\uFF09",
          value: target,
          onChange: (e) => setTarget(e.target.value),
          style: { fontSize: 12 }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        "input",
        {
          className: "ap-input",
          placeholder: "\u53EF\u9009\u7AE0\u8282\uFF08\u5982 ## \u7F13\u5B58\u7B56\u7565\uFF09",
          value: section,
          onChange: (e) => setSection(e.target.value),
          style: { fontSize: 12 }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "select",
        {
          className: "ap-select",
          value: action,
          onChange: (e) => setAction(e.target.value),
          style: { fontSize: 12 },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "append", children: "\u8FFD\u52A0 (append)" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "replace_section", children: "\u66FF\u6362\u8282" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "new_file", children: "\u65B0\u5EFA\u6587\u4EF6" })
          ]
        }
      )
    ] }),
    card.evidence && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm",
          onClick: () => setShowEvidence((v) => !v),
          children: showEvidence ? "\u6536\u8D77\u539F\u6587\u4F9D\u636E" : "\u67E5\u770B\u539F\u6587\u4F9D\u636E"
        }
      ),
      showEvidence && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("pre", { className: "ap-preview-box", style: { marginTop: 6, maxHeight: 110 }, children: card.evidence })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm ap-btn-primary",
          disabled: busy || !content.trim() || !target.trim(),
          onClick: () => void handleApprove(),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(CheckIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u6279\u51C6\u5165\u5E93\u5E76 Commit" })
          ]
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm ap-btn-danger",
          style: { marginLeft: "auto" },
          disabled: busy,
          onClick: () => void handleReject(),
          children: "\u4E22\u5F03"
        }
      )
    ] })
  ] });
}
function MemoryHub() {
  const memoryLibrary = useAutopilotStore((s) => s.memoryLibrary);
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const settings = snapshot?.settings;
  const [selectedPath, setSelectedPath] = (0, import_react4.useState)("");
  const [fileReloadNonce, setFileReloadNonce] = (0, import_react4.useState)(0);
  const [fileFilter, setFileFilter] = (0, import_react4.useState)("");
  const [editorContent, setEditorContent] = (0, import_react4.useState)("");
  const [originalContent, setOriginalContent] = (0, import_react4.useState)("");
  const [selectedAbsPath, setSelectedAbsPath] = (0, import_react4.useState)("");
  const [loadingFile, setLoadingFile] = (0, import_react4.useState)(false);
  const [savingFile, setSavingFile] = (0, import_react4.useState)(false);
  const [showGitHistory, setShowGitHistory] = (0, import_react4.useState)(false);
  const [newFileOpen, setNewFileOpen] = (0, import_react4.useState)(false);
  const [newFilePath, setNewFilePath] = (0, import_react4.useState)("long_term/global/notes.md");
  const [searchQuery, setSearchQuery] = (0, import_react4.useState)("");
  const [searchHits, setSearchHits] = (0, import_react4.useState)(null);
  const [searching, setSearching] = (0, import_react4.useState)(false);
  const [newCandText, setNewCandText] = (0, import_react4.useState)("");
  const [actionBusy, setActionBusy] = (0, import_react4.useState)(false);
  const [showAuditDiff, setShowAuditDiff] = (0, import_react4.useState)(false);
  const [statusMsg, setStatusMsg] = (0, import_react4.useState)(null);
  (0, import_react4.useEffect)(() => {
    void clientStore.refreshMemoryLibrary();
    void clientStore.ensureCatalog();
  }, []);
  const files = memoryLibrary.files;
  const proposals = memoryLibrary.proposals;
  const gitHistory = memoryLibrary.gitHistory;
  const audit = memoryLibrary.audit;
  const workspaceProfiles = memoryLibrary.workspaceProfiles ?? [];
  const longTermFiles = (0, import_react4.useMemo)(() => files.filter((f) => f.track === "long_term"), [files]);
  const runtimeFiles = (0, import_react4.useMemo)(() => files.filter((f) => f.track === "runtime"), [files]);
  const longTermPaths = (0, import_react4.useMemo)(() => longTermFiles.map((f) => f.relPath), [longTermFiles]);
  const filteredFiles = (0, import_react4.useMemo)(() => {
    const q = fileFilter.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) => f.relPath.toLowerCase().includes(q) || f.title.toLowerCase().includes(q) || f.summary.toLowerCase().includes(q)
    );
  }, [files, fileFilter]);
  const filteredLongTerm = (0, import_react4.useMemo)(() => filteredFiles.filter((f) => f.track === "long_term"), [filteredFiles]);
  const filteredRuntime = (0, import_react4.useMemo)(() => filteredFiles.filter((f) => f.track === "runtime"), [filteredFiles]);
  (0, import_react4.useEffect)(() => {
    if (!selectedPath && files.length > 0) {
      const preferred = files.find((f) => f.relPath === "long_term/global/user_profile.md") ?? files[0];
      setSelectedPath(preferred.relPath);
    }
  }, [selectedPath, files]);
  (0, import_react4.useEffect)(() => {
    if (!selectedPath) return;
    let cancelled = false;
    setLoadingFile(true);
    readMemoryFile(selectedPath).then((res) => {
      if (cancelled) return;
      setEditorContent(res.content);
      setOriginalContent(res.content);
      setSelectedAbsPath(res.absPath);
    }).catch((err) => {
      if (cancelled) return;
      setStatusMsg(`\u8BFB\u53D6\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    }).finally(() => {
      if (!cancelled) setLoadingFile(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedPath, fileReloadNonce]);
  const isDirty = editorContent !== originalContent;
  const activeEntry = files.find((f) => f.relPath === selectedPath);
  const handleSaveFile = async () => {
    if (!selectedPath || savingFile) return;
    setSavingFile(true);
    setStatusMsg(null);
    try {
      const res = await clientStore.saveMemoryMarkdown(selectedPath, editorContent);
      setOriginalContent(editorContent);
      setStatusMsg(
        `\u5DF2\u4FDD\u5B58 ${res.relPath}${res.commitHash ? `\uFF08long_term \u81EA\u52A8 Git Commit: ${res.commitHash}\uFF09` : ""}\uFF0Cfilememo \u7F13\u5B58\u5DF2\u5373\u65F6\u5237\u65B0`
      );
    } catch (err) {
      setStatusMsg(`\u4FDD\u5B58\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSavingFile(false);
    }
  };
  const handleCreateFile = async (e) => {
    e.preventDefault();
    const rel = newFilePath.trim();
    if (!rel || savingFile) return;
    setSavingFile(true);
    try {
      const heading = rel.split("/").pop()?.replace(/\.md$/, "") || "\u65B0\u8BB0\u5FC6\u7B14\u8BB0";
      await clientStore.saveMemoryMarkdown(rel, `# ${heading}

- 
`, `memory(new): create ${rel}`);
      setSelectedPath(rel);
      setNewFileOpen(false);
      setStatusMsg(`\u5DF2\u65B0\u5EFA ${rel}`);
    } catch (err) {
      setStatusMsg(`\u65B0\u5EFA\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSavingFile(false);
    }
  };
  const handleSearch = async (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      setSearchHits(null);
      return;
    }
    setSearching(true);
    try {
      const { hits } = await searchMemories(q);
      setSearchHits(hits);
    } catch (err) {
      setStatusMsg(`\u641C\u7D22\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSearching(false);
    }
  };
  const handleReadNow = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await clientStore.distillMemoryNow();
      if (res.mode === "ephemeral-session") {
        const modelLabel = res.model ? `${res.model.provider}/${res.model.model}` : "\u9ED8\u8BA4\u6A21\u578B";
        const batchCount = res.sessionIds?.length ?? 1;
        const batchLabel = batchCount > 1 ? `\u5206 ${batchCount} \u6279\uFF0C` : "";
        setStatusMsg(
          `\u5DF2\u542F\u52A8\u65C1\u8DEF\u8BB0\u5FC6\u63D0\u70BC\uFF08${batchLabel}\u626B\u63CF ${res.sessionsChecked} \u4E2A\u4F1A\u8BDD\uFF0C\u6A21\u578B\uFF1A${modelLabel}\uFF09\uFF0C\u63D0\u70BC\u7ED3\u679C\u5C06\u81EA\u52A8\u843D\u5165\u4E0B\u65B9\u5F85\u5BA1\u63D0\u6848\u533A`
        );
      } else if (res.mode === "nothing-to-distill") {
        setStatusMsg("\u5F53\u524D\u6682\u65E0\u6D3B\u8DC3\u4F1A\u8BDD\u5BF9\u8BDD\u53EF\u4F9B\u63D0\u70BC");
      } else {
        setStatusMsg(`\u7ACB\u5373\u63D0\u70BC\u5B8C\u6210\uFF1A\u626B\u63CF ${res.sessionsChecked} \u4E2A\u6D3B\u8DC3\u4F1A\u8BDD\uFF0C\u65B0\u589E ${res.candidatesAdded} \u6761\u63D0\u6848`);
      }
    } catch (err) {
      setStatusMsg(`\u63D0\u70BC\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };
  const handleTidyNow = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await clientStore.tidyMemoryLibrary();
      setStatusMsg(`\u6574\u7406\u5B8C\u6210\uFF1A\u6E05\u7406\u91CD\u590D\u63D0\u6848 ${res.deduplicatedCandidates} \u6761\uFF0C\u5237\u65B0 ${res.scannedFiles} \u4EFD .md \u7D22\u5F15`);
    } catch (err) {
      setStatusMsg(`\u6574\u7406\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };
  const handleQuickPropose = async (e) => {
    e.preventDefault();
    const text = newCandText.trim();
    if (!text || actionBusy) return;
    setActionBusy(true);
    try {
      await clientStore.proposeMemoryCandidate({
        content: text,
        source: "\u8BB0\u5FC6\u4E2D\u5FC3\u624B\u52A8\u8BB0\u5F55",
        suggestedLayer: "all-projects"
      });
      await clientStore.refreshMemoryLibrary();
      setNewCandText("");
      setStatusMsg("\u5DF2\u653E\u5165\u5F85\u5BA1\u63D0\u6848\u533A (inbox/pending/)");
    } finally {
      setActionBusy(false);
    }
  };
  const copyAbsPath = () => {
    if (!selectedAbsPath) return;
    void navigator.clipboard?.writeText(selectedAbsPath).then(() => {
      setStatusMsg(`\u5DF2\u590D\u5236\u672C\u673A\u8DEF\u5F84\uFF1A${selectedAbsPath}`);
    });
  };
  const handleRevertAudit = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const audit2 = await clientStore.revertLongTermDirty();
      const latestFiles = clientStore.getSnapshot().memoryLibrary.files;
      if (selectedPath && !latestFiles.some((f) => f.relPath === selectedPath)) {
        setSelectedPath("");
        setEditorContent("");
        setOriginalContent("");
        setSelectedAbsPath("");
      } else if (selectedPath) {
        setFileReloadNonce((n) => n + 1);
      }
      setShowAuditDiff(!audit2.clean);
      setStatusMsg(audit2.clean ? "\u5DF2\u56DE\u6EDA long_term/ \u5168\u90E8\u672A\u5BA1\u6279\u6539\u52A8" : `\u56DE\u6EDA\u540E\u4ECD\u6709 ${audit2.dirtyFiles.length} \u5904\u6539\u52A8`);
    } catch (err) {
      setStatusMsg(`\u56DE\u6EDA\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };
  const handleCommitAudit = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await clientStore.commitLongTermDirty();
      setShowAuditDiff(false);
      setStatusMsg(
        res.commitHash ? `\u5DF2\u786E\u8BA4\u5916\u90E8\u6539\u52A8\u5E76\u63D0\u4EA4 Git Commit: ${res.commitHash}` : "\u5F53\u524D long_term/ \u5DF2\u65E0\u5F85\u63D0\u4EA4\u6539\u52A8"
      );
    } catch (err) {
      setStatusMsg(`\u63D0\u4EA4\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };
  const handleRequestProfile = async (cwd, title) => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await clientStore.requestWorkspaceProfile(cwd, title);
      setStatusMsg(`\u5DF2\u6D3E\u53D1\u753B\u50CF\u751F\u6210\u4EFB\u52A1\u300C${res.task.title}\u300D\uFF0C\u5B8C\u6210\u540E\u63D0\u6848\u5C06\u8FDB\u5165\u5F85\u5BA1\u533A (${res.profileRelPath})`);
    } catch (err) {
      setStatusMsg(`\u6D3E\u53D1\u753B\u50CF\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setActionBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-scroll-panel", "data-autopilot-memory-hub": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("datalist", { id: "ap-long-term-paths", children: longTermPaths.map((p) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: p }, p)) }),
    audit && !audit.clean && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
      "div",
      {
        className: "ap-banner",
        "data-long-term-audit-alert": "",
        style: {
          borderColor: "var(--dsw-alias-state-error-primary, #cf222e)",
          display: "flex",
          flexDirection: "column",
          gap: 8
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "\u5B89\u5168\u5BA1\u8BA1\u544A\u8B66\uFF1A" }),
              "\u68C0\u6D4B\u5230 ",
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "long_term/" }),
              " \u5B58\u5728",
              " ",
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: audit.dirtyFiles.length }),
              " \u5904\u672A\u7ECF\u5BA1\u6279\u6D41\u7684\u76F4\u63A5\u6539\u52A8\uFF08",
              audit.dirtyFiles.map((f) => `${f.status}:${f.relPath}`).join("\u3001"),
              "\uFF09"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" }, children: [
              audit.diffPreview && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-ghost",
                  onClick: () => setShowAuditDiff((v) => !v),
                  children: showAuditDiff ? "\u6536\u8D77 Diff" : "\u67E5\u770B Diff"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-danger",
                  disabled: actionBusy,
                  onClick: () => void handleRevertAudit(),
                  children: "\u4E00\u952E\u56DE\u6EDA"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-primary",
                  disabled: actionBusy,
                  onClick: () => void handleCommitAudit(),
                  children: "\u786E\u8BA4\u5E76 Commit"
                }
              )
            ] })
          ] }),
          showAuditDiff && audit.diffPreview && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("pre", { className: "ap-preview-box", style: { maxHeight: 160, margin: 0 }, children: audit.diffPreview })
        ]
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-banner", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "\u53CC\u8F68\u6587\u4EF6\u8BB0\u5FC6\uFF08\u5BF9\u9F50 Magpie\uFF09\xB7 \u6743\u9650\u5206\u754C\uFF1A" }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "runtime/" }),
      " \u4E3A",
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "\u7CFB\u7EDF A \u8FD0\u884C\u6001\u5DE5\u4F5C\u8BB0\u5FC6" }),
      "\uFF08Agent \u81EA\u884C\u5B9E\u65F6\u8BFB\u5199\uFF0C",
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "\u65E0\u9700\u5BA1\u6279" }),
      "\uFF09\uFF1B",
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "long_term/" }),
      " \u4E3A",
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { children: "\u7CFB\u7EDF B \u957F\u671F\u6C89\u6DC0\u8BB0\u5FC6" }),
      "\uFF08\u4EC5\u4F60\u7F16\u8F91\u6216\u5BA1\u6279\u63D0\u6848\u5165\u5E93\uFF0C\u81EA\u52A8 Git \u5BA1\u8BA1\uFF09\uFF1B\u65C1\u8DEF\u63D0\u70BC\u53EA\u5199 ",
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: "inbox/pending/" }),
      "\u3002"
    ] }),
    workspaceProfiles.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "ap-section", "data-workspace-profiles": "", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { style: { fontSize: 12 }, children: "\u5DE5\u4F5C\u533A\u9879\u76EE\u753B\u50CF (profile.md \xB7 \u2264300 tokens)" }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { fontSize: 11, opacity: 0.72 }, children: "\u7ECF\u5BA1\u6279\u540E\u5E38\u9A7B\u603B\u7BA1\u4E0A\u4E0B\u6587\uFF0C\u5E2E\u52A9\u603B\u7BA1\u81EA\u52A8\u9009\u533A\u4E0E\u7CBE\u51C6\u6D3E\u5355" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" }, children: workspaceProfiles.map((wp) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
        "div",
        {
          className: "ap-chip",
          style: { display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 8px" },
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { title: wp.path, children: wp.title || wp.path }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { opacity: 0.7 }, children: wp.hasProfile ? "\u5DF2\u5165\u5E93" : "\u7F3A\u5931" }),
            wp.hasProfile ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                style: { padding: "1px 6px", fontSize: 11 },
                onClick: () => setSelectedPath(wp.profileRelPath),
                children: "\u67E5\u770B"
              }
            ) : null,
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                style: { padding: "1px 6px", fontSize: 11 },
                disabled: actionBusy,
                onClick: () => void handleRequestProfile(wp.path, wp.title),
                children: wp.hasProfile ? "\u5237\u65B0\u63D0\u6848" : "\u751F\u6210\u753B\u50CF\u63D0\u6848"
              }
            )
          ]
        },
        wp.path
      )) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "ap-section", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-toolbar-row", style: { justifyContent: "space-between" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill", children: [
            "\u957F\u671F\u8BB0\u5FC6 ",
            longTermFiles.length,
            " \u4EFD"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill", children: [
            "\u8FD0\u884C\u6001 ",
            runtimeFiles.length,
            " \u4EFD"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill ap-pill-accent", children: [
            "\u5F85\u5BA1\u63D0\u6848 ",
            proposals.length,
            " \u6761"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("label", { className: "ap-inline-field", style: { gap: 4 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { fontSize: 11 }, children: "\u8BB0\u5FC6\u6A21\u578B" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "select",
              {
                className: "ap-select",
                style: { fontSize: 11, height: 26, padding: "2px 6px" },
                "data-memory-model-select": "",
                value: encodeModelKey(settings?.memoryModel),
                onChange: (e) => {
                  const spec = decodeModelKey(e.target.value) ?? null;
                  void clientStore.patchSettings({ memoryModel: spec });
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("option", { value: "", children: "\u8DDF\u968F\u5DE1\u68C0/\u5B50\u4EFB\u52A1\u6A21\u578B" }),
                  (catalog?.models?.groups ?? []).map((g) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("optgroup", { label: g.name || g.id, children: g.models.map((m) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("option", { value: `${g.id}/${m.id}`, children: [
                    g.id,
                    "/",
                    m.id
                  ] }, `${g.id}/${m.id}`)) }, g.id))
                ]
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", disabled: actionBusy, onClick: () => void handleReadNow(), children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SparklesIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u7ACB\u5373\u63D0\u70BC" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", disabled: actionBusy, onClick: () => void handleTidyNow(), children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(LayersIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u6574\u7406\u53BB\u91CD" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              disabled: memoryLibrary.loading,
              onClick: () => void clientStore.refreshMemoryLibrary(),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RefreshIcon, { size: 12 }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u5237\u65B0\u7D22\u5F15" })
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("form", { onSubmit: (e) => void handleSearch(e), style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-search-wrap", style: { flex: 1, width: "auto", height: 32 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SearchIcon, { size: 13 }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "input",
            {
              className: "ap-search-input",
              placeholder: "\u641C\u7D22\u8BB0\u5FC6\u5185\u5BB9\u3001\u89C4\u5219\u6216 .md \u6587\u4EF6\u8DEF\u5F84\u2026",
              value: searchQuery,
              onChange: (e) => setSearchQuery(e.target.value)
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "submit", className: "ap-btn ap-btn-primary", disabled: searching, children: searching ? "\u641C\u7D22\u4E2D\u2026" : "\u641C\u7D22" }),
        searchHits && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-ghost",
            onClick: () => {
              setSearchQuery("");
              setSearchHits(null);
            },
            children: "\u6E05\u7A7A"
          }
        )
      ] }),
      statusMsg && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 12, color: "var(--dsw-alias-brand-primary, #1f6feb)" }, children: statusMsg }),
      searchHits && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { fontSize: 12, fontWeight: 600 }, children: [
          "\u641C\u7D22\u547D\u4E2D (",
          searchHits.length,
          ")"
        ] }),
        searchHits.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 12, opacity: 0.7 }, children: "\u672A\u627E\u5230\u5339\u914D\u8BB0\u5FC6\u3002" }) : searchHits.map((hit) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-mem-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { flex: 1, minWidth: 0 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 12, fontWeight: 600 }, children: hit.title }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 11, opacity: 0.8, whiteSpace: "pre-wrap" }, children: hit.snippet })
          ] }),
          hit.path.endsWith(".md") && (hit.path.startsWith("long_term/") || hit.path.startsWith("runtime/")) && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              onClick: () => setSelectedPath(hit.path),
              children: "\u6253\u5F00\u7F16\u8F91"
            }
          )
        ] }, `${hit.path}-${hit.slug}`))
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "ap-section", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-section-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("strong", { style: { fontSize: 13 }, children: [
          "Markdown \u8BB0\u5FC6\u7D22\u5F15\u4E0E\u5728\u7EBF\u7F16\u8F91\uFF08",
          files.length,
          " \u4EFD .md\uFF09"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", gap: 6 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", onClick: () => setNewFileOpen((v) => !v), children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PlusIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u65B0\u5EFA .md" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", onClick: () => setShowGitHistory((v) => !v), children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ClockIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { children: [
              "Git \u8BB0\u5F55 (",
              gitHistory.length,
              ")"
            ] })
          ] })
        ] })
      ] }),
      newFileOpen && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("form", { onSubmit: (e) => void handleCreateFile(e), style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "input",
          {
            className: "ap-input",
            style: { flex: 1, fontSize: 12 },
            placeholder: "\u4F8B\u5982\uFF1Along_term/global/coding-style.md \u6216 long_term/workspaces/myproj/knowledge/arch.md",
            value: newFilePath,
            onChange: (e) => setNewFilePath(e.target.value)
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "submit", className: "ap-btn ap-btn-sm ap-btn-primary", disabled: savingFile, children: "\u521B\u5EFA" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-mem-split", children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "input",
            {
              className: "ap-input",
              style: { fontSize: 12 },
              placeholder: "\u7B5B\u9009 .md \u7D22\u5F15\u2026",
              value: fileFilter,
              onChange: (e) => setFileFilter(e.target.value)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-md-tree", "data-md-index": "", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-md-group-label", children: "\u7CFB\u7EDF B \xB7 \u957F\u671F\u6C89\u6DC0\u8BB0\u5FC6 (long_term/)" }),
            filteredLongTerm.map((f) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "button",
              {
                type: "button",
                className: `ap-md-item${selectedPath === f.relPath ? " active" : ""}`,
                onClick: () => setSelectedPath(f.relPath),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", gap: 6, fontSize: 12, fontWeight: 600 }, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: f.title }),
                    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { style: { opacity: 0.65, fontWeight: 400, fontSize: 11 }, children: [
                      f.lineCount,
                      " \u884C"
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-md-path", children: f.relPath }),
                  f.summary && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 11, opacity: 0.78, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: f.summary })
                ]
              },
              f.relPath
            )),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-md-group-label", style: { marginTop: 6 }, children: "\u7CFB\u7EDF A \xB7 \u8FD0\u884C\u6001\u5DE5\u4F5C\u8BB0\u5FC6 (runtime/)" }),
            filteredRuntime.map((f) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "button",
              {
                type: "button",
                className: `ap-md-item${selectedPath === f.relPath ? " active" : ""}`,
                onClick: () => setSelectedPath(f.relPath),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", gap: 6, fontSize: 12, fontWeight: 600 }, children: [
                    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: f.title }),
                    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { style: { opacity: 0.65, fontWeight: 400, fontSize: 11 }, children: [
                      f.lineCount,
                      " \u884C"
                    ] })
                  ] }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-md-path", children: f.relPath }),
                  f.summary && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 11, opacity: 0.78, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: f.summary })
                ]
              },
              f.relPath
            ))
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 8 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 2 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { style: { fontSize: 13 }, children: selectedPath || "\u8BF7\u4ECE\u5DE6\u4FA7\u9009\u62E9\u4E00\u4EFD .md \u8BB0\u5FC6\u6587\u4EF6" }),
              activeEntry && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { style: { fontSize: 11, opacity: 0.72 }, children: [
                activeEntry.track === "long_term" ? "\u957F\u671F\u8BB0\u5FC6 \xB7 \u4FDD\u5B58\u81EA\u52A8 Git Commit" : "\u8FD0\u884C\u6001\u9762\u677F \xB7 \u4E0D\u5165 Git",
                " \xB7 \u66F4\u65B0\u4E8E",
                " ",
                formatShortTime(activeEntry.updatedAt)
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", gap: 6 }, children: [
              selectedAbsPath && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", onClick: copyAbsPath, children: "\u590D\u5236\u8DEF\u5F84" }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-ghost",
                  disabled: !isDirty || savingFile,
                  onClick: () => setEditorContent(originalContent),
                  children: "\u8FD8\u539F"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-primary",
                  disabled: !selectedPath || !isDirty || savingFile,
                  onClick: () => void handleSaveFile(),
                  children: savingFile ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u66F4\u6539"
                }
              )
            ] })
          ] }),
          loadingFile ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-placeholder-box", children: "\u6B63\u5728\u52A0\u8F7D\u6587\u4EF6\u5185\u5BB9\u2026" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "textarea",
            {
              className: "ap-textarea ap-md-editor",
              value: editorContent,
              onChange: (e) => setEditorContent(e.target.value),
              placeholder: "\u5728\u6B64\u76F4\u63A5\u67E5\u770B\u6216\u7F16\u8F91 Markdown \u8BB0\u5FC6\u5185\u5BB9\u2026"
            }
          ),
          showGitHistory && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-mem-card", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("strong", { style: { fontSize: 12 }, children: "long_term/ \u6700\u8FD1 Git \u7248\u672C\u8BB0\u5F55" }),
            gitHistory.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { fontSize: 11, opacity: 0.7 }, children: "\u6682\u65E0\u63D0\u4EA4\u8BB0\u5F55\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-git-list", children: gitHistory.map((c) => /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "flex", gap: 8 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("code", { children: c.hash }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { opacity: 0.75 }, children: formatShortTime(c.date) }),
              /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { style: { flex: 1 }, children: c.message })
            ] }, c.hash)) })
          ] })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("section", { className: "ap-section", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-section-head", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("strong", { style: { fontSize: 13 }, children: [
        "\u65C1\u8DEF\u63D0\u6848\u5BA1\u6838\u533A\uFF08inbox/pending/ \xB7 ",
        proposals.length,
        " \u6761\u5F85\u5BA1\uFF09"
      ] }) }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("form", { onSubmit: (e) => void handleQuickPropose(e), style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
          "input",
          {
            className: "ap-input",
            style: { flex: 1 },
            placeholder: "\u5FEB\u901F\u8BB0\u4E00\u6761\u5F85\u5BA1\u8BB0\u5FC6\u63D0\u6848\uFF0C\u7A0D\u540E\u51B3\u5B9A\u5199\u5165\u54EA\u4EFD long_term/*.md\u2026",
            value: newCandText,
            onChange: (e) => setNewCandText(e.target.value)
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("button", { type: "submit", className: "ap-btn", disabled: actionBusy || !newCandText.trim(), children: "+ \u653E\u5165\u63D0\u6848\u533A" })
      ] }),
      proposals.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { style: { opacity: 0.7, fontSize: 12 }, children: "\u5F53\u524D\u6CA1\u6709\u5F85\u5BA1\u6838\u7684\u8BB0\u5FC6\u63D0\u6848\u5361\u7247\u3002" }) : proposals.map((card) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        ProposalCardRow,
        {
          card,
          longTermPaths,
          onApproved: (msg) => {
            setStatusMsg(msg);
            if (!isDirty && selectedPath) setFileReloadNonce((n) => n + 1);
          },
          onRejected: (msg) => setStatusMsg(msg)
        },
        card.candidateId
      ))
    ] })
  ] });
}

// src/client/components/TaskDrawer.tsx
var import_react5 = require("react");
var import_jsx_runtime5 = require("react/jsx-runtime");
function TaskDrawer({
  taskId,
  openSession
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const schedules = useAutopilotStore((s) => s.schedules);
  const task = snapshot?.tasks.find((t) => t.id === taskId);
  const [title, setTitle] = (0, import_react5.useState)("");
  const [description, setDescription] = (0, import_react5.useState)("");
  const [cwd, setCwd] = (0, import_react5.useState)("");
  const [priority, setPriority] = (0, import_react5.useState)(0);
  const [modelKey, setModelKey] = (0, import_react5.useState)("");
  const [skillsText, setSkillsText] = (0, import_react5.useState)("");
  const [deadline, setDeadline] = (0, import_react5.useState)("");
  const [replyText, setReplyText] = (0, import_react5.useState)("");
  const [turns, setTurns] = (0, import_react5.useState)([]);
  const [loadingTail, setLoadingTail] = (0, import_react5.useState)(false);
  const [busy, setBusy] = (0, import_react5.useState)(false);
  const [notice, setNotice] = (0, import_react5.useState)(null);
  (0, import_react5.useEffect)(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? "");
    setCwd(task.cwd);
    setPriority(task.priority ?? 0);
    setModelKey(encodeModelKey(task.model));
    setSkillsText((task.skills ?? []).join(", "));
    setDeadline(task.deadline ?? "");
    setNotice(null);
  }, [task?.id, task?.updatedAt]);
  (0, import_react5.useEffect)(() => {
    if (!task || task.column === "triage") {
      setTurns([]);
      return;
    }
    let cancelled = false;
    setLoadingTail(true);
    fetchTaskTail(task.id, 6).then((res) => {
      if (!cancelled) setTurns(res.turns ?? []);
    }).catch(() => {
      if (!cancelled) setTurns([]);
    }).finally(() => {
      if (!cancelled) setLoadingTail(false);
    });
    return () => {
      cancelled = true;
    };
  }, [task?.id, task?.updatedAt, task?.column]);
  const workspaceOptions = (0, import_react5.useMemo)(() => {
    const set = /* @__PURE__ */ new Set();
    if (task?.cwd) set.add(task.cwd);
    for (const w of snapshot?.workspaces ?? []) if (w.path) set.add(w.path);
    for (const w of catalog?.workspaces ?? []) if (w.path) set.add(w.path);
    return [...set];
  }, [task?.cwd, snapshot?.workspaces, catalog?.workspaces]);
  if (!task) return null;
  const boundNativeSchedule = task.schedule?.scheduleId ? schedules.items.find((s) => s.id === task.schedule?.scheduleId) : void 0;
  const isRecurring = task.schedule?.mode === "recurring" && !task.schedule.paused;
  const run = async (fn, feedback) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await fn();
      if (feedback) setNotice(feedback);
    } catch (err) {
      setNotice(`\u64CD\u4F5C\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };
  const handleSaveMeta = async () => {
    const model = modelKey ? decodeModelKey(modelKey) : void 0;
    const skills = skillsText.split(",").map((s) => s.trim()).filter(Boolean);
    await run(async () => {
      await clientStore.updateTask(task.id, {
        title: title.trim() || task.title,
        description: description.trim() || void 0,
        cwd: cwd.trim() || task.cwd,
        priority,
        ...model ? { model } : {},
        skills,
        deadline: deadline.trim() || void 0
      });
    }, "\u5C5E\u6027\u5DF2\u4FDD\u5B58\uFF080 Token\uFF09");
  };
  const handleSendReply = async (e) => {
    e.preventDefault();
    const text = replyText.trim();
    if (!text) return;
    await run(async () => {
      await clientStore.replyToTask(task.id, text);
      setReplyText("");
    }, "\u5DF2\u53D1\u9001\u81F3\u5B50\u4F1A\u8BDD");
  };
  const handleDelete = async () => {
    if (!window.confirm(`\u786E\u5B9A\u5220\u9664\u4EFB\u52A1\u300C${task.title}\u300D\u5417\uFF1F`)) return;
    await run(async () => {
      if (boundNativeSchedule) {
        await clientStore.deleteSchedule(boundNativeSchedule.id, boundNativeSchedule.updatedAt).catch(() => {
        });
      }
      await clientStore.deleteTask(task.id);
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
    "div",
    {
      className: "ap-drawer-backdrop",
      "data-autopilot-task-drawer": "",
      onClick: (e) => {
        if (e.target === e.currentTarget) clientStore.openTaskDrawer(null);
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("aside", { className: "ap-drawer", "aria-label": "\u4EFB\u52A1\u8BE6\u60C5\u62BD\u5C49", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("header", { className: "ap-drawer-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { style: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              "input",
              {
                className: "ap-drawer-title-input",
                value: title,
                onChange: (e) => setTitle(e.target.value),
                "aria-label": "\u4EFB\u52A1\u6807\u9898"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-pills", children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: `ap-status-chip ap-status-${task.column}`, children: formatTaskStatusLabel(task) }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ap-pill", children: task.id }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ap-pill", title: task.cwd, children: shortPath(task.cwd) })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { style: { display: "flex", gap: 4, flexShrink: 0 }, children: [
            task.column !== "triage" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                onClick: () => {
                  clientStore.openTaskDrawer(null);
                  openSession(task.sessionId);
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(ExternalLinkIcon, { size: 12 }),
                  /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u4F1A\u8BDD" })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              "button",
              {
                type: "button",
                className: "ap-icon-btn",
                "aria-label": "\u5173\u95ED\u62BD\u5C49",
                onClick: () => clientStore.openTaskDrawer(null),
                children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(XIcon, { size: 15 })
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-body", children: [
          notice && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-inline-notice", children: notice }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-drawer-sec-title", children: "\u72B6\u6001\u6D41\u8F6C" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-pills", children: [
              (task.column === "triage" || task.column === "later") && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-primary",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.wakeTaskNow(task.id), "\u5DF2\u542F\u52A8\u5B50\u4F1A\u8BDD"),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(PlayIcon, { size: 11 }),
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u7ACB\u5373\u542F\u52A8" })
                  ]
                }
              ),
              task.column !== "triage" && task.column !== "done" && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(async () => {
                    await clientStore.updateTask(task.id, { status: "triage", attention: false });
                  }, "\u5DF2\u9000\u56DE\u5206\u8BCA\u5217"),
                  children: "\u9000\u56DE\u5206\u8BCA"
                }
              ),
              task.column !== "done" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.completeTaskWithUndo(task)),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(CheckIcon, { size: 11 }),
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: isRecurring ? "\u672C\u6B21\u5DF2\u9605\uFF08\u56DE\u6392\u671F\uFF09" : "\u6807\u8BB0\u5B8C\u6210" })
                  ]
                }
              ),
              isRecurring && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.completeTaskWithUndo(task, true), "\u5DF2\u5F7B\u5E95\u5F52\u6863"),
                  children: "\u5F7B\u5E95\u5F52\u6863"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-danger",
                  style: { marginLeft: "auto" },
                  disabled: busy,
                  onClick: () => void handleDelete(),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(TrashIcon, { size: 11 }),
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u5220\u9664" })
                  ]
                }
              )
            ] }),
            task.column === "triage" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-triage-bar", children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { style: { fontSize: 12 }, children: "\u5206\u8BCA\u534F\u4F5C\uFF1A" }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.triageAssistTask(task, "specify"), "\u5DF2\u8BF7\u603B\u7BA1\u7EC6\u5316\u6B64\u5361\u7247"),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(SparklesIcon, { size: 12 }),
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u8BF7\u603B\u7BA1\u7EC6\u5316 (Specify)" })
                  ]
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.triageAssistTask(task, "decompose"), "\u5DF2\u8BF7\u603B\u7BA1\u62C6\u89E3\u4E3A\u5B50\u4EFB\u52A1"),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(SparklesIcon, { size: 12 }),
                    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u8BF7\u603B\u7BA1\u62C6\u89E3 (Decompose)" })
                  ]
                }
              )
            ] })
          ] }),
          (task.schedule || task.snoozedUntil) && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-sec-title", children: [
              task.schedule?.mode === "recurring" ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(RepeatIcon, { size: 12 }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(ClockIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u65F6\u95F4\u7ED1\u5B9A\u4E0E\u81EA\u52A8\u5316" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-subpanel", children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", fontSize: 12 }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("strong", { children: boundNativeSchedule ? formatScheduleRule(boundNativeSchedule) : task.schedule?.summary || "\u4E00\u6B21\u6027\u5B9A\u65F6\u5524\u9192" }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { style: { opacity: 0.72 }, children: boundNativeSchedule ? boundNativeSchedule.status === "paused" ? "\u5DF2\u6682\u505C" : `\u4E0B\u6B21\uFF1A${formatCompactTime(boundNativeSchedule.scheduledAt)}` : task.snoozedUntil ? `\u5230\u671F\uFF1A${formatCompactTime(task.snoozedUntil)}` : task.schedule?.nextRunAt ? `\u4E0B\u6B21\uFF1A${formatCompactTime(task.schedule.nextRunAt)}` : "" })
              ] }),
              boundNativeSchedule && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-pills", children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm ap-btn-primary",
                    disabled: busy,
                    onClick: () => void run(() => clientStore.runScheduleNow(boundNativeSchedule.id), "\u5DF2\u89E6\u53D1\u7ACB\u5373\u8FD0\u884C\u4E00\u6B21"),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(PlayIcon, { size: 11 }),
                      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u7ACB\u5373\u8FD0\u884C\u4E00\u6B21" })
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm",
                    disabled: busy,
                    onClick: () => void run(async () => {
                      const nextActive = boundNativeSchedule.status === "paused";
                      await clientStore.toggleScheduleActive(
                        boundNativeSchedule.id,
                        nextActive,
                        boundNativeSchedule.updatedAt
                      );
                      await clientStore.updateTask(task.id, {
                        schedule: { ...task.schedule, paused: !nextActive }
                      });
                    }, boundNativeSchedule.status === "paused" ? "\u5DF2\u6062\u590D\u5468\u671F\u8C03\u5EA6" : "\u5DF2\u6682\u505C\u5468\u671F\u8C03\u5EA6"),
                    children: boundNativeSchedule.status === "paused" ? "\u6062\u590D\u8C03\u5EA6" : "\u6682\u505C\u8C03\u5EA6"
                  }
                )
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-drawer-sec-title", children: "\u63CF\u8FF0\u4E0E\u5C5E\u6027" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              "textarea",
              {
                className: "ap-textarea",
                rows: 4,
                placeholder: "\u8865\u5145 Markdown \u4EFB\u52A1\u63CF\u8FF0\u3001\u4E0A\u4E0B\u6587\u7EBF\u7D22\u6216\u9A8C\u6536\u8981\u6C42\u2026",
                value: description,
                onChange: (e) => setDescription(e.target.value)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-grid-2", children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("label", { className: "ap-label", children: "\u5DE5\u4F5C\u533A" }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("select", { className: "ap-select", value: cwd, onChange: (e) => setCwd(e.target.value), children: workspaceOptions.map((w) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("option", { value: w, children: shortPath(w) }, w)) })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("label", { className: "ap-label", children: "\u4F18\u5148\u7EA7" }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
                  "select",
                  {
                    className: "ap-select",
                    value: priority,
                    onChange: (e) => setPriority(Number(e.target.value)),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("option", { value: 0, children: "\u666E\u901A" }),
                      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("option", { value: 1, children: "\u8F83\u9AD8 (P1)" }),
                      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("option", { value: 2, children: "\u7D27\u6025 (P2)" })
                    ]
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("label", { className: "ap-label", children: "\u6A21\u578B" }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("select", { className: "ap-select", value: modelKey, onChange: (e) => setModelKey(e.target.value), children: [
                  /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("option", { value: "", children: "\u8DDF\u968F\u9ED8\u8BA4" }),
                  (catalog?.models?.groups ?? []).map((g) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("optgroup", { label: g.name || g.id, children: g.models.map((m) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("option", { value: `${g.id}/${m.id}`, children: [
                    g.id,
                    "/",
                    m.id
                  ] }, `${g.id}/${m.id}`)) }, g.id))
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-field", children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("label", { className: "ap-label", children: "\u6280\u80FD\uFF08\u9017\u53F7\u5206\u9694\uFF09" }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                  "input",
                  {
                    className: "ap-input",
                    value: skillsText,
                    onChange: (e) => setSkillsText(e.target.value)
                  }
                )
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { style: { display: "flex", justifyContent: "flex-end" }, children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-primary",
                disabled: busy,
                onClick: () => void handleSaveMeta(),
                children: "\u4FDD\u5B58\u4FEE\u6539 (0 Token)"
              }
            ) })
          ] }),
          task.deliverables && task.deliverables.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-drawer-sec-title", children: "\u4EA4\u4ED8\u7269" }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-pills", children: task.deliverables.map((file) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ap-pill", children: file }, file)) })
          ] }),
          task.column !== "done" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-sec-title", children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(MessageIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u5411\u5B50\u4F1A\u8BDD\u8865\u5145\u6307\u4EE4" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("form", { onSubmit: (e) => void handleSendReply(e), className: "ap-quick-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
                "input",
                {
                  className: "ap-input",
                  style: { flex: 1 },
                  placeholder: "\u8865\u5145\u7EC6\u8282\u3001\u7EA0\u504F\u65B9\u5411\u6216\u786E\u8BA4\u65B9\u6848\u2026",
                  value: replyText,
                  onChange: (e) => setReplyText(e.target.value)
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("button", { type: "submit", className: "ap-btn ap-btn-sm ap-btn-primary", disabled: busy || !replyText.trim(), children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(SendIcon, { size: 12 }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: "\u53D1\u9001" })
              ] })
            ] })
          ] }),
          task.column !== "triage" && /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-drawer-sec-title", children: "\u6700\u8FD1\u5BF9\u8BDD\u5C3E\u6D41" }),
            loadingTail ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { style: { fontSize: 12, opacity: 0.7 }, children: "\u6B63\u5728\u52A0\u8F7D\u6700\u8FD1\u5BF9\u8BDD\u2026" }) : turns.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { style: { fontSize: 12, opacity: 0.7 }, children: "\u6682\u65E0\u4F1A\u8BDD\u8BB0\u5F55\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-tail-list", children: turns.map((turn, idx) => /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: `ap-tail-item ap-tail-${turn.role}`, children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-tail-role", children: turn.role === "user" ? "\u7528\u6237 / \u6307\u4EE4" : "\u5B50\u4F1A\u8BDD" }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-tail-text", children: turn.text })
            ] }, idx)) })
          ] })
        ] })
      ] })
    }
  );
}

// src/client/components/AutopilotWorkbench.tsx
var import_jsx_runtime6 = require("react/jsx-runtime");
function AutopilotWorkbench({
  useSessions,
  useSessionStatus,
  openSession
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const memoryLibrary = useAutopilotStore((s) => s.memoryLibrary);
  const loading = useAutopilotStore((s) => s.loading);
  const error = useAutopilotStore((s) => s.error);
  const activeTab = useAutopilotStore((s) => s.activeTab);
  const selectedTaskId = useAutopilotStore((s) => s.selectedTaskId);
  const sessionList = useSessions ? useSessions((s) => s) : void 0;
  const statusMap = useSessionStatus ? useSessionStatus((m) => m) : void 0;
  const nativePending = (0, import_react6.useMemo)(
    () => collectNativePendingSessions(statusMap, sessionList, snapshot?.tasks ?? []),
    [statusMap, sessionList, snapshot?.tasks]
  );
  (0, import_react6.useEffect)(() => {
    void clientStore.ensureCatalog();
  }, []);
  const pendingProposalsCount = memoryLibrary.proposals.length || snapshot?.memory.pendingProposalsCount || snapshot?.memory.candidates.length || 0;
  const masterId = snapshot?.masterSessionId || "autopilot-master";
  const telemetry = snapshot?.telemetry;
  const kvBadgeText = telemetry ? telemetry.cacheHitRate !== void 0 ? `KV ${Math.round(telemetry.cacheHitRate * 100)}%` : telemetry.promptEvals > 0 ? `\u524D\u7F00\u53D8 ${telemetry.promptMutations}/${telemetry.promptEvals}` : null : null;
  const kvBadgeTitle = telemetry ? [
    `\u603B\u7BA1\u524D\u7F00\u6C42\u503C ${telemetry.promptEvals} \u6B21\uFF08\u53D8\u66F4 ${telemetry.promptMutations} \u6B21\uFF0C\u9759\u6001\u53D8 ${telemetry.staticMutations} / \u52A8\u6001\u53D8 ${telemetry.dynamicMutations}\uFF0C\u5355\u8F6E\u5CF0\u503C ${telemetry.maxEvalsPerRun} \u6B21\uFF09`,
    telemetry.usageSamples > 0 ? `KV \u547D\u4E2D ${telemetry.totalCacheHitTokens} / \u5931\u914D ${telemetry.totalCacheMissTokens} tokens\uFF08\u6837\u672C ${telemetry.usageSamples} \u6B21\uFF09` : "\u6682\u672A\u5728\u603B\u7BA1\u4F1A\u8BDD\u4E8B\u4EF6\u4E2D\u89C2\u6D4B\u5230\u7F13\u5B58 token usage \u5B57\u6BB5\uFF08\u8BE6\u60C5\u89C1 /api/autopilot/telemetry\uFF09",
    telemetry.triageRuns && telemetry.triageRuns > 0 ? `\u5DE1\u68C0\u5206\u8BCA ${telemetry.triageRuns} \u6B21\uFF08\u62E6\u622A NO_ACTION ${telemetry.triageNoActionCount ?? 0} / \u5347\u7EA7 ${telemetry.triageEscalatedCount ?? 0}\uFF09` : ""
  ].filter(Boolean).join("\n") : void 0;
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ap-page", "data-autopilot-workbench": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("header", { className: "ap-header", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ap-brand", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(KanbanIcon, { size: 16 }),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ap-brand-title", children: "\u770B\u677F" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("nav", { className: "ap-segmented", "aria-label": "Autopilot \u89C6\u56FE\u5207\u6362", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          "button",
          {
            type: "button",
            className: `ap-seg-btn${activeTab === "kanban" ? " active" : ""}`,
            onClick: () => clientStore.setActiveTab("kanban"),
            children: "\u4EFB\u52A1\u770B\u677F"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "button",
          {
            type: "button",
            className: `ap-seg-btn${activeTab === "memory" ? " active" : ""}`,
            onClick: () => clientStore.setActiveTab("memory"),
            children: [
              "\u8BB0\u5FC6\u4E2D\u5FC3",
              pendingProposalsCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ap-count-pill", children: pendingProposalsCount })
            ]
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { style: { flex: 1 } }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ap-header-actions", children: [
        kvBadgeText && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          "span",
          {
            className: "ap-chip",
            title: kvBadgeTitle,
            "data-kv-telemetry": "",
            style: { fontVariantNumeric: "tabular-nums", cursor: "default" },
            children: kvBadgeText
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-ghost",
            onClick: () => openSession(masterId),
            title: "\u6253\u5F00\u603B\u7BA1\u5168\u5C4F\u5BF9\u8BDD\u4F1A\u8BDD",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(ExternalLinkIcon, { size: 13 }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: "\u603B\u7BA1\u5BF9\u8BDD" })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-primary",
            onClick: () => clientStore.setCreateModalOpen(true),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(PlusIcon, { size: 13 }),
              /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: "\u65B0\u5EFA\u4EFB\u52A1" })
            ]
          }
        )
      ] })
    ] }),
    loading && !snapshot && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { className: "ap-placeholder-box", children: "\u6B63\u5728\u52A0\u8F7D\u603B\u7BA1\u52A9\u7406\u72B6\u6001\u2026" }),
    !loading && error && !snapshot && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ap-placeholder-box", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ap-card-error-text", children: [
        "\u52A0\u8F7D\u5931\u8D25\uFF1A",
        error
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { type: "button", className: "ap-btn", onClick: () => void clientStore.refreshAll(), children: "\u91CD\u8BD5" }) })
    ] }),
    snapshot && activeTab === "kanban" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(KanbanBoard, { nativePending, openSession }),
    snapshot && activeTab === "memory" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(MemoryHub, {}),
    snapshot && selectedTaskId && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(TaskDrawer, { taskId: selectedTaskId, openSession })
  ] });
}

// src/client/components/GlobalOverlay.tsx
var import_react8 = require("react");

// src/client/components/CreateTaskModal.tsx
var import_react7 = require("react");
var import_jsx_runtime7 = require("react/jsx-runtime");
function CreateTaskModal() {
  const open = useAutopilotStore((s) => s.createModalOpen);
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const schedules = useAutopilotStore((s) => s.schedules);
  const [mode, setMode] = (0, import_react7.useState)("running");
  const [title, setTitle] = (0, import_react7.useState)("");
  const [description, setDescription] = (0, import_react7.useState)("");
  const [cwd, setCwd] = (0, import_react7.useState)("");
  const [priority, setPriority] = (0, import_react7.useState)(0);
  const [skillsText, setSkillsText] = (0, import_react7.useState)("");
  const [modelKey, setModelKey] = (0, import_react7.useState)("");
  const [effort, setEffort] = (0, import_react7.useState)("");
  const [showAdvanced, setShowAdvanced] = (0, import_react7.useState)(false);
  const [oncePreset, setOncePreset] = (0, import_react7.useState)("2h");
  const [customDateTime, setCustomDateTime] = (0, import_react7.useState)("");
  const [onceAction, setOnceAction] = (0, import_react7.useState)("wake_worker");
  const [recurKind, setRecurKind] = (0, import_react7.useState)("daily");
  const [clockTime, setClockTime] = (0, import_react7.useState)("09:00");
  const [weekdays, setWeekdays] = (0, import_react7.useState)([1, 2, 3, 4, 5]);
  const [intervalMinutes, setIntervalMinutes] = (0, import_react7.useState)("60");
  const [cronExpr, setCronExpr] = (0, import_react7.useState)("0 9 * * 1-5");
  const [submitting, setSubmitting] = (0, import_react7.useState)(false);
  const [errorMsg, setErrorMsg] = (0, import_react7.useState)(null);
  const titleRef = (0, import_react7.useRef)(null);
  (0, import_react7.useEffect)(() => {
    if (!open) return;
    setMode("running");
    setTitle("");
    setDescription("");
    setPriority(0);
    setCwd(snapshot?.settings.autoSelectWorkspace === false ? snapshot.settings.defaultCwd || "" : "");
    setSkillsText((snapshot?.settings.enabledSkills ?? []).join(", "));
    setModelKey(encodeModelKey(snapshot?.settings.workerDefaultModel));
    setEffort(snapshot?.settings.workerDefaultModel?.reasoningEffort ?? "");
    setShowAdvanced(false);
    setOncePreset("2h");
    setCustomDateTime("");
    setOnceAction("wake_worker");
    setRecurKind("daily");
    setClockTime("09:00");
    setWeekdays([1, 2, 3, 4, 5]);
    setIntervalMinutes("60");
    setCronExpr("0 9 * * 1-5");
    setErrorMsg(null);
    const id = window.setTimeout(() => titleRef.current?.focus(), 20);
    return () => window.clearTimeout(id);
  }, [open, snapshot]);
  const workspaceOptions = (0, import_react7.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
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
  const availableEfforts = (0, import_react7.useMemo)(() => {
    if (!modelKey || !catalog?.models?.groups) return [];
    const spec = decodeModelKey(modelKey);
    if (!spec) return [];
    const grp = catalog.models.groups.find((g) => g.id === spec.provider);
    const mod = grp?.models.find((m) => m.id === spec.model);
    return [...mod?.reasoning?.supportedEfforts ?? mod?.reasoning?.efforts ?? []];
  }, [modelKey, catalog]);
  if (!open) return null;
  const selectedSkills = skillsText.split(",").map((s) => s.trim()).filter(Boolean);
  const toggleSkillChip = (name2) => {
    const next = selectedSkills.includes(name2) ? selectedSkills.filter((s) => s !== name2) : [...selectedSkills, name2];
    setSkillsText(next.join(", "));
  };
  const toggleWeekday = (num) => {
    setWeekdays((prev) => {
      const next = prev.includes(num) ? prev.filter((d) => d !== num) : [...prev, num].sort((a, b) => a - b);
      return next.length ? next : prev;
    });
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const model = modelKey ? decodeModelKey(modelKey) : void 0;
      const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Shanghai";
      const base = {
        title: title.trim(),
        prompt: description.trim() || title.trim(),
        description: description.trim() || void 0,
        cwd: cwd.trim() || void 0,
        priority,
        model,
        reasoningEffort: model && effort ? effort : void 0,
        skills: selectedSkills
      };
      if (mode === "running") {
        await clientStore.createTask({ ...base, startMode: "running" });
      } else if (mode === "triage") {
        await clientStore.createTask({ ...base, startMode: "triage" });
      } else if (mode === "once") {
        let targetIso;
        if (oncePreset === "custom") {
          const parsed = new Date(customDateTime);
          if (!customDateTime || !Number.isFinite(parsed.getTime())) {
            throw new Error("\u8BF7\u9009\u62E9\u6709\u6548\u7684\u5230\u671F\u65E5\u671F\u65F6\u95F4");
          }
          targetIso = parsed.toISOString();
        } else {
          targetIso = computeSnoozeIso(oncePreset);
        }
        await clientStore.createTask({
          ...base,
          startMode: "later",
          nextNudgeAt: targetIso,
          snoozeAction: onceAction,
          schedule: {
            mode: "once",
            summary: onceAction === "wake_worker" ? "\u5230\u671F\u81EA\u52A8\u6267\u884C" : "\u5230\u671F\u6D6E\u56DE\u63D0\u9192",
            nextRunAt: targetIso
          }
        });
      } else {
        const built = buildRecurringTimingPayload({
          kind: recurKind,
          clockTime,
          weekdays,
          intervalMinutes: Number(intervalMinutes),
          cronExpr,
          timeZone: localTimeZone
        });
        await clientStore.createTask({
          ...base,
          startMode: "later",
          schedule: {
            mode: "recurring",
            summary: built.summary,
            timing: built.timing
          }
        });
      }
      clientStore.setCreateModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
    "div",
    {
      className: "ap-modal-backdrop",
      onClick: (e) => {
        if (e.target === e.currentTarget) clientStore.setCreateModalOpen(false);
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("form", { className: "ap-modal", onSubmit: (e) => void handleSubmit(e), children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-modal-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { className: "ap-modal-title", children: "\u65B0\u5EFA\u770B\u677F\u5F85\u529E" }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-icon-btn",
              "aria-label": "\u5173\u95ED",
              onClick: () => clientStore.setCreateModalOpen(false),
              children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(XIcon, { size: 14 })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-mode-grid", role: "radiogroup", "aria-label": "\u6267\u884C\u4E0E\u65F6\u95F4\u7ED1\u5B9A\u6A21\u5F0F", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-mode-card${mode === "running" ? " active" : ""}`,
              onClick: () => setMode("running"),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(PlayIcon, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-mode-label", children: "\u7ACB\u5373\u6267\u884C" }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-mode-desc", children: "\u7ACB\u523B\u6D3E\u53D1\u5B50\u4F1A\u8BDD" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-mode-card${mode === "triage" ? " active" : ""}`,
              onClick: () => setMode("triage"),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(LayersIcon, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-mode-label", children: "\u5148\u653E\u5206\u8BCA" }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-mode-desc", children: "\u8BB0\u5F55\u60F3\u6CD5\u5F85\u5B8C\u5584" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-mode-card${mode === "once" ? " active" : ""}`,
              onClick: () => setMode("once"),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ClockIcon, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-mode-label", children: "\u5230\u671F\u6267\u884C" }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-mode-desc", children: "\u4E00\u6B21\u6027\u5B9A\u65F6\u89E6\u53D1" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-mode-card${mode === "recurring" ? " active" : ""}`,
              onClick: () => setMode("recurring"),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(RepeatIcon, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-mode-label", children: "\u91CD\u590D\u6267\u884C" }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-mode-desc", children: "\u7ED1\u5B9A\u539F\u751F\u5468\u671F\u8C03\u5EA6" })
              ]
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u6807\u9898 *" }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "input",
            {
              ref: titleRef,
              className: "ap-input",
              required: true,
              placeholder: mode === "triage" ? "\u5148\u8BB0\u4E0B\u7C97\u7565\u60F3\u6CD5\uFF0C\u7A0D\u540E\u5728\u62BD\u5C49\u91CC\u8865\u5145\u6216\u8BF7\u603B\u7BA1\u7EC6\u5316\u2026" : mode === "recurring" ? "\u4F8B\u5982\uFF1A\u6BCF\u5929 09:00 \u5DE1\u68C0\u8BAD\u7EC3\u65E5\u5FD7\u5E76\u6C47\u603B\u5F02\u5E38" : "\u4F8B\u5982\uFF1A\u6392\u67E5\u63A5\u53E3\u8D85\u65F6\u5E76\u7ED9\u51FA\u6700\u5C0F\u4FEE\u590D\u65B9\u6848",
              value: title,
              onChange: (e) => setTitle(e.target.value)
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: mode === "triage" ? "\u521D\u6B65\u60F3\u6CD5 / \u80CC\u666F\u8BF4\u660E\uFF08\u53EF\u9009\uFF09" : "\u6267\u884C\u6307\u4EE4 / \u9A8C\u6536\u8BF4\u660E\uFF08\u53EF\u9009\uFF09" }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "textarea",
            {
              className: "ap-textarea",
              rows: 3,
              placeholder: "\u8865\u5145\u76EE\u6807\u3001\u8DEF\u5F84\u7EBF\u7D22\u3001\u7EA6\u675F\u6761\u4EF6\u6216\u9884\u671F\u4EA4\u4ED8\u7269\u2026",
              value: description,
              onChange: (e) => setDescription(e.target.value)
            }
          )
        ] }),
        mode === "once" && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-subpanel", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u89E6\u53D1\u65F6\u95F4" }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-pills", children: [
              ["2h", "2 \u5C0F\u65F6\u540E"],
              ["tomorrow9", "\u660E\u65E9 09:00"],
              ["nextMon9", "\u4E0B\u5468\u4E00 09:00"],
              ["custom", "\u81EA\u5B9A\u4E49\u65F6\u95F4"]
            ].map(([k, lbl]) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
              "button",
              {
                type: "button",
                className: `ap-btn ap-btn-sm${oncePreset === k ? " ap-btn-primary" : ""}`,
                onClick: () => setOncePreset(k),
                children: lbl
              },
              k
            )) }),
            oncePreset === "custom" && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
              "input",
              {
                type: "datetime-local",
                className: "ap-input",
                value: customDateTime,
                onChange: (e) => setCustomDateTime(e.target.value)
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u5230\u70B9\u52A8\u4F5C" }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-segmented", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "button",
                {
                  type: "button",
                  className: `ap-seg-btn${onceAction === "wake_worker" ? " active" : ""}`,
                  onClick: () => setOnceAction("wake_worker"),
                  children: "\u81EA\u52A8\u62C9\u8D77\u5B50\u4F1A\u8BDD\u6267\u884C"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "button",
                {
                  type: "button",
                  className: `ap-seg-btn${onceAction === "notify" ? " active" : ""}`,
                  onClick: () => setOnceAction("notify"),
                  children: "\u4EC5\u6D6E\u56DE\u770B\u677F\u63D0\u9192 (0 Token)"
                }
              )
            ] })
          ] })
        ] }),
        mode === "recurring" && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-subpanel", children: [
          !schedules.available && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-card-error-text", children: "\u5F53\u524D\u73AF\u5883\u672A\u542F\u7528 DSH \u539F\u751F dsh-schedule \u670D\u52A1\uFF1B\u4FDD\u5B58\u540E\u4ECD\u4F1A\u521B\u5EFA\u5468\u671F\u6807\u8BB0\u5F85\u529E\uFF0C\u542F\u7528\u670D\u52A1\u540E\u53EF\u81EA\u52A8\u89E6\u53D1\u3002" }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-grid-2", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u91CD\u590D\u9891\u7387" }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
                "select",
                {
                  className: "ap-select",
                  value: recurKind,
                  onChange: (e) => setRecurKind(e.target.value),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: "daily", children: "\u6BCF\u5929\u5B9A\u65F6" }),
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: "weekly", children: "\u6BCF\u5468\u6307\u5B9A\u65E5\u671F" }),
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: "every", children: "\u56FA\u5B9A\u95F4\u9694\uFF08\u5206\u949F\uFF09" }),
                    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: "cron", children: "Cron \u8868\u8FBE\u5F0F" })
                  ]
                }
              )
            ] }),
            (recurKind === "daily" || recurKind === "weekly") && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u6267\u884C\u65F6\u95F4" }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "input",
                {
                  type: "time",
                  className: "ap-input",
                  value: clockTime,
                  onChange: (e) => setClockTime(e.target.value)
                }
              )
            ] }),
            recurKind === "every" && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u95F4\u9694\uFF08\u5206\u949F\uFF09" }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "input",
                {
                  type: "number",
                  min: 1,
                  className: "ap-input",
                  value: intervalMinutes,
                  onChange: (e) => setIntervalMinutes(e.target.value)
                }
              )
            ] }),
            recurKind === "cron" && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "Cron \u8868\u8FBE\u5F0F" }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "input",
                {
                  className: "ap-input",
                  placeholder: "0 9 * * 1-5",
                  value: cronExpr,
                  onChange: (e) => setCronExpr(e.target.value)
                }
              )
            ] })
          ] }),
          recurKind === "weekly" && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u91CD\u590D\u661F\u671F" }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-pills", children: WEEKDAY_LABELS.map((w) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
              "button",
              {
                type: "button",
                className: `ap-btn ap-btn-sm${weekdays.includes(w.num) ? " ap-btn-primary" : ""}`,
                onClick: () => toggleWeekday(w.num),
                children: [
                  "\u5468",
                  w.label
                ]
              },
              w.num
            )) })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-grid-2", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u5DE5\u4F5C\u533A" }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("select", { className: "ap-select", value: cwd, onChange: (e) => setCwd(e.target.value), children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: "", children: "\u81EA\u52A8\uFF08\u7531\u603B\u7BA1\u6839\u636E\u4EFB\u52A1\u9009\u62E9\uFF09" }),
              workspaceOptions.map((w) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: w.path, children: w.label }, w.path))
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u4F18\u5148\u7EA7" }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
              "select",
              {
                className: "ap-select",
                value: priority,
                onChange: (e) => setPriority(Number(e.target.value)),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: 0, children: "\u666E\u901A" }),
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: 1, children: "\u8F83\u9AD8 (P1)" }),
                  /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: 2, children: "\u7D27\u6025 (P2)" })
                ]
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-ghost ap-btn-sm",
            onClick: () => setShowAdvanced((v) => !v),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(SlidersIcon, { size: 13 }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: showAdvanced ? "\u6536\u8D77\u6A21\u578B\u4E0E\u6280\u80FD\u914D\u7F6E" : "\u6A21\u578B\u4E0E\u6280\u80FD\u914D\u7F6E\uFF08\u9ED8\u8BA4\u8DDF\u968F\u5168\u5C40\uFF09" })
            ]
          }
        ) }),
        showAdvanced && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-subpanel", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-grid-2", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u6A21\u578B" }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("select", { className: "ap-select", value: modelKey, onChange: (e) => setModelKey(e.target.value), children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: "", children: "\u8DDF\u968F\u5B50\u4EFB\u52A1\u9ED8\u8BA4\u6A21\u578B" }),
                (catalog?.models?.groups ?? []).map((g) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("optgroup", { label: g.name || g.id, children: g.models.map((m) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("option", { value: `${g.id}/${m.id}`, children: [
                  g.id,
                  " / ",
                  m.name || m.id
                ] }, `${g.id}/${m.id}`)) }, g.id))
              ] })
            ] }),
            availableEfforts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u601D\u8003\u6DF1\u5EA6" }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("select", { className: "ap-select", value: effort, onChange: (e) => setEffort(e.target.value), children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: "", children: "\u9ED8\u8BA4" }),
                availableEfforts.map((ef) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: ef, children: ef }, ef))
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-field", children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("label", { className: "ap-label", children: "\u4F18\u5148\u6280\u80FD\uFF08\u9017\u53F7\u5206\u9694\uFF09" }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
              "input",
              {
                className: "ap-input",
                placeholder: "\u4F8B\u5982\uFF1Agit-review, paper-notes",
                value: skillsText,
                onChange: (e) => setSkillsText(e.target.value)
              }
            ),
            catalog?.skills && catalog.skills.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-pills", children: catalog.skills.slice(0, 10).map((sk) => {
              const active = selectedSkills.includes(sk.name);
              return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "button",
                {
                  type: "button",
                  className: `ap-btn ap-btn-sm${active ? " ap-btn-primary" : ""}`,
                  title: sk.description,
                  onClick: () => toggleSkillChip(sk.name),
                  children: sk.name
                },
                sk.name
              );
            }) })
          ] })
        ] }),
        errorMsg && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-card-error-text", children: errorMsg }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-modal-foot", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-ghost",
              onClick: () => clientStore.setCreateModalOpen(false),
              children: "\u53D6\u6D88"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "submit", className: "ap-btn ap-btn-primary", disabled: submitting || !title.trim(), children: submitting ? "\u521B\u5EFA\u4E2D\u2026" : mode === "triage" ? "\u653E\u5165\u5206\u8BCA" : mode === "once" ? "\u521B\u5EFA\u5B9A\u65F6\u5F85\u529E" : mode === "recurring" ? "\u521B\u5EFA\u5468\u671F\u5F85\u529E" : "\u521B\u5EFA\u5E76\u8FD0\u884C" })
        ] })
      ] })
    }
  );
}

// src/client/components/GlobalOverlay.tsx
var import_jsx_runtime8 = require("react/jsx-runtime");
function GlobalOverlay() {
  const quickOpen = useAutopilotStore((s) => s.quickCaptureOpen);
  const createOpen = useAutopilotStore((s) => s.createModalOpen);
  const undoToast = useAutopilotStore((s) => s.undoToast);
  const [quickText, setQuickText] = (0, import_react8.useState)("");
  const [sending, setSending] = (0, import_react8.useState)(false);
  const [quickError, setQuickError] = (0, import_react8.useState)(null);
  const quickInputRef = (0, import_react8.useRef)(null);
  (0, import_react8.useEffect)(() => {
    const onKeyDown = (e) => {
      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        clientStore.setQuickCaptureOpen(!clientStore.getSnapshot().quickCaptureOpen);
        return;
      }
      if (e.key === "Escape") {
        const st = clientStore.getSnapshot();
        if (st.quickCaptureOpen) {
          clientStore.setQuickCaptureOpen(false);
        } else if (st.createModalOpen) {
          clientStore.setCreateModalOpen(false);
        } else if (st.selectedTaskId) {
          clientStore.openTaskDrawer(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  (0, import_react8.useEffect)(() => {
    if (!quickOpen) return;
    setQuickText("");
    setQuickError(null);
    const timer = window.setTimeout(() => quickInputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [quickOpen]);
  const submitQuick = async (e) => {
    e.preventDefault();
    const text = quickText.trim();
    if (!text || sending) return;
    setSending(true);
    setQuickError(null);
    try {
      await clientStore.sendMasterMessage(text);
      clientStore.setQuickCaptureOpen(false);
    } catch (err) {
      setQuickError(err instanceof Error ? err.message : String(err));
    } finally {
      setSending(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
    quickOpen && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
      "div",
      {
        className: "ap-modal-backdrop",
        "data-autopilot-quick-capture": "",
        onClick: (e) => {
          if (e.target === e.currentTarget) clientStore.setQuickCaptureOpen(false);
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("form", { className: "ap-modal ap-quick-modal", onSubmit: (e) => void submitQuick(e), children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-modal-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-modal-title", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(CompassIcon, { size: 15 }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u968F\u53E3\u4E00\u4E22\u7ED9\u603B\u7BA1" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("kbd", { className: "ap-kbd", children: "Alt+K" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
              "button",
              {
                type: "button",
                className: "ap-icon-btn",
                "aria-label": "\u5173\u95ED",
                onClick: () => clientStore.setQuickCaptureOpen(false),
                children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(XIcon, { size: 14 })
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-quick-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
              "input",
              {
                ref: quickInputRef,
                className: "ap-input",
                style: { flex: 1 },
                placeholder: "\u8F93\u5165\u60F3\u6CD5\u3001\u5F85\u529E\u6216\u53E3\u5934\u6307\u5B9A\u6A21\u578B/\u5DE5\u4F5C\u533A\uFF0C\u56DE\u8F66\u76F4\u8FBE\u603B\u7BA1\u2026",
                value: quickText,
                onChange: (e) => setQuickText(e.target.value)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
              "button",
              {
                type: "submit",
                className: "ap-btn ap-btn-primary",
                disabled: sending || !quickText.trim(),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(SendIcon, { size: 13 }),
                  /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: sending ? "\u6295\u9012\u4E2D\u2026" : "\u53D1\u9001" })
                ]
              }
            )
          ] }),
          quickError && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-card-error-text", children: quickError })
        ] })
      }
    ),
    createOpen && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(CreateTaskModal, {}),
    undoToast && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-toast", role: "status", "data-autopilot-undo-toast": "", children: [
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: undoToast.message }),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm ap-btn-primary",
          disabled: undoToast.busy,
          onClick: () => void clientStore.triggerUndo(),
          children: undoToast.busy ? "\u64A4\u9500\u4E2D\u2026" : "\u64A4\u9500"
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
        "button",
        {
          type: "button",
          className: "ap-icon-btn",
          "aria-label": "\u5173\u95ED\u63D0\u793A",
          onClick: () => clientStore.dismissUndoToast(),
          children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(XIcon, { size: 13 })
        }
      )
    ] })
  ] });
}

// src/client/components/RightDockKanban.tsx
var import_react9 = require("react");
var import_jsx_runtime9 = require("react/jsx-runtime");
function RightDockKanban({
  useSessions,
  useSessionStatus,
  openSession,
  openWorkbench
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const sessionList = useSessions ? useSessions((s) => s) : void 0;
  const statusMap = useSessionStatus ? useSessionStatus((m) => m) : void 0;
  const tasks = snapshot?.tasks ?? [];
  const needsTasks = (0, import_react9.useMemo)(() => tasks.filter((t) => t.column === "needs_you"), [tasks]);
  const runningTasks = (0, import_react9.useMemo)(() => tasks.filter((t) => t.column === "running"), [tasks]);
  const triageCount = (0, import_react9.useMemo)(() => tasks.filter((t) => t.column === "triage").length, [tasks]);
  const laterCount = (0, import_react9.useMemo)(() => tasks.filter((t) => t.column === "later").length, [tasks]);
  const nativePending = (0, import_react9.useMemo)(
    () => collectNativePendingSessions(statusMap, sessionList, tasks),
    [statusMap, sessionList, tasks]
  );
  const needsTotal = needsTasks.length + nativePending.length;
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-dock", "data-autopilot-right-dock": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-dock-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-brand", style: { fontSize: 13 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(CompassIcon, { size: 14 }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "\u603B\u7BA1\u770B\u677F" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { style: { display: "flex", gap: 4 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            onClick: () => clientStore.setCreateModalOpen(true),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PlusIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "\u4EFB\u52A1" })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            onClick: openWorkbench,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ExternalLinkIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "\u5168\u666F" })
            ]
          }
        )
      ] })
    ] }),
    (triageCount > 0 || laterCount > 0) && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-pills", children: [
      triageCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("button", { type: "button", className: "ap-pill ap-pill-btn", onClick: openWorkbench, children: [
        "\u5206\u8BCA ",
        triageCount
      ] }),
      laterCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("button", { type: "button", className: "ap-pill ap-pill-btn", onClick: openWorkbench, children: [
        "\u5DF2\u6392\u671F ",
        laterCount
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-dock-sec-title", children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "ap-dot ap-dot-needs" }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { children: [
        "\u9700\u8981\u4F60\u5904\u7406 / \u53D7\u963B (",
        needsTotal,
        ")"
      ] })
    ] }),
    needsTasks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(TaskCard, { task: t, compact: true, openSession }, t.id)),
    nativePending.map((n) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(NativePendingCard, { item: n, openSession }, n.sessionId)),
    needsTotal === 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "ap-empty-hint", children: "\u5F53\u524D\u6CA1\u6709\u5F85\u62CD\u677F\u6216\u53D7\u963B\u4E8B\u9879\u3002" }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-dock-sec-title", style: { marginTop: 4 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "ap-dot ap-dot-running" }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { children: [
        "\u8FD0\u884C\u4E2D (",
        runningTasks.length,
        ")"
      ] })
    ] }),
    runningTasks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(TaskCard, { task: t, compact: true, openSession }, t.id)),
    runningTasks.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "ap-empty-hint", children: "\u6682\u65E0\u8FD0\u884C\u4E2D\u7684\u5B50\u4EFB\u52A1\u3002" })
  ] });
}
function RightDockTabTitle() {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { style: { display: "inline-flex", alignItems: "center", gap: 5 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(CompassIcon, { size: 14 }),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "\u603B\u7BA1\u770B\u677F" })
  ] });
}
function AutopilotHeaderAction({
  useSessions,
  useSessionStatus,
  onOpenDock
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const sessionList = useSessions ? useSessions((s) => s) : void 0;
  const statusMap = useSessionStatus ? useSessionStatus((m) => m) : void 0;
  const tasks = snapshot?.tasks ?? [];
  const nativePending = (0, import_react9.useMemo)(
    () => collectNativePendingSessions(statusMap, sessionList, tasks),
    [statusMap, sessionList, tasks]
  );
  const count = countNeedsYouTotal(tasks, nativePending);
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
    "button",
    {
      type: "button",
      className: "ap-btn ap-btn-sm ap-btn-ghost",
      title: "\u5728\u53F3\u4FA7\u680F\u6253\u5F00\u603B\u7BA1\u770B\u677F",
      onClick: onOpenDock,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(CompassIcon, { size: 13 }),
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "\u770B\u677F" }),
        count > 0 && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "ap-dot ap-dot-needs", style: { marginLeft: 1 } })
      ]
    }
  );
}

// src/client/components/SidebarItems.tsx
var import_react10 = require("react");
var import_jsx_runtime10 = require("react/jsx-runtime");
function MasterPanelIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "ap-icon-wrap", style: { width: size, height: size }, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(CompassIcon, { size }) });
}
function AutopilotPanelIcon({
  size = 16,
  useSessions,
  useSessionStatus
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const sessionList = useSessions ? useSessions((s) => s) : void 0;
  const statusMap = useSessionStatus ? useSessionStatus((m) => m) : void 0;
  const tasks = snapshot?.tasks ?? [];
  const nativePending = (0, import_react10.useMemo)(
    () => collectNativePendingSessions(statusMap, sessionList, tasks),
    [statusMap, sessionList, tasks]
  );
  const count = countNeedsYouTotal(tasks, nativePending);
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("span", { className: "ap-icon-wrap", style: { width: size, height: size }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(KanbanIcon, { size }),
    count > 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "ap-badge", children: count > 99 ? "99+" : count })
  ] });
}
function MasterRowHider({ masterCwd }) {
  const anchorRef = (0, import_react10.useRef)(null);
  (0, import_react10.useEffect)(() => {
    return hideMasterSidebarRow(anchorRef.current, masterCwd);
  }, [masterCwd]);
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { ref: anchorRef, "data-autopilot-master-row-anchor": "", style: { display: "none" } });
}
function SessionRowDot({ sessionId }) {
  const masterSessionId = useAutopilotStore((s) => s.snapshot?.masterSessionId) || "autopilot-master";
  const masterCwd = useAutopilotStore((s) => s.snapshot?.masterCwd);
  const task = useAutopilotStore((s) => s.tasksBySession.get(sessionId));
  if (sessionId === masterSessionId || sessionId.startsWith("autopilot-triage-") || sessionId.startsWith("autopilot-distill-")) {
    return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(MasterRowHider, { masterCwd });
  }
  if (!task || task.column === "done" || task.column === "running") return null;
  const dotClass = task.lastError ? "ap-dot-error" : task.column === "needs_you" ? "ap-dot-needs" : task.column === "triage" ? "ap-dot-triage" : "ap-dot-later";
  const title = task.lastError ? `\u51FA\u9519\uFF1A${task.lastError}` : task.column === "needs_you" ? "\u7B49\u5F85\u4F60\u7684\u51B3\u7B56\u6216\u67E5\u770B" : task.column === "triage" ? "\u5206\u8BCA / \u5F85\u5B8C\u5584" : "\u5DF2\u6392\u671F / \u6302\u8D77";
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
    "span",
    {
      className: `ap-dot ${dotClass}`,
      title,
      "aria-label": title,
      onClick: (e) => e.stopPropagation()
    }
  );
}

// src/client/styles.ts
var STYLE_ELEMENT_ID = "dsh-autopilot-styles";
var CSS_TEXT = `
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
function ensureAutopilotStyles() {
  if (typeof document === "undefined" || !document.head) {
    return () => {
    };
  }
  let el = document.getElementById(STYLE_ELEMENT_ID);
  if (!el) {
    el = document.createElement("style");
    el.id = STYLE_ELEMENT_ID;
    el.setAttribute("data-plugin", true ? "@zhper-liang/dsh-autopilot" : "dsh-autopilot");
    document.head.appendChild(el);
  }
  el.textContent = CSS_TEXT;
  return () => {
    const cur = document.getElementById(STYLE_ELEMENT_ID);
    cur?.remove();
  };
}

// src/client/index.tsx
var import_jsx_runtime11 = require("react/jsx-runtime");
var NS = "autopilot";
var PANEL_ID = "autopilot";
var MASTER_PANEL_ID = "autopilot-master";
var DOCK_TAB_ID = "dsh-autopilot-dock";
var DOCK_TAB_KIND = "autopilot-kanban";
var name = "dsh-autopilot";
var inject = ["slots", "locale"];
function MasterSessionLauncher({ openSession }) {
  const masterId = useAutopilotStore((s) => s.snapshot?.masterSessionId) || "autopilot-master";
  (0, import_react11.useEffect)(() => {
    openSession(masterId);
  }, [masterId, openSession]);
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "ap-page", "data-autopilot-master-launcher": "", children: /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "ap-placeholder-box", children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: "\u6B63\u5728\u6253\u5F00\u603B\u7BA1\u52A9\u7406\u4F1A\u8BDD\u2026" }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", className: "ap-btn ap-btn-primary", onClick: () => openSession(masterId), children: "\u8FDB\u5165\u603B\u7BA1\u52A9\u7406\u5BF9\u8BDD" }) })
  ] }) });
}
function apply(ctx) {
  if (ctx.locale) {
    ctx.effect(
      () => ctx.locale.register(NS, {
        zh: { masterPanel: "\u603B\u7BA1\u52A9\u7406", panel: "\u770B\u677F", tabTitle: "\u603B\u7BA1\u770B\u677F" },
        en: { masterPanel: "Chief Assistant", panel: "Kanban", tabTitle: "Autopilot Board" }
      }),
      "dsh-autopilot: locale"
    );
  }
  ctx.effect(() => ensureAutopilotStyles(), "dsh-autopilot: styles");
  ctx.effect(() => {
    clientStore.start();
    return () => {
      clientStore.dispose();
    };
  }, "dsh-autopilot: store & SSE");
  let layoutSvc = ctx.get?.("layout");
  let workspaceSvc = ctx.get?.("uiWorkspace");
  if (typeof ctx.inject === "function") {
    ctx.inject(["layout"], (c) => {
      layoutSvc = c.layout ?? c.get?.("layout");
      c.effect?.(() => () => {
        layoutSvc = void 0;
      }, "dsh-autopilot: layout ref");
    });
    ctx.inject(["uiWorkspace"], (c) => {
      workspaceSvc = c.uiWorkspace ?? c.get?.("uiWorkspace");
      c.effect?.(() => () => {
        workspaceSvc = void 0;
      }, "dsh-autopilot: workspace ref");
    });
  }
  const openSession = (sessionId) => {
    const layout = layoutSvc ?? ctx.get?.("layout");
    layout?.selectPanel(null);
    const uiWorkspace = workspaceSvc ?? ctx.get?.("uiWorkspace");
    uiWorkspace?.openSession(sessionId);
  };
  const openWorkbench = () => {
    const layout = layoutSvc ?? ctx.get?.("layout");
    layout?.selectPanel(PANEL_ID);
  };
  ctx.slots.inject(
    "main",
    () => ctx.slots.register(
      { name: "main", key: PANEL_ID, locale: NS },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(AutopilotWorkbench, { ...props, openSession })
    )
  );
  ctx.slots.inject(
    "main",
    () => ctx.slots.register(
      { name: "main", key: MASTER_PANEL_ID, locale: NS },
      () => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(MasterSessionLauncher, { openSession })
    )
  );
  ctx.slots.inject(
    "sidebar.panellist",
    () => ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: PANEL_ID,
        order: -100,
        locale: NS,
        label: () => ctx.locale?.bind(NS)("panel") ?? "\u770B\u677F"
      },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(AutopilotPanelIcon, { ...props })
    )
  );
  ctx.slots.inject(
    "sidebar.panellist",
    () => ctx.slots.register(
      {
        name: "sidebar.panellist",
        id: MASTER_PANEL_ID,
        order: -101,
        locale: NS,
        label: () => ctx.locale?.bind(NS)("masterPanel") ?? "\u603B\u7BA1\u52A9\u7406"
      },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(MasterPanelIcon, { ...props })
    )
  );
  ctx.slots.inject(
    "sidebar.session.row.leading",
    () => ctx.slots.register(
      { name: "sidebar.session.row.leading", id: "autopilot-row-dot", order: 5, locale: NS },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(SessionRowDot, { sessionId: props.sessionId })
    )
  );
  ctx.slots.inject(
    "shell.overlay",
    () => ctx.slots.register(
      { name: "shell.overlay", id: "autopilot-overlay", locale: NS },
      () => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(GlobalOverlay, {})
    )
  );
  if (typeof ctx.inject === "function") {
    ctx.inject(["sidebarRightTabs", "sidebarRight"], (srCtx) => {
      const tabs = srCtx.sidebarRightTabs;
      const right = srCtx.sidebarRight;
      if (!tabs || !right) return;
      srCtx.effect(
        () => tabs.register({
          id: DOCK_TAB_ID,
          kind: DOCK_TAB_KIND,
          multiple: false,
          keepMounted: true,
          priority: "extension",
          title: () => "\u603B\u7BA1\u770B\u677F",
          guide: [
            {
              id: "autopilot-kanban-guide",
              order: 20,
              title: () => "\u603B\u7BA1\u770B\u677F",
              description: () => "\u5728\u603B\u7BA1\u5BF9\u8BDD\u65C1\u5B9E\u65F6\u67E5\u770B\u5F85\u529E\u4E0E\u8FD0\u884C\u4E2D\u4EFB\u52A1\u5E76\u4E00\u952E\u62CD\u677F"
            }
          ]
        }),
        "dsh-autopilot: right tab def"
      );
      srCtx.slots.inject(
        "sidebar.right.pane.tab",
        () => srCtx.slots.register(
          { name: "sidebar.right.pane.tab", key: DOCK_TAB_ID, locale: NS },
          (props) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(RightDockKanban, { ...props, openSession, openWorkbench })
        )
      );
      srCtx.slots.inject(
        "sidebar.right.pane.tab.title",
        () => srCtx.slots.register(
          { name: "sidebar.right.pane.tab.title", key: DOCK_TAB_ID, locale: NS },
          () => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(RightDockTabTitle, {})
        )
      );
      const openDock = () => {
        try {
          right.openTab(DOCK_TAB_KIND);
        } catch {
        }
      };
      srCtx.slots.inject(
        "conversation.session.header.utilities",
        () => srCtx.slots.register(
          { name: "conversation.session.header.utilities", id: "autopilot-dock-toggle", order: -6, locale: NS },
          (props) => /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(AutopilotHeaderAction, { ...props, onOpenDock: openDock })
        )
      );
      const autoOpened = /* @__PURE__ */ new Set();
      const mounted = right.mounted;
      if (mounted) {
        let timer;
        const maybeOpenOnMaster = () => {
          const currentSession = mounted.getSnapshot();
          const masterId = clientStore.getSnapshot().snapshot?.masterSessionId ?? "autopilot-master";
          if (currentSession !== masterId || autoOpened.has(currentSession)) return;
          autoOpened.add(currentSession);
          const existing = right.tabsIn?.(currentSession) ?? [];
          if (existing.some((t) => t.kind === DOCK_TAB_KIND)) return;
          if (timer !== void 0) window.clearTimeout(timer);
          timer = window.setTimeout(() => {
            timer = void 0;
            if (mounted.getSnapshot() === currentSession) openDock();
          }, 80);
        };
        const unsub = mounted.subscribe(maybeOpenOnMaster);
        maybeOpenOnMaster();
        srCtx.effect(() => () => {
          unsub();
          if (timer !== void 0) window.clearTimeout(timer);
        }, "dsh-autopilot: auto-open right dock");
      }
    });
  }
}

    return module.exports;
  },
});
