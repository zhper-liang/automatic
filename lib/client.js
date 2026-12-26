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
var import_react17 = require("react");

// src/client/components/AutopilotWorkbench.tsx
var import_react11 = require("react");

// src/client/store.ts
var import_react = require("react");

// src/client/api.ts
var API_RELATIVE_BASE = "api/autopilot";
var API_FALLBACK_BASE = "/api/autopilot";
function readTransportStreamBaseUrl() {
  const g = globalThis;
  const raw = g.__DSH_TRANSPORT__?.streamBaseUrl;
  return typeof raw === "string" && raw.trim() ? raw.trim() : void 0;
}
function isCrossOriginUrl(targetUrl) {
  if (typeof window === "undefined" || !window.location?.origin) return false;
  const currentOrigin = window.location.origin;
  if (!currentOrigin || currentOrigin === "null") return true;
  return targetUrl.origin !== currentOrigin;
}
function resolveAutopilotEndpoint(path) {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const relativePath = `${API_RELATIVE_BASE}${suffix}`;
  const streamBase = readTransportStreamBaseUrl();
  if (streamBase) {
    try {
      const base = streamBase.endsWith("/") ? streamBase : `${streamBase}/`;
      const resolved = new URL(relativePath, base);
      return { url: resolved.toString(), crossOrigin: isCrossOriginUrl(resolved) };
    } catch {
    }
  }
  const docBase = typeof document !== "undefined" && typeof document.baseURI === "string" ? document.baseURI : "";
  if (docBase && /^https?:\/\//i.test(docBase)) {
    try {
      const resolved = new URL(relativePath, docBase);
      return { url: resolved.toString(), crossOrigin: isCrossOriginUrl(resolved) };
    } catch {
    }
  }
  return { url: `${API_FALLBACK_BASE}${suffix}`, crossOrigin: false };
}
async function requestJson(path, init) {
  const headers = new Headers(init?.headers);
  headers.set("Accept", "application/json");
  if (init?.body !== void 0 && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const { url, crossOrigin } = resolveAutopilotEndpoint(path);
  const res = await fetch(url, {
    credentials: crossOrigin ? "include" : "same-origin",
    ...init,
    headers
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (cause) {
    throw new Error(res.ok ? `Invalid JSON response from ${path}` : `HTTP ${res.status}: ${text}`, { cause });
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
function fetchMemoryFiles(includeGit = false) {
  return requestJson(`/memory/files?includeGit=${includeGit ? "1" : "0"}`);
}
function fetchMemoryGitHistory(limit = 20) {
  return requestJson(`/memory/git/history?limit=${encodeURIComponent(String(limit))}`);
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
function saveMemoryFile(path, content, message, createOnly = false) {
  return requestJson("/memory/file", {
    method: "PUT",
    headers: createOnly ? { "If-None-Match": "*" } : void 0,
    body: JSON.stringify({ path, content, ...message ? { message } : {} })
  });
}
function searchMemories(q, track, workspaceId) {
  const params = new URLSearchParams({ q });
  if (track !== "all") params.set("track", track);
  if (workspaceId) params.set("workspaceId", workspaceId);
  return requestJson(`/memory/search?${params.toString()}`);
}
function deleteMemoryFile(path) {
  return requestJson(`/memory/file?path=${encodeURIComponent(path)}`, { method: "DELETE" });
}
function renameMemoryFile(from, to) {
  return requestJson("/memory/file/rename", { method: "POST", body: JSON.stringify({ from, to }) });
}
function getCommitDiff(hash) {
  return requestJson(`/memory/git/diff?hash=${encodeURIComponent(hash)}`);
}
function revertMemoryCommit(hash, relPath) {
  return requestJson("/memory/git/revert", { method: "POST", body: JSON.stringify({ hash, relPath }) });
}
function restoreMemoryProposal(id) {
  return requestJson(`/memory/proposals/${encodeURIComponent(id)}/restore`, { method: "POST", body: "{}" });
}
function consolidateMemory() {
  return requestJson("/memory/consolidate", { method: "POST", body: "{}" });
}
function fetchContextPreview(role, cwd) {
  const params = new URLSearchParams({ role });
  if (role === "worker") params.set("cwd", cwd);
  return requestJson(`/memory/context-preview?${params}`);
}
function getBootstrapStatus() {
  return requestJson("/bootstrap");
}
function runBootstrap(generateMissingProfiles, ensureMaster) {
  return requestJson("/bootstrap", { method: "POST", body: JSON.stringify({ generateMissingProfiles, ensureMaster }) });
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
function fetchScheduleHistory(id, limit = 20, before) {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set("before", before);
  return requestJson(`/schedules/${encodeURIComponent(id)}/history?${params.toString()}`);
}
function deleteInactiveSchedules() {
  return requestJson("/schedules/inactive", {
    method: "DELETE"
  });
}
function adoptSchedule(id) {
  return requestJson(`/schedules/${encodeURIComponent(id)}/adopt`, {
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
  catalogError: null,
  schedules: { available: true, items: [], loading: false, error: null },
  memoryLibrary: { files: [], proposals: [], archivedProposals: [], gitHistory: [], loading: false, error: null },
  loading: true,
  error: null,
  activeTab: "kanban",
  selectedTaskId: null,
  selectedScheduleId: null,
  pendingMemoryFile: null,
  selectedWorkspace: loadSavedWorkspace(),
  searchQuery: "",
  nudging: false,
  quickCaptureOpen: false,
  createModalOpen: false,
  createModalMode: "running",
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
  memoryHubMounted = 0;
  lastLocalSnapshotAt = 0;
  lastLocalMemoryAt = 0;
  pendingSseFlags = { schedules: false, memory: false };
  catalogInFlight = null;
  schedulesInFlight = null;
  snapshotInFlight = null;
  memoryInFlight = null;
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
    this.memoryHubMounted = 0;
    this.catalogInFlight = null;
    this.schedulesInFlight = null;
    this.snapshotInFlight = null;
    this.memoryInFlight = null;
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
  mountMemoryHub() {
    this.memoryHubMounted += 1;
    return () => {
      this.memoryHubMounted = Math.max(0, this.memoryHubMounted - 1);
    };
  }
  scheduleRefresh = (opts) => {
    if (this.disposed) return;
    if (opts?.schedules) this.pendingSseFlags.schedules = true;
    if (opts?.memory) this.pendingSseFlags.memory = true;
    if (this.debounceTimer !== void 0) window.clearTimeout(this.debounceTimer);
    this.debounceTimer = window.setTimeout(() => {
      this.debounceTimer = void 0;
      const flags = { ...this.pendingSseFlags };
      this.pendingSseFlags = { schedules: false, memory: false };
      const now = Date.now();
      if (now - this.lastLocalSnapshotAt > 350) {
        void this.refreshSnapshot();
      }
      if (this.state.activeTab === "automation" || this.state.selectedScheduleId || this.state.selectedTaskId || this.state.createModalOpen || flags.schedules && this.schedulesLoaded) {
        void this.refreshSchedules();
      }
      if (flags.memory && this.memoryHubMounted > 0 && now - this.lastLocalMemoryAt > 350) {
        void this.refreshMemoryLibrary();
      }
    }, 200);
  };
  connectSse() {
    if (this.disposed || typeof EventSource !== "function") return;
    let errCount = 0;
    const { url, crossOrigin } = resolveAutopilotEndpoint("/events");
    const source = crossOrigin ? new EventSource(url, { withCredentials: true }) : new EventSource(url);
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
        const reason = typeof data.reason === "string" ? data.reason : "";
        isSched = reason.startsWith("schedule");
        isMem = reason.startsWith("memory") || reason === "bootstrap" || reason === "runtime-write";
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
  async refreshMemoryLibrary(includeGit = false) {
    if (this.memoryInFlight && !includeGit) return this.memoryInFlight;
    const job = (async () => {
      this.setState({ memoryLibrary: { ...this.state.memoryLibrary, loading: true, error: null } });
      try {
        const data = await fetchMemoryFiles(includeGit);
        if (this.disposed) return;
        this.lastLocalMemoryAt = Date.now();
        this.setState({
          memoryLibrary: {
            files: data.files ?? [],
            proposals: data.proposals ?? [],
            archivedProposals: data.archivedProposals ?? [],
            gitHistory: includeGit || (data.gitHistory?.length ?? 0) > 0 ? data.gitHistory ?? [] : this.state.memoryLibrary.gitHistory,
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
    })();
    const wrapped = job.finally(() => {
      if (this.memoryInFlight === wrapped) this.memoryInFlight = null;
    });
    this.memoryInFlight = wrapped;
    return wrapped;
  }
  async loadGitHistory(limit = 20) {
    const res = await fetchMemoryGitHistory(limit);
    if (this.disposed) return;
    this.setState({
      memoryLibrary: {
        ...this.state.memoryLibrary,
        gitHistory: res.gitHistory ?? []
      }
    });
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
    if (this.snapshotInFlight) return this.snapshotInFlight;
    const job = (async () => {
      try {
        const snapshot = await fetchSnapshot();
        if (this.disposed) return;
        this.lastLocalSnapshotAt = Date.now();
        const tasksBySession = /* @__PURE__ */ new Map();
        for (const task of snapshot.tasks) tasksBySession.set(task.sessionId, task);
        this.setState({ snapshot, tasksBySession, loading: false, error: null });
      } catch (err) {
        if (this.disposed) return;
        const msg = err instanceof Error ? err.message : String(err);
        this.setState({ loading: false, error: msg });
      }
    })();
    const wrapped = job.finally(() => {
      if (this.snapshotInFlight === wrapped) this.snapshotInFlight = null;
    });
    this.snapshotInFlight = wrapped;
    return wrapped;
  }
  async refreshCatalog(cwd) {
    try {
      const catalog = await fetchCatalog(cwd);
      if (this.disposed) return;
      this.setState({ catalog, catalogError: null });
    } catch (err) {
      if (!this.disposed) this.setState({ catalogError: err instanceof Error ? err.message : String(err) });
    }
  }
  setActiveTab(activeTab) {
    if (activeTab === "automation") {
      void this.ensureSchedules();
    }
    this.setState({ activeTab });
  }
  openTaskDrawer(taskId) {
    if (taskId) {
      void this.ensureSchedules();
      void this.ensureCatalog();
    }
    this.setState({ selectedTaskId: taskId, ...taskId ? { selectedScheduleId: null } : {} });
  }
  openScheduleDrawer(scheduleId) {
    if (scheduleId) {
      void this.ensureSchedules();
      void this.ensureCatalog();
    }
    this.setState({ selectedScheduleId: scheduleId, ...scheduleId ? { selectedTaskId: null } : {} });
  }
  openMemoryFile(relPath) {
    this.setState({ activeTab: "memory", pendingMemoryFile: relPath });
  }
  consumePendingMemoryFile() {
    const file = this.state.pendingMemoryFile;
    if (file !== null) this.setState({ pendingMemoryFile: null });
    return file;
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
  setCreateModalOpen(createModalOpen, initialMode) {
    if (createModalOpen) {
      void this.ensureCatalog(this.state.snapshot?.settings.defaultCwd ?? this.state.snapshot?.defaultCwd);
      void this.ensureSchedules();
    }
    this.setState({
      createModalOpen,
      ...initialMode ? { createModalMode: initialMode } : createModalOpen ? { createModalMode: "running" } : {}
    });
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
    const prevSnapshot = this.state.snapshot;
    if (prevSnapshot) {
      const optimistic = { ...prevSnapshot.settings };
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === void 0) delete optimistic[k];
        else optimistic[k] = v;
      }
      this.setState({
        snapshot: { ...prevSnapshot, settings: optimistic }
      });
    }
    try {
      const { settings } = await patchSettings(patch);
      this.lastLocalSnapshotAt = Date.now();
      const latest = this.state.snapshot;
      if (latest) {
        this.setState({ snapshot: { ...latest, settings } });
      } else {
        await this.refreshSnapshot();
      }
    } catch (error) {
      if (prevSnapshot) this.setState({ snapshot: prevSnapshot });
      throw error;
    }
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
  async saveMemoryMarkdown(path, content, message, createOnly = false) {
    const saved = await saveMemoryFile(path, content, message, createOnly);
    const keepGit = this.state.memoryLibrary.gitHistory.length > 0;
    await Promise.all([this.refreshMemoryLibrary(keepGit), this.refreshSnapshot()]);
    return saved;
  }
  async approveProposal(id, overrides) {
    const res = await approveMemoryProposal(id, overrides);
    const keepGit = this.state.memoryLibrary.gitHistory.length > 0;
    await Promise.all([this.refreshMemoryLibrary(keepGit), this.refreshSnapshot()]);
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
  async refreshScheduleViews() {
    await Promise.all([
      this.refreshSnapshot(),
      ...this.schedulesLoaded ? [this.refreshSchedules()] : []
    ]);
  }
  async createSchedule(payload) {
    await createSchedule(payload);
    await this.refreshScheduleViews();
  }
  async toggleScheduleActive(id, active, expectedUpdatedAt) {
    await updateSchedule(id, {
      patch: { active },
      ...expectedUpdatedAt ? { expectedUpdatedAt } : {}
    });
    await this.refreshScheduleViews();
  }
  async updateSchedule(id, payload) {
    await updateSchedule(id, payload);
    await this.refreshScheduleViews();
  }
  async deleteSchedule(id, expectedUpdatedAt) {
    await deleteSchedule(id, expectedUpdatedAt);
    if (this.state.selectedScheduleId === id) {
      this.setState({ selectedScheduleId: null });
    }
    await this.refreshScheduleViews();
  }
  async deleteInactiveSchedules() {
    await deleteInactiveSchedules();
    await this.refreshScheduleViews();
  }
  async runScheduleNow(id) {
    await runSchedule(id);
    await this.refreshScheduleViews();
  }
  async adoptSchedule(id) {
    const { task } = await adoptSchedule(id);
    await this.refreshScheduleViews();
    this.setState({ selectedScheduleId: null, selectedTaskId: task.id });
    return task;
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

// src/client/components/AutomationView.tsx
var import_react3 = require("react");

// src/schedule.ts
var WEEKDAY_LABELS = [
  { num: 1, code: "MO", label: "\u4E00" },
  { num: 2, code: "TU", label: "\u4E8C" },
  { num: 3, code: "WE", label: "\u4E09" },
  { num: 4, code: "TH", label: "\u56DB" },
  { num: 5, code: "FR", label: "\u4E94" },
  { num: 6, code: "SA", label: "\u516D" },
  { num: 7, code: "SU", label: "\u65E5" }
];
var COMMON_TIMEZONES = [
  { value: "Asia/Shanghai", label: "UTC+08:00 \xB7 \u4E2D\u56FD\u6807\u51C6\u65F6\u95F4 (Asia/Shanghai)" },
  { value: "Asia/Tokyo", label: "UTC+09:00 \xB7 \u65E5\u672C\u6807\u51C6\u65F6\u95F4 (Asia/Tokyo)" },
  { value: "Asia/Singapore", label: "UTC+08:00 \xB7 \u65B0\u52A0\u5761\u65F6\u95F4 (Asia/Singapore)" },
  { value: "UTC", label: "UTC+00:00 \xB7 \u534F\u8C03\u4E16\u754C\u65F6 (UTC)" },
  { value: "America/New_York", label: "America/New_York" },
  { value: "America/Los_Angeles", label: "America/Los_Angeles" },
  { value: "Europe/London", label: "Europe/London" }
];
var BYDAY_TO_NUM = {
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
  SU: 7
};
function pad2(n) {
  return String(n).padStart(2, "0");
}
function parseRrule(rruleText) {
  const normalized = rruleText.replace(/\r\n/g, "\n").trim();
  const dtMatch = /DTSTART(?:;TZID=([^:\s]+))?:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?/i.exec(normalized);
  const timeZone = dtMatch?.[1];
  const date = dtMatch ? `${dtMatch[2]}-${dtMatch[3]}-${dtMatch[4]}` : void 0;
  let time = dtMatch ? `${dtMatch[5]}:${dtMatch[6]}:${dtMatch[7]}` : void 0;
  const ruleMatch = /RRULE:([^\s\n]+)/i.exec(normalized);
  const fields = /* @__PURE__ */ new Map();
  if (ruleMatch?.[1]) {
    for (const part of ruleMatch[1].split(";")) {
      const idx = part.indexOf("=");
      if (idx > 0) {
        fields.set(part.slice(0, idx).toUpperCase(), part.slice(idx + 1).toUpperCase());
      }
    }
  }
  const freq = fields.get("FREQ");
  const count = fields.get("COUNT");
  const interval = Math.max(1, Number.parseInt(fields.get("INTERVAL") ?? "1", 10) || 1);
  const byHour = fields.get("BYHOUR");
  const byMinute = fields.get("BYMINUTE");
  if (byHour && /^\d{1,2}$/.test(byHour)) {
    const min = byMinute && /^\d{1,2}$/.test(byMinute) ? pad2(Number(byMinute)) : time?.slice(3, 5) ?? "00";
    time = `${pad2(Number(byHour))}:${min}:00`;
  }
  const weekdays = (fields.get("BYDAY") ?? "").split(",").map((code) => BYDAY_TO_NUM[code.trim()]).filter((n) => typeof n === "number").sort((a, b) => a - b);
  const monthDayRaw = fields.get("BYMONTHDAY");
  const monthDay = monthDayRaw && /^\d{1,2}$/.test(monthDayRaw) ? Math.max(1, Math.min(31, Number(monthDayRaw))) : date ? Number(date.slice(8, 10)) : void 0;
  if (count === "1" && freq === "DAILY") {
    return { kind: "once", timeZone, date, time, interval: 1, weekdays: [], raw: normalized };
  }
  if (fields.has("COUNT") || fields.has("UNTIL")) {
    return { kind: "rrule", timeZone, date, time, interval, weekdays, monthDay, raw: normalized };
  }
  if (freq === "MINUTELY") {
    return { kind: "minutely", timeZone, date, time, interval, weekdays: [], raw: normalized };
  }
  if (freq === "HOURLY") {
    return { kind: "hourly", timeZone, date, time, interval, weekdays: [], raw: normalized };
  }
  if (freq === "DAILY") {
    return { kind: "daily", timeZone, date, time, interval, weekdays: [], raw: normalized };
  }
  if (freq === "WEEKLY") {
    return { kind: "weekly", timeZone, date, time, interval, weekdays: weekdays.length ? weekdays : [1], raw: normalized };
  }
  if (freq === "MONTHLY") {
    return { kind: "monthly", timeZone, date, time, interval, weekdays: [], monthDay: monthDay ?? 1, raw: normalized };
  }
  return { kind: "rrule", timeZone, date, time, interval, weekdays, monthDay, raw: normalized };
}
function isOneShotSchedule(item) {
  if (item.kind === "at" || item.kind === "after") return true;
  if (item.kind === "rrule") return parseRrule(item.rrule).kind === "once";
  return false;
}
function formatScheduleRule(item) {
  const duration = (seconds) => {
    if (seconds >= 3600 && seconds % 3600 === 0) return `${seconds / 3600} \u5C0F\u65F6`;
    if (seconds % 60 === 0) return `${seconds / 60} \u5206\u949F`;
    return `${seconds} \u79D2`;
  };
  switch (item.kind) {
    case "daily":
      return `\u6BCF\u5929 ${item.time.slice(0, 5)}`;
    case "weekly": {
      const days = item.weekdays.map((d) => WEEKDAY_LABELS[d - 1]?.label ?? String(d)).join("\u3001");
      return `\u6BCF\u5468${days} ${item.time.slice(0, 5)}`;
    }
    case "every":
      return `\u6BCF ${duration(item.everySeconds)}`;
    case "after":
      return `${duration(item.afterSeconds)}\u540E\uFF08\u4EC5\u4E00\u6B21\uFF09`;
    case "at":
      return "\u4EC5\u4E00\u6B21";
    case "cron":
      return `Cron: ${item.expression}`;
    case "rrule": {
      const parsed = parseRrule(item.rrule);
      const clock = parsed.time ? ` ${parsed.time.slice(0, 5)}` : "";
      switch (parsed.kind) {
        case "once":
          return "\u4EC5\u4E00\u6B21";
        case "minutely":
          return parsed.interval === 1 ? "\u6BCF\u5206\u949F" : `\u6BCF ${parsed.interval} \u5206\u949F`;
        case "hourly":
          return parsed.interval === 1 ? "\u6BCF\u5C0F\u65F6" : `\u6BCF ${parsed.interval} \u5C0F\u65F6`;
        case "daily":
          return `${parsed.interval === 1 ? "\u6BCF\u5929" : `\u6BCF ${parsed.interval} \u5929`}${clock}`;
        case "weekly": {
          const days = parsed.weekdays.map((d) => WEEKDAY_LABELS[d - 1]?.label ?? String(d)).join("\u3001");
          const prefix = parsed.interval === 1 ? "\u6BCF\u5468" : `\u6BCF ${parsed.interval} \u5468`;
          return `${prefix}${days}${clock}`;
        }
        case "monthly": {
          const prefix = parsed.interval === 1 ? "\u6BCF\u6708" : `\u6BCF ${parsed.interval} \u4E2A\u6708`;
          return `${prefix} ${parsed.monthDay ?? 1} \u65E5${clock}`;
        }
        default:
          return parsed.raw.replace(/\s+/g, " ");
      }
    }
  }
}
function formatRelativeScheduleTime(iso, nowMs = Date.now()) {
  if (!iso) return "";
  const d = new Date(iso);
  const ts = d.getTime();
  if (!Number.isFinite(ts)) return iso;
  const datePart = `${d.getMonth() + 1}\u6708${d.getDate()}\u65E5 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const diffMs = ts - nowMs;
  if (diffMs <= -6e4) {
    const minsAgo = Math.round(Math.abs(diffMs) / 6e4);
    if (minsAgo < 60) return `${datePart} (${minsAgo}\u5206\u949F\u524D)`;
    const hrsAgo = Math.round(minsAgo / 60);
    if (hrsAgo < 48) return `${datePart} (${hrsAgo}\u5C0F\u65F6\u524D)`;
    return `${datePart} (${Math.round(hrsAgo / 24)}\u5929\u524D)`;
  }
  if (diffMs < 6e4) return `${datePart} (\u5373\u5C06\u6267\u884C)`;
  const mins = Math.round(diffMs / 6e4);
  if (mins < 60) return `${datePart} (${mins}\u5206\u949F\u540E)`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${datePart} (${hrs}\u5C0F\u65F6\u540E)`;
  const days = Math.round(hrs / 24);
  return `${datePart} (${days}\u5929\u540E)`;
}
function defaultScheduleFormDraft(now = /* @__PURE__ */ new Date()) {
  const next = new Date(now.getTime() + 60 * 60 * 1e3);
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Shanghai";
  return {
    frequency: "once",
    date: `${next.getFullYear()}-${pad2(next.getMonth() + 1)}-${pad2(next.getDate())}`,
    time: `${pad2(next.getHours())}:${pad2(next.getMinutes())}:00`,
    timeZone: localTz,
    interval: 1,
    weekdays: [1, 2, 3, 4, 5],
    monthDay: next.getDate(),
    cronExpr: "0 9 * * 1-5",
    rruleText: ""
  };
}
function zonedReminderIso({ date, time, timeZone }) {
  const local = date + "T" + (time.length === 5 ? time + ":00" : time);
  const wallTime = Date.parse(local + "Z");
  if (!Number.isFinite(wallTime) || new Date(wallTime).toISOString().slice(0, 19) !== local) {
    throw new Error("\u8BF7\u9009\u62E9\u6709\u6548\u7684\u5230\u671F\u65E5\u671F\u65F6\u95F4");
  }
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "longOffset",
    hour: "2-digit"
  });
  const offsetAt = (instant) => {
    const zone = clock.formatToParts(instant).find((part) => part.type === "timeZoneName").value;
    if (zone === "GMT") return 0;
    const [hours, minutes, seconds = 0] = zone.slice(4).split(":").map(Number);
    return (zone[3] === "-" ? -1 : 1) * (hours * 3600 + minutes * 60 + seconds) * 1e3;
  };
  for (const sample of [wallTime - 864e5, wallTime + 864e5]) {
    const instant = wallTime - offsetAt(sample);
    if (instant + offsetAt(instant) === wallTime) return new Date(instant).toISOString();
  }
  throw new Error("\u8BE5\u65F6\u95F4\u5728\u6240\u9009\u65F6\u533A\u4E0D\u5B58\u5728\uFF0C\u8BF7\u8C03\u6574\u5230\u671F\u65F6\u95F4");
}
function scheduleToFormDraft(item) {
  const base = defaultScheduleFormDraft();
  const scheduled = new Date(item.scheduledAt);
  if (Number.isFinite(scheduled.getTime())) {
    base.date = `${scheduled.getFullYear()}-${pad2(scheduled.getMonth() + 1)}-${pad2(scheduled.getDate())}`;
    base.time = `${pad2(scheduled.getHours())}:${pad2(scheduled.getMinutes())}:${pad2(scheduled.getSeconds())}`;
    base.monthDay = scheduled.getDate();
  }
  switch (item.kind) {
    case "at":
    case "after":
      return { ...base, frequency: "once" };
    case "every":
      if (item.everySeconds >= 3600 && item.everySeconds % 3600 === 0) {
        return { ...base, frequency: "hourly", interval: Math.max(1, item.everySeconds / 3600) };
      }
      return { ...base, frequency: "minutely", interval: Math.max(1, Math.round(item.everySeconds / 60)) };
    case "daily":
      return { ...base, frequency: "daily", time: item.time, timeZone: item.timeZone || base.timeZone };
    case "weekly":
      return {
        ...base,
        frequency: "weekly",
        time: item.time,
        timeZone: item.timeZone || base.timeZone,
        weekdays: item.weekdays.length ? [...item.weekdays] : [1, 2, 3, 4, 5]
      };
    case "cron":
      return { ...base, frequency: "cron", cronExpr: item.expression, timeZone: item.timeZone || base.timeZone };
    case "rrule": {
      const parsed = parseRrule(item.rrule);
      const draft = {
        ...base,
        frequency: parsed.kind,
        date: parsed.date || base.date,
        time: parsed.time || base.time,
        timeZone: parsed.timeZone || base.timeZone,
        interval: parsed.interval,
        weekdays: parsed.weekdays.length ? parsed.weekdays : base.weekdays,
        monthDay: parsed.monthDay ?? base.monthDay,
        rruleText: item.rrule
      };
      if (buildScheduleTimingPayload(draft).timing.rrule !== parsed.raw) draft.frequency = "rrule";
      return draft;
    }
  }
}
function buildScheduleTimingPayload(draft) {
  const timeZone = draft.timeZone.trim() || "Asia/Shanghai";
  const rawTime = draft.time.trim() || "09:00:00";
  const normalizedTime = rawTime.length === 5 ? `${rawTime}:00` : rawTime.slice(0, 8);
  const shortClock = normalizedTime.slice(0, 5);
  const interval = Math.max(1, Math.round(draft.interval || 1));
  if (draft.frequency === "once") {
    const date = draft.date.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error("\u8BF7\u9009\u62E9\u6709\u6548\u7684\u8FD0\u884C\u65E5\u671F");
    }
    return {
      mode: "once",
      timing: {
        kind: "at",
        at: { date, time: normalizedTime, time_zone: timeZone }
      },
      summary: `\u4EC5\u4E00\u6B21 \xB7 ${date.slice(5)} ${shortClock}`
    };
  }
  if (draft.frequency === "minutely") {
    return {
      mode: "recurring",
      timing: { kind: "every", every_seconds: interval * 60 },
      summary: interval === 1 ? "\u6BCF\u5206\u949F" : `\u6BCF ${interval} \u5206\u949F`
    };
  }
  if (draft.frequency === "hourly") {
    return {
      mode: "recurring",
      timing: { kind: "every", every_seconds: interval * 3600 },
      summary: interval === 1 ? "\u6BCF\u5C0F\u65F6" : `\u6BCF ${interval} \u5C0F\u65F6`
    };
  }
  if (draft.frequency === "daily") {
    if (interval > 1) {
      const compactDate = (draft.date || "2026-01-01").replace(/-/g, "");
      const compactTime = normalizedTime.replace(/:/g, "");
      return {
        mode: "recurring",
        timing: {
          kind: "rrule",
          rrule: `DTSTART;TZID=${timeZone}:${compactDate}T${compactTime}
RRULE:FREQ=DAILY;INTERVAL=${interval}`
        },
        summary: `\u6BCF ${interval} \u5929 ${shortClock}`
      };
    }
    return {
      mode: "recurring",
      timing: { kind: "daily", daily: { time: normalizedTime, time_zone: timeZone } },
      summary: `\u6BCF\u5929 ${shortClock}`
    };
  }
  if (draft.frequency === "weekly") {
    const days = draft.weekdays.length ? [...draft.weekdays].sort((a, b) => a - b) : [1, 2, 3, 4, 5];
    const labels = days.map((d) => WEEKDAY_LABELS.find((w) => w.num === d)?.label ?? String(d)).join("\u3001");
    if (interval > 1) {
      const byDay = days.map((d) => WEEKDAY_LABELS.find((w) => w.num === d)?.code ?? "MO").join(",");
      const compactDate = (draft.date || "2026-01-01").replace(/-/g, "");
      const compactTime = normalizedTime.replace(/:/g, "");
      return {
        mode: "recurring",
        timing: {
          kind: "rrule",
          rrule: `DTSTART;TZID=${timeZone}:${compactDate}T${compactTime}
RRULE:FREQ=WEEKLY;INTERVAL=${interval};BYDAY=${byDay}`
        },
        summary: `\u6BCF ${interval} \u5468${labels} ${shortClock}`
      };
    }
    return {
      mode: "recurring",
      timing: { kind: "weekly", weekly: { time: normalizedTime, time_zone: timeZone, weekdays: days } },
      summary: `\u6BCF\u5468${labels} ${shortClock}`
    };
  }
  if (draft.frequency === "monthly") {
    const day = Math.max(1, Math.min(31, Math.round(draft.monthDay || 1)));
    const start = /* @__PURE__ */ new Date(draft.date + "T00:00:00Z");
    if (!Number.isFinite(start.getTime())) throw new Error("\u8BF7\u9009\u62E9\u6709\u6548\u7684\u8FD0\u884C\u65E5\u671F");
    if (day < start.getUTCDate()) start.setUTCMonth(start.getUTCMonth() + 1, 1);
    start.setUTCDate(day);
    if (start.getUTCDate() !== day) start.setUTCDate(day);
    const compactDate = start.toISOString().slice(0, 10).replace(/-/g, "");
    const compactTime = normalizedTime.replace(/:/g, "");
    return {
      mode: "recurring",
      timing: {
        kind: "rrule",
        rrule: `DTSTART;TZID=${timeZone}:${compactDate}T${compactTime}
RRULE:FREQ=MONTHLY;INTERVAL=${interval};BYMONTHDAY=${day}`
      },
      summary: `${interval === 1 ? "\u6BCF\u6708" : `\u6BCF ${interval} \u4E2A\u6708`} ${day} \u65E5 ${shortClock}`
    };
  }
  if (draft.frequency === "cron") {
    const expr = draft.cronExpr.trim() || "0 9 * * 1-5";
    return {
      mode: "recurring",
      timing: { kind: "cron", cron: { expression: expr, time_zone: timeZone } },
      summary: `Cron: ${expr}`
    };
  }
  const raw = draft.rruleText.trim();
  if (!raw) throw new Error("\u8BF7\u8F93\u5165\u6709\u6548\u7684 RRULE \u89C4\u5219");
  return {
    mode: parseRrule(raw).kind === "once" ? "once" : "recurring",
    timing: { kind: "rrule", rrule: raw },
    summary: formatScheduleRule({
      id: "",
      title: "",
      prompt: "",
      scheduledAt: "",
      status: "active",
      target: { kind: "new", create: {} },
      kind: "rrule",
      rrule: raw
    })
  };
}

// src/client/components/DshPrimitives.tsx
var import_react2 = require("react");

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
function ChevronDownIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Svg, { size, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("polyline", { points: "6 9 12 15 18 9" }) });
}
function PauseIcon({ size = 13 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Svg, { size, children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "6", y: "4", width: "4", height: "16", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "14", y: "4", width: "4", height: "16", rx: "1" })
  ] });
}

// src/client/components/DshPrimitives.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function DshSelect({
  value,
  onChange,
  options,
  groups,
  placeholder = "\u8BF7\u9009\u62E9",
  ariaLabel,
  disabled = false,
  searchable,
  searchPlaceholder = "\u641C\u7D22\u9009\u9879\u2026",
  variant = "default",
  align = "start",
  leadingIcon,
  minMenuWidth,
  className = ""
}) {
  const [open, setOpen] = (0, import_react2.useState)(false);
  const [openUp, setOpenUp] = (0, import_react2.useState)(false);
  const [query, setQuery] = (0, import_react2.useState)("");
  const [activeIndex, setActiveIndex] = (0, import_react2.useState)(-1);
  const rootRef = (0, import_react2.useRef)(null);
  const searchRef = (0, import_react2.useRef)(null);
  const listId = (0, import_react2.useId)();
  const normalizedGroups = (0, import_react2.useMemo)(() => {
    if (groups && groups.length > 0) return groups;
    if (!options || options.length === 0) return [];
    const grouped = /* @__PURE__ */ new Map();
    for (const opt of options) {
      const key = opt.group ?? "";
      const arr = grouped.get(key) ?? [];
      arr.push(opt);
      grouped.set(key, arr);
    }
    return [...grouped.entries()].map(([label, opts]) => ({ label, options: opts }));
  }, [options, groups]);
  const flatOptions = (0, import_react2.useMemo)(
    () => normalizedGroups.flatMap((g) => g.options),
    [normalizedGroups]
  );
  const showSearch = searchable ?? flatOptions.length > 10;
  const filteredGroups = (0, import_react2.useMemo)(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedGroups;
    return normalizedGroups.map((g) => ({
      label: g.label,
      options: g.options.filter(
        (opt) => opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q) || (opt.description?.toLowerCase().includes(q) ?? false) || g.label.toLowerCase().includes(q)
      )
    })).filter((g) => g.options.length > 0);
  }, [normalizedGroups, query]);
  const flatFiltered = (0, import_react2.useMemo)(
    () => filteredGroups.flatMap((g) => g.options.filter((o) => !o.disabled)),
    [filteredGroups]
  );
  const selected = flatOptions.find((o) => o.value === value);
  (0, import_react2.useEffect)(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(-1);
      setOpenUp(false);
      return;
    }
    if (typeof window !== "undefined" && rootRef.current?.getBoundingClientRect) {
      const rect = rootRef.current.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom;
      setOpenUp(below < 280 && rect.top > below);
    }
    if (showSearch) {
      const id = typeof window !== "undefined" ? window.setTimeout(() => searchRef.current?.focus(), 10) : void 0;
      return () => {
        if (id !== void 0) window.clearTimeout(id);
      };
    }
  }, [open, showSearch]);
  (0, import_react2.useEffect)(() => {
    if (!open || typeof document === "undefined") return;
    const onPointerDown = (e) => {
      const node = rootRef.current;
      if (node && e.target instanceof Node && !node.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  const selectValue = (next) => {
    onChange(next);
    setOpen(false);
  };
  const handleKeyDown = (e) => {
    if (!open) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        if (!disabled) setOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((idx) => flatFiltered.length ? (idx + 1) % flatFiltered.length : -1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((idx) => flatFiltered.length ? idx <= 0 ? flatFiltered.length - 1 : idx - 1 : -1);
    } else if (e.key === "Enter" && activeIndex >= 0 && flatFiltered[activeIndex]) {
      e.preventDefault();
      selectValue(flatFiltered[activeIndex].value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };
  let runningIndex = -1;
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
    "div",
    {
      ref: rootRef,
      className: `ap-dsh-select ap-dsh-select-${variant}${open ? " open" : ""}${className ? ` ${className}` : ""}`,
      "data-dsh-select": "",
      onKeyDown: handleKeyDown,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-dsh-select-trigger",
            disabled,
            "aria-label": ariaLabel,
            "aria-haspopup": "listbox",
            "aria-expanded": open,
            "aria-controls": open ? listId : void 0,
            onClick: () => !disabled && setOpen((v) => !v),
            children: [
              leadingIcon && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-dsh-select-icon", children: leadingIcon }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: `ap-dsh-select-value${selected ? "" : " placeholder"}`, children: selected ? selected.label : placeholder }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-dsh-select-chevron", children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChevronDownIcon, { size: 13 }) })
            ]
          }
        ),
        open && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
          "div",
          {
            id: listId,
            role: "listbox",
            "aria-label": ariaLabel,
            className: `ap-dsh-menu ap-dsh-menu-${align}${openUp ? " ap-dsh-menu-up" : ""}`,
            style: minMenuWidth ? { minWidth: minMenuWidth } : void 0,
            children: [
              showSearch && /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-dsh-menu-search", children: [
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(SearchIcon, { size: 13 }),
                /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
                  "input",
                  {
                    ref: searchRef,
                    type: "text",
                    className: "ap-dsh-menu-search-input",
                    placeholder: searchPlaceholder,
                    value: query,
                    onChange: (e) => {
                      setQuery(e.target.value);
                      setActiveIndex(0);
                    }
                  }
                )
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-dsh-menu-scroll", children: filteredGroups.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-dsh-menu-empty", children: "\u65E0\u5339\u914D\u9009\u9879" }) : filteredGroups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-dsh-menu-group", children: [
                group.label && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-dsh-menu-group-label", children: group.label }),
                group.options.map((opt) => {
                  if (!opt.disabled) runningIndex += 1;
                  const isSelected = opt.value === value;
                  const isHighlighted = !opt.disabled && runningIndex === activeIndex;
                  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
                    "button",
                    {
                      type: "button",
                      role: "option",
                      "aria-selected": isSelected,
                      disabled: opt.disabled,
                      className: `ap-dsh-menu-item${isSelected ? " selected" : ""}${isHighlighted ? " highlighted" : ""}`,
                      onClick: () => selectValue(opt.value),
                      children: [
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ap-dsh-menu-item-body", children: [
                          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-dsh-menu-item-label", children: opt.label }),
                          opt.description && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-dsh-menu-item-desc", children: opt.description })
                        ] }),
                        /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-dsh-menu-item-check", children: isSelected ? /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(CheckIcon, { size: 13 }) : null })
                      ]
                    },
                    `${group.label}:${opt.value}`
                  );
                })
              ] }, group.label || "__default")) })
            ]
          }
        )
      ]
    }
  );
}
function DshSwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  id
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
    "button",
    {
      id,
      type: "button",
      role: "switch",
      "aria-checked": checked,
      "aria-label": ariaLabel,
      disabled,
      className: `ap-switch${checked ? " checked" : ""}`,
      onClick: () => !disabled && onChange(!checked),
      children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-switch-thumb" })
    }
  );
}
function DshFilterPills({
  items,
  value,
  onChange,
  ariaLabel
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-filter-pills", role: "tablist", "aria-label": ariaLabel, children: items.map((item) => {
    const active = item.value === value;
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
      "button",
      {
        type: "button",
        role: "tab",
        "aria-selected": active,
        className: `ap-filter-pill${active ? " active" : ""}`,
        onClick: () => onChange(item.value),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: item.label }),
          typeof item.count === "number" && item.count > 0 && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-filter-pill-count", children: item.count })
        ]
      },
      item.value
    );
  }) });
}
function DshSplitButton({
  label,
  icon,
  onClick,
  menuItems,
  disabled = false,
  menuAriaLabel = "\u66F4\u591A\u521B\u5EFA\u65B9\u5F0F"
}) {
  const [open, setOpen] = (0, import_react2.useState)(false);
  const rootRef = (0, import_react2.useRef)(null);
  (0, import_react2.useEffect)(() => {
    if (!open || typeof document === "undefined") return;
    const onPointerDown = (e) => {
      const node = rootRef.current;
      if (node && e.target instanceof Node && !node.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { ref: rootRef, className: "ap-split-btn-wrap", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-split-btn", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)(
        "button",
        {
          type: "button",
          className: "ap-split-primary",
          disabled,
          onClick,
          children: [
            icon,
            /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { children: label })
          ]
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
        "button",
        {
          type: "button",
          className: "ap-split-more",
          disabled,
          "aria-label": menuAriaLabel,
          "aria-haspopup": "menu",
          "aria-expanded": open,
          onClick: () => setOpen((v) => !v),
          children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(ChevronDownIcon, { size: 13 })
        }
      )
    ] }),
    open && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-dsh-menu ap-dsh-menu-end", role: "menu", style: { minWidth: 210 }, children: /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-dsh-menu-scroll", children: menuItems.map((item) => /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(
      "button",
      {
        type: "button",
        role: "menuitem",
        className: "ap-dsh-menu-item",
        onClick: () => {
          setOpen(false);
          item.onClick();
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("span", { className: "ap-dsh-menu-item-body", children: [
          /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-dsh-menu-item-label", children: item.label }),
          item.description && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-dsh-menu-item-desc", children: item.description })
        ] })
      },
      item.label
    )) }) })
  ] });
}
function DshFormCard({
  title,
  children,
  className = ""
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: `ap-form-group${className ? ` ${className}` : ""}`, children: [
    title && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-form-group-title", children: title }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-form-card", children })
  ] });
}
function DshFormRow({
  label,
  description,
  children
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-form-row", children: [
    /* @__PURE__ */ (0, import_jsx_runtime2.jsxs)("div", { className: "ap-form-row-text", children: [
      /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-form-row-label", children: label }),
      description && /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("span", { className: "ap-form-row-desc", children: description })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime2.jsx)("div", { className: "ap-form-row-control", children })
  ] });
}

// src/client/components/helpers.ts
function selectNativePendingKey(statusMap) {
  if (!statusMap || typeof statusMap.entries !== "function") return "";
  let sig = "";
  for (const [sessionId, status] of statusMap.entries()) {
    const p = status?.pendingInteraction;
    if (!p) continue;
    if (sessionId.startsWith("autopilot-triage-") || sessionId.startsWith("autopilot-distill-")) continue;
    sig += `${sessionId}${p.kind || "interaction"}${p.key}`;
  }
  return sig;
}
function parseNativePendingKey(pendingKey, tasks, sessionById) {
  if (!pendingKey) return [];
  const handledTaskSessions = new Set(
    tasks.filter((t) => t.column === "needs_you" || t.column === "done").map((t) => t.sessionId)
  );
  const out = [];
  for (const row of pendingKey.split("")) {
    if (!row) continue;
    const [sessionId = "", kind = "interaction", key = ""] = row.split("");
    if (!sessionId || handledTaskSessions.has(sessionId)) continue;
    const summary = sessionById?.[sessionId];
    const title = summary?.displayTitle || summary?.title || sessionId;
    out.push({ sessionId, title, cwd: summary?.cwd, kind, key });
  }
  return out;
}
function selectSessionMetaKey(state, ids) {
  const byId = state?.byId;
  if (!byId || ids.length === 0) return "";
  let out = "";
  for (const id of ids) {
    const info = byId[id];
    if (!info) continue;
    out += `${id}${info.displayTitle || info.title || ""}${info.cwd || ""}`;
  }
  return out;
}
function parseSessionMetaKey(metaKey) {
  if (!metaKey) return void 0;
  const byId = {};
  for (const row of metaKey.split("")) {
    if (!row) continue;
    const [id = "", title = "", cwd = ""] = row.split("");
    if (!id) continue;
    byId[id] = { id, ...title ? { displayTitle: title, title } : {}, ...cwd ? { cwd } : {} };
  }
  return { byId };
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
  if (task.running || task.column === "running" && task.schedule?.executionActive) return "\u8FD0\u884C\u4E2D";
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
function projectNativeSchedules(snapshot, sessions) {
  const taskCwds = new Map(snapshot.tasks.map((task) => [task.sessionId, task.cwd]));
  if (snapshot.masterCwd) taskCwds.set(snapshot.masterSessionId, snapshot.masterCwd);
  return snapshot.nativeSchedules.map((item) => {
    const sessionId = item.target.kind === "session" ? item.target.sessionId : item.lastDelivery?.targetSessionId;
    const cwd = item.target.kind === "session" ? sessions?.byId?.[item.target.sessionId]?.cwd ?? taskCwds.get(item.target.sessionId) : item.target.create.cwd ?? snapshot.defaultCwd;
    return { item, cwd, sessionId };
  });
}
function filterNativeSchedules(schedules, workspace, query) {
  const text = query.trim().toLowerCase();
  return schedules.filter(
    ({ item, cwd }) => (workspace === "all" || cwd === workspace) && [item.title, item.prompt, cwd, formatScheduleRule(item)].some((value) => value?.toLowerCase().includes(text))
  );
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
function isHiddenAutopilotSession(sessionId, masterId) {
  return sessionId === masterId || sessionId.startsWith("autopilot-triage-") || sessionId.startsWith("autopilot-distill-") || sessionId.startsWith("autopilot-consolidate-");
}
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
  const matched = anchor.closest?.(
    '[data-row-key^="session:"], li, [role="treeitem"], [role="listitem"], [data-session-id], button, a, [role="button"]'
  ) ?? null;
  let row = matched ?? anchor.parentElement;
  if (!row || SIDEBAR_STOP_TAGS.has(row.tagName.toUpperCase())) return null;
  if (row.tagName.toUpperCase() !== "LI" && row.parentElement && row.parentElement.tagName.toUpperCase() === "LI" && row.parentElement.children.length <= 2) {
    row = row.parentElement;
  }
  return SIDEBAR_STOP_TAGS.has(row.tagName.toUpperCase()) ? null : row;
}
function isNonSessionGroupChrome(el) {
  const rowKey = el.getAttribute("data-row-key");
  if (!rowKey) return false;
  return rowKey.startsWith("workspace:") || rowKey.startsWith("overflow:");
}
function hasOtherVisibleSiblings(row) {
  const parent = row.parentElement;
  if (!parent) return false;
  for (let i = 0; i < parent.children.length; i++) {
    const child = parent.children[i];
    if (!child || child === row) continue;
    if (child.getAttribute(HIDDEN_MASTER_ROW_ATTR) === "true") continue;
    if (isNonSessionGroupChrome(child)) continue;
    return true;
  }
  return false;
}
function getWorkspaceHeaderText(group) {
  for (let i = 0; i < group.children.length; i++) {
    const child = group.children[i];
    if (!child) continue;
    const rowKey = child.getAttribute("data-row-key");
    if (rowKey?.startsWith("workspace:")) {
      return [
        child.getAttribute("title") ?? "",
        child.getAttribute("aria-label") ?? "",
        child.textContent ?? ""
      ].join(" ").trim().toLowerCase();
    }
  }
  return null;
}
function findDedicatedWorkspaceGroup(row, expectedBase) {
  if (hasOtherVisibleSiblings(row)) return null;
  const rowText = (row.textContent ?? "").trim().toLowerCase();
  let cur = row.parentElement;
  for (let depth = 0; depth < 5 && cur; depth++) {
    if (SIDEBAR_STOP_TAGS.has(cur.tagName.toUpperCase())) break;
    const headerText = getWorkspaceHeaderText(cur);
    if (headerText !== null) {
      return headerText.includes(expectedBase) ? cur : null;
    }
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
  let rafId;
  if (typeof MutationObserver === "function" && row.parentElement && "nodeType" in row.parentElement) {
    observer = new MutationObserver(() => {
      if (typeof requestAnimationFrame === "function") {
        if (rafId !== void 0) return;
        rafId = requestAnimationFrame(() => {
          rafId = void 0;
          syncWorkspaceGroup();
        });
      } else {
        syncWorkspaceGroup();
      }
    });
    observer.observe(row.parentElement, { childList: true });
  }
  return () => {
    if (rafId !== void 0 && typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(rafId);
      rafId = void 0;
    }
    observer?.disconnect();
    row.removeAttribute(HIDDEN_MASTER_ROW_ATTR);
    if (!hasOtherHiddenSiblings(row)) {
      wsGroup?.removeAttribute(HIDDEN_MASTER_WS_ATTR);
    }
  };
}

// src/client/components/AutomationView.tsx
var import_jsx_runtime3 = require("react/jsx-runtime");
function AutomationView({
  openSession
}) {
  const schedules = useAutopilotStore((s) => s.schedules);
  const [statusFilter, setStatusFilter] = (0, import_react3.useState)("active");
  const [query, setQuery] = (0, import_react3.useState)("");
  const [busyId, setBusyId] = (0, import_react3.useState)(null);
  const [cleaningEnded, setCleaningEnded] = (0, import_react3.useState)(false);
  const [feedback, setFeedback] = (0, import_react3.useState)(null);
  (0, import_react3.useEffect)(() => {
    void clientStore.ensureSchedules();
  }, []);
  const counts = (0, import_react3.useMemo)(() => {
    let active = 0;
    let paused = 0;
    let ended = 0;
    for (const item of schedules.items) {
      if (item.status === "active") active += 1;
      else if (item.status === "paused") paused += 1;
      else ended += 1;
    }
    return { active, paused, ended, all: schedules.items.length };
  }, [schedules.items]);
  const filtered = (0, import_react3.useMemo)(() => {
    const q = query.trim().toLowerCase();
    return schedules.items.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q) || item.prompt.toLowerCase().includes(q) || formatScheduleRule(item).toLowerCase().includes(q) || (item.cwd?.toLowerCase().includes(q) ?? false) || (item.linkedTaskTitle?.toLowerCase().includes(q) ?? false);
    });
  }, [schedules.items, statusFilter, query]);
  const runRowAction = async (id, fn, okMsg) => {
    if (busyId) return;
    setBusyId(id);
    setFeedback(null);
    try {
      await fn();
      if (okMsg) setFeedback(okMsg);
    } catch (err) {
      setFeedback(`\u64CD\u4F5C\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyId(null);
    }
  };
  const handleClearEnded = async () => {
    if (cleaningEnded || counts.ended === 0) return;
    if (!window.confirm(`\u786E\u5B9A\u6E05\u7406\u5168\u90E8 ${counts.ended} \u6761\u5DF2\u7ED3\u675F\u7684\u81EA\u52A8\u5316\u4EFB\u52A1\u5417\uFF1F`)) return;
    setCleaningEnded(true);
    setFeedback(null);
    try {
      await clientStore.deleteInactiveSchedules();
      setFeedback("\u5DF2\u6E05\u7406\u6240\u6709\u5DF2\u7ED3\u675F\u7684\u81EA\u52A8\u5316\u4EFB\u52A1");
    } catch (err) {
      setFeedback(`\u6E05\u7406\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setCleaningEnded(false);
    }
  };
  const resolveSessionId = (item) => item.target.kind === "session" ? item.target.sessionId : item.lastDelivery?.targetSessionId;
  return /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ap-auto-page", "data-autopilot-automation-view": "", children: /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-auto-content", children: [
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-auto-toolbar", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        DshFilterPills,
        {
          ariaLabel: "\u81EA\u52A8\u5316\u4EFB\u52A1\u72B6\u6001",
          value: statusFilter,
          onChange: setStatusFilter,
          items: [
            { value: "active", label: "\u5DF2\u5F00\u542F", count: counts.active },
            { value: "paused", label: "\u5DF2\u6682\u505C", count: counts.paused },
            { value: "ended", label: "\u5DF2\u7ED3\u675F", count: counts.ended },
            { value: "all", label: "\u5168\u90E8", count: counts.all }
          ]
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { style: { display: "inline-flex", alignItems: "center", gap: 6 }, children: [
        counts.ended > 0 && (statusFilter === "ended" || statusFilter === "all") && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            disabled: cleaningEnded,
            onClick: () => void handleClearEnded(),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(TrashIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: cleaningEnded ? "\u6E05\u7406\u4E2D\u2026" : "\u6E05\u7406\u5DF2\u7ED3\u675F" })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            disabled: schedules.loading,
            onClick: () => void clientStore.refreshSchedules(),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(RefreshIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u5237\u65B0" })
            ]
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-auto-search", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(SearchIcon, { size: 14 }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "input",
        {
          className: "ap-search-input",
          "aria-label": "\u641C\u7D22\u81EA\u52A8\u5316\u4EFB\u52A1",
          placeholder: "\u641C\u7D22\u81EA\u52A8\u5316\u4EFB\u52A1",
          value: query,
          onChange: (e) => setQuery(e.target.value)
        }
      ),
      query && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "button",
        {
          type: "button",
          className: "ap-icon-btn",
          "aria-label": "\u6E05\u7A7A\u641C\u7D22",
          onClick: () => setQuery(""),
          children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(XIcon, { size: 13 })
        }
      )
    ] }),
    !schedules.available && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-banner", role: "alert", children: [
      "\u5F53\u524D\u73AF\u5883\u672A\u542F\u7528 DSH \u539F\u751F ",
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("code", { children: "dsh-schedule" }),
      " \u8C03\u5EA6\u670D\u52A1\uFF0C\u65E0\u6CD5\u7BA1\u7406\u81EA\u52A8\u5316\u5B9A\u65F6\u4EFB\u52A1\u3002"
    ] }),
    schedules.error && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-card-error-text", role: "alert", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { children: [
        "\u65E0\u6CD5\u52A0\u8F7D\u81EA\u52A8\u5316\u4EFB\u52A1\uFF1A",
        schedules.error
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm",
          style: { marginLeft: "auto" },
          onClick: () => void clientStore.refreshSchedules(),
          children: "\u91CD\u8BD5"
        }
      )
    ] }),
    feedback && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ap-inline-notice", children: feedback }),
    schedules.loading && schedules.items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ap-auto-empty", children: "\u6B63\u5728\u52A0\u8F7D\u81EA\u52A8\u5316\u4EFB\u52A1\u2026" }) : filtered.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-auto-empty", children: [
      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { children: query.trim() ? "\u6CA1\u6709\u5339\u914D\u7684\u81EA\u52A8\u5316\u4EFB\u52A1" : statusFilter === "active" ? "\u6CA1\u6709\u5DF2\u5F00\u542F\u7684\u81EA\u52A8\u5316\u4EFB\u52A1" : statusFilter === "paused" ? "\u6CA1\u6709\u5DF2\u6682\u505C\u7684\u81EA\u52A8\u5316\u4EFB\u52A1" : statusFilter === "ended" ? "\u6CA1\u6709\u5DF2\u7ED3\u675F\u7684\u81EA\u52A8\u5316\u4EFB\u52A1" : "\u8FD8\u6CA1\u6709\u81EA\u52A8\u5316\u4EFB\u52A1\uFF0C\u5728\u4F1A\u8BDD\u4E2D\u6216\u770B\u677F\u521B\u5EFA\u7684\u5B9A\u65F6\u4EFB\u52A1\u4F1A\u663E\u793A\u5728\u8FD9\u91CC" }),
      schedules.available && !query.trim() && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-primary",
          onClick: () => clientStore.setCreateModalOpen(true, "once"),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PlusIcon, { size: 13 }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: "\u65B0\u5EFA\u81EA\u52A8\u5316\u4EFB\u52A1" })
          ]
        }
      )
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ap-auto-list", role: "list", "aria-label": "\u81EA\u52A8\u5316\u4EFB\u52A1\u5217\u8868", children: filtered.map((item) => {
      const oneShot = isOneShotSchedule(item);
      const ruleLabel = formatScheduleRule(item);
      const nextLabel = item.status === "active" ? `\u4E0B\u6B21\u8BA1\u5212\u65F6\u95F4\uFF1A${formatRelativeScheduleTime(item.scheduledAt)}` : item.status === "paused" ? "\u5DF2\u6682\u505C" : "\u5DF2\u7ED3\u675F";
      const sessionId = resolveSessionId(item);
      const isBusy = busyId === item.id;
      return /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
        "div",
        {
          role: "listitem",
          className: "ap-auto-row",
          "data-automation-item": item.id,
          onClick: () => clientStore.openScheduleDrawer(item.id),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("div", { className: "ap-auto-tile", children: oneShot ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ClockIcon, { size: 16 }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(RepeatIcon, { size: 16 }) }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-auto-body", children: [
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-auto-title-line", children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ap-auto-title", children: item.title }),
                item.executionActive && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ap-status-chip ap-status-running", children: "\u6267\u884C\u4E2D" }),
                item.linkedTaskId ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ap-status-chip ap-status-source", children: "\u5DF2\u7ED1\u5B9A\u770B\u677F" }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { className: "ap-status-chip", children: "\u539F\u751F\u5B9A\u65F6" }),
                item.cwd && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("span", { className: "ap-pill", title: item.cwd, children: [
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(FolderIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: shortPath(item.cwd) })
                ] })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-auto-sub", children: [
                ruleLabel,
                " \xB7 ",
                nextLabel
              ] })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)("div", { className: "ap-auto-actions", onClick: (e) => e.stopPropagation(), children: [
              !item.linkedTaskId && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-ghost",
                  disabled: isBusy,
                  onClick: () => void runRowAction(item.id, async () => {
                    await clientStore.adoptSchedule(item.id);
                  }, `\u5DF2\u5C06\u300C${item.title}\u300D\u7EB3\u5165\u770B\u677F`),
                  children: "\u7EB3\u5165\u770B\u677F"
                }
              ),
              item.status !== "ended" && /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(import_jsx_runtime3.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm ap-btn-ghost",
                    disabled: isBusy || Boolean(item.executionActive),
                    title: "\u7ACB\u5373\u6267\u884C",
                    onClick: () => void runRowAction(
                      item.id,
                      () => clientStore.runScheduleNow(item.id),
                      `\u5DF2\u89E6\u53D1\u300C${item.title}\u300D\u7ACB\u5373\u6267\u884C`
                    ),
                    children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PlayIcon, { size: 12 })
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime3.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm ap-btn-ghost",
                    disabled: isBusy,
                    title: item.status === "paused" ? "\u6062\u590D\u4EFB\u52A1" : "\u6682\u505C\u4EFB\u52A1",
                    onClick: () => void runRowAction(
                      item.id,
                      () => clientStore.toggleScheduleActive(item.id, item.status === "paused", item.updatedAt),
                      item.status === "paused" ? "\u5DF2\u6062\u590D\u4EFB\u52A1" : "\u5DF2\u6682\u505C\u4EFB\u52A1"
                    ),
                    children: [
                      item.status === "paused" ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PlayIcon, { size: 12 }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(PauseIcon, { size: 12 }),
                      /* @__PURE__ */ (0, import_jsx_runtime3.jsx)("span", { children: item.status === "paused" ? "\u6062\u590D" : "\u6682\u505C" })
                    ]
                  }
                )
              ] }),
              sessionId && /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-ghost",
                  title: "\u67E5\u770B\u4F1A\u8BDD",
                  onClick: () => openSession(sessionId),
                  children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(ExternalLinkIcon, { size: 12 })
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-danger",
                  disabled: isBusy,
                  title: "\u5220\u9664\u4EFB\u52A1",
                  onClick: () => {
                    if (!window.confirm(`\u786E\u5B9A\u5220\u9664\u81EA\u52A8\u5316\u4EFB\u52A1\u300C${item.title}\u300D\u5417\uFF1F`)) return;
                    void runRowAction(item.id, () => clientStore.deleteSchedule(item.id, item.updatedAt));
                  },
                  children: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(TrashIcon, { size: 12 })
                }
              )
            ] })
          ]
        },
        item.id
      );
    }) })
  ] }) });
}

// src/client/components/KanbanBoard.tsx
var import_react5 = require("react");

// src/client/components/TaskCard.tsx
var import_react4 = require("react");
var import_jsx_runtime4 = require("react/jsx-runtime");
function TaskCard({
  task,
  compact = false,
  openSession
}) {
  const [snoozeOpen, setSnoozeOpen] = (0, import_react4.useState)(false);
  const [snoozeAction, setSnoozeAction] = (0, import_react4.useState)("notify");
  const [busy, setBusy] = (0, import_react4.useState)(false);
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
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
    "article",
    {
      className: `ap-card${task.lastError ? " ap-card-error" : ""}${task.column === "needs_you" ? " ap-card-needs" : ""}`,
      "data-task-id": task.id,
      onClick: () => clientStore.openTaskDrawer(task.id),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-card-top", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "ap-card-title", children: task.title }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: `ap-status-chip ap-status-${task.column}`, children: formatTaskStatusLabel(task) })
        ] }),
        task.summary && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-card-summary", children: task.summary }),
        task.ask && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-card-ask", children: task.ask }),
        task.lastError && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-card-error-text", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(AlertIcon, { size: 12 }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: task.lastError })
        ] }),
        !compact && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-pills", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill", title: task.cwd, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FolderIcon, { size: 11 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: shortPath(task.cwd) })
          ] }),
          task.schedule?.mode === "recurring" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill ap-pill-accent", title: task.schedule.nextRunAt ? `\u4E0B\u6B21\uFF1A${formatCompactTime(task.schedule.nextRunAt)}` : void 0, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RepeatIcon, { size: 11 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: task.schedule.summary || "\u5468\u671F\u6267\u884C" })
          ] }),
          task.snoozedUntil && task.column === "later" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill", children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ClockIcon, { size: 11 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: formatCompactTime(task.snoozedUntil) })
          ] }),
          task.priority ? /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill", children: [
            "P",
            task.priority
          ] }) : null,
          task.model && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "ap-pill", children: formatModelLabel(task.model) })
        ] }),
        task.options && task.options.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-pills", style: { paddingTop: 2 }, onClick: (e) => e.stopPropagation(), children: task.options.map((opt) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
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
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-card-actions", onClick: (e) => e.stopPropagation(), children: [
          task.column === "triage" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-primary",
                disabled: busy,
                onClick: () => void runAction(() => clientStore.wakeTaskNow(task.id)),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PlayIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u5F00\u59CB\u6267\u884C" })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                disabled: busy,
                title: "\u8BF7\u603B\u7BA1\u534F\u52A9\u7EC6\u5316\u9700\u6C42\u4E0E\u9A8C\u6536\u6807\u51C6",
                onClick: () => void runAction(() => clientStore.triageAssistTask(task, "specify")),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(SparklesIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u603B\u7BA1\u7EC6\u5316" })
                ]
              }
            )
          ] }),
          task.column === "later" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-primary",
              disabled: busy,
              onClick: () => void runAction(() => clientStore.wakeTaskNow(task.id)),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(PlayIcon, { size: 11 }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u7ACB\u5373\u63A8\u8FDB" })
              ]
            }
          ),
          task.column !== "triage" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              onClick: () => openSession(task.sessionId),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ExternalLinkIcon, { size: 11 }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u4F1A\u8BDD" })
              ]
            }
          ),
          task.column === "needs_you" && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                disabled: busy,
                onClick: () => void runAction(() => clientStore.completeTaskWithUndo(task)),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(CheckIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: isRecurring ? "\u672C\u6B21\u5DF2\u9605" : "\u5B8C\u6210" })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                disabled: busy,
                onClick: () => setSnoozeOpen((v) => !v),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ClockIcon, { size: 11 }),
                  /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u63A8\u8FDF" })
                ]
              }
            )
          ] }),
          task.lastError && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-danger",
              disabled: busy,
              onClick: () => void runAction(() => clientStore.retryTask(task.id)),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(RefreshIcon, { size: 11 }),
                /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u91CD\u8BD5" })
              ]
            }
          ),
          task.column === "done" && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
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
        snoozeOpen && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-snooze-box", onClick: (e) => e.stopPropagation(), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-pills", children: [
            ["2h", "2 \u5C0F\u65F6\u540E"],
            ["tomorrow9", "\u660E\u65E9 09:00"],
            ["nextMon9", "\u4E0B\u5468\u4E00"]
          ].map(([preset, lbl]) => /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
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
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-check-label", style: { fontSize: 11, justifyContent: "space-between" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u5230\u70B9\u81EA\u52A8\u62C9\u8D77\u5B50\u4F1A\u8BDD\u6267\u884C" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
              DshSwitch,
              {
                checked: snoozeAction === "wake_worker",
                onChange: (checked) => setSnoozeAction(checked ? "wake_worker" : "notify"),
                ariaLabel: "\u5230\u70B9\u81EA\u52A8\u62C9\u8D77\u5B50\u4F1A\u8BDD\u6267\u884C"
              }
            )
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
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("article", { className: "ap-card ap-card-native", "data-native-session": item.sessionId, children: [
    /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-card-top", children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "ap-card-title", children: item.title }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "ap-status-chip ap-status-needs_you", children: "\u539F\u751F\u4F1A\u8BDD" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-card-summary", children: nativePendingLabel(item.kind) }),
    item.cwd && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-pills", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill", title: item.cwd, children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FolderIcon, { size: 11 }),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: shortPath(item.cwd) })
    ] }) }),
    /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-card-actions", children: /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
      "button",
      {
        type: "button",
        className: "ap-btn ap-btn-sm ap-btn-primary",
        onClick: () => openSession(item.sessionId),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ExternalLinkIcon, { size: 11 }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: "\u524D\u5F80\u6279\u51C6 / \u56DE\u590D" })
        ]
      }
    ) })
  ] });
}
function NativeScheduleCard({ schedule, openSession }) {
  const { item, cwd, sessionId } = schedule;
  const [busy, setBusy] = (0, import_react4.useState)(false);
  const [error, setError] = (0, import_react4.useState)("");
  const paused = item.status === "paused";
  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(
    "article",
    {
      className: "ap-card ap-card-native",
      "data-native-schedule": item.id,
      onClick: () => clientStore.openScheduleDrawer(item.id),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-card-top", children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "ap-card-title", children: item.title }),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { style: { display: "inline-flex", alignItems: "center", gap: 4, flexShrink: 0 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: "ap-status-chip ap-status-source", children: "\u539F\u751F\u5B9A\u65F6" }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { className: `ap-status-chip${item.executionActive ? " ap-status-running" : ""}`, children: item.executionActive ? "\u8FD0\u884C\u4E2D" : paused ? "\u5DF2\u6682\u505C" : "\u5DF2\u6392\u671F" })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-card-summary", children: [
          formatScheduleRule(item),
          item.prompt && item.prompt !== item.title ? ` \xB7 ${item.prompt}` : ""
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-pills", children: [
          !paused && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill", title: item.scheduledAt, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(ClockIcon, { size: 11 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: formatRelativeScheduleTime(item.scheduledAt) })
          ] }),
          cwd && /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("span", { className: "ap-pill", title: cwd, children: [
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(FolderIcon, { size: 11 }),
            /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("span", { children: shortPath(cwd) })
          ] })
        ] }),
        error && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)("div", { className: "ap-card-error-text", role: "alert", children: error }),
        /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)("div", { className: "ap-card-actions", onClick: (e) => e.stopPropagation(), children: [
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-primary",
              disabled: busy,
              onClick: () => void run(async () => {
                await clientStore.adoptSchedule(item.id);
              }),
              children: "\u7EB3\u5165\u770B\u677F"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              disabled: busy || item.executionActive,
              onClick: () => void run(() => clientStore.runScheduleNow(item.id)),
              children: "\u7ACB\u5373\u8FD0\u884C"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              disabled: busy,
              onClick: () => void run(() => clientStore.toggleScheduleActive(item.id, paused, item.updatedAt)),
              children: paused ? "\u6062\u590D" : "\u6682\u505C"
            }
          ),
          sessionId && /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              onClick: () => openSession(sessionId),
              children: "\u4F1A\u8BDD"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-danger",
              disabled: busy,
              onClick: () => {
                if (window.confirm(`\u5220\u9664\u65E5\u7A0B\u300C${item.title}\u300D\uFF1F`)) {
                  void run(() => clientStore.deleteSchedule(item.id, item.updatedAt));
                }
              },
              children: "\u5220\u9664"
            }
          )
        ] })
      ]
    }
  );
}

// src/client/components/KanbanBoard.tsx
var import_jsx_runtime5 = require("react/jsx-runtime");
function KanbanBoard({
  sessions,
  nativePending,
  openSession
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const selectedWorkspace = useAutopilotStore((s) => s.selectedWorkspace);
  const searchQuery = useAutopilotStore((s) => s.searchQuery);
  const nudging = useAutopilotStore((s) => s.nudging);
  const [captureText, setCaptureText] = (0, import_react5.useState)("");
  const [sending, setSending] = (0, import_react5.useState)(false);
  const [captureError, setCaptureError] = (0, import_react5.useState)(null);
  const [nudgeFeedback, setNudgeFeedback] = (0, import_react5.useState)(null);
  const allTasks = snapshot?.tasks ?? [];
  const settings = snapshot?.settings;
  const autoSelectWorkspace = settings?.autoSelectWorkspace !== false;
  const schedules = (0, import_react5.useMemo)(() => snapshot ? projectNativeSchedules(snapshot, sessions) : [], [snapshot, sessions]);
  const filteredSchedules = (0, import_react5.useMemo)(
    () => filterNativeSchedules(schedules, selectedWorkspace, searchQuery),
    [schedules, selectedWorkspace, searchQuery]
  );
  const workspaceOptions = (0, import_react5.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    const add = (path, title, count = 0) => {
      if (!path?.trim()) return;
      if (!map.has(path)) {
        map.set(path, {
          path,
          label: title && title !== path ? `${title} (${shortPath(path)})` : shortPath(path),
          count
        });
      } else {
        map.get(path).count += count;
      }
    };
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    if (settings?.defaultCwd) add(settings.defaultCwd);
    for (const { cwd } of schedules) add(cwd, void 0, 1);
    for (const task of allTasks) add(task.cwd, void 0, task.column === "done" ? 0 : 1);
    return [...map.values()];
  }, [snapshot, catalog, settings, allTasks, schedules]);
  const workspaceSelectOptions = (0, import_react5.useMemo)(() => {
    const activeTotal = allTasks.filter((t) => t.column !== "done").length + schedules.length;
    return [
      { value: "all", label: `\u5168\u90E8\u5DE5\u4F5C\u533A (${activeTotal})` },
      ...workspaceOptions.map((ws) => ({
        value: ws.path,
        label: `${ws.label} (${ws.count})`,
        description: ws.path
      }))
    ];
  }, [allTasks, schedules.length, workspaceOptions]);
  const filteredTasks = (0, import_react5.useMemo)(
    () => filterTasksForBoard(allTasks, selectedWorkspace, searchQuery),
    [allTasks, selectedWorkspace, searchQuery]
  );
  const filteredNative = (0, import_react5.useMemo)(() => {
    const ws = selectedWorkspace !== "all" ? selectedWorkspace : "";
    const q = searchQuery.trim().toLowerCase();
    return nativePending.filter((item) => {
      if (ws && item.cwd && item.cwd !== ws) return false;
      if (!q) return true;
      return item.title.toLowerCase().includes(q) || (item.cwd?.toLowerCase().includes(q) ?? false);
    });
  }, [nativePending, selectedWorkspace, searchQuery]);
  const columns = (0, import_react5.useMemo)(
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
  return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-board-shell", children: [
    /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-hero-wrap", children: [
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-hero-composer", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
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
        /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ap-hero-hint", title: "\u5DE5\u4F5C\u533A\u8DEF\u7531\u6A21\u5F0F", children: autoSelectWorkspace ? "\u81EA\u52A8\u9009\u533A" : shortPath(settings?.defaultCwd || "~") }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-primary",
            disabled: sending || !captureText.trim(),
            onClick: () => void handleSendToMaster(),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(SendIcon, { size: 13 }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: sending ? "\u53D1\u9001\u4E2D\u2026" : "\u53D1\u7ED9\u603B\u7BA1" })
            ]
          }
        )
      ] }),
      captureError && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-card-error-text", children: captureError }),
      /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-control-bar", children: [
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-control-group", children: [
          /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
            DshSelect,
            {
              variant: "subtle",
              ariaLabel: "\u6309\u5DE5\u4F5C\u533A\u7B5B\u9009\u770B\u677F",
              leadingIcon: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(FolderIcon, { size: 13 }),
              value: selectedWorkspace,
              options: workspaceSelectOptions,
              onChange: (val) => clientStore.setSelectedWorkspace(val)
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-search-wrap", children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(SearchIcon, { size: 13 }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              "input",
              {
                className: "ap-search-input",
                placeholder: "\u7B5B\u9009\u6807\u9898\u3001\u6458\u8981\u6216\u8DEF\u5F84\u2026",
                value: searchQuery,
                onChange: (e) => clientStore.setSearchQuery(e.target.value)
              }
            ),
            searchQuery && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
              "button",
              {
                type: "button",
                className: "ap-icon-btn",
                "aria-label": "\u6E05\u7A7A\u641C\u7D22",
                onClick: () => clientStore.setSearchQuery(""),
                children: /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(XIcon, { size: 12 })
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-control-group", children: [
          nudgeFeedback && /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ap-inline-hint", children: nudgeFeedback }),
          /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-ghost ap-btn-sm",
              disabled: nudging,
              title: "\u7ACB\u5373\u8FD0\u884C\u4E00\u6B21\u5B88\u95E8\u5458\u5FC3\u8DF3\u68C0\u67E5\uFF08\u5524\u9192\u5230\u671F\u63A8\u8FDF\u4E0E\u8DDF\u8FDB\uFF09",
              onClick: () => void handleNudge(),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(RefreshIcon, { size: 13 }),
                /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { children: nudging ? "\u5DE1\u68C0\u4E2D\u2026" : "\u7ACB\u5373\u5DE1\u68C0" })
              ]
            }
          )
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("div", { className: "ap-kanban", children: columns.map((col) => {
      const nativeSchedules = filteredSchedules.filter(({ item }) => col.key === (item.executionActive ? "running" : "later"));
      const total = col.items.length + col.native.length + nativeSchedules.length;
      const collapsed = total === 0;
      return /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(
        "section",
        {
          className: `ap-col ${collapsed ? "collapsed" : "expanded"}`,
          "data-column": col.key,
          "data-collapsed": collapsed ? "true" : "false",
          title: collapsed ? `${col.title}\uFF08\u7A7A\u5217\u81EA\u52A8\u6298\u53E0\uFF09` : void 0,
          "aria-label": `${col.title} (${total})`,
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("header", { className: "ap-col-head", children: [
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: `ap-dot ${col.dotClass}` }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ap-col-title", children: col.title }),
              /* @__PURE__ */ (0, import_jsx_runtime5.jsx)("span", { className: "ap-col-count", children: total })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)("div", { className: "ap-col-body", children: [
              col.items.map((t) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(TaskCard, { task: t, openSession }, t.id)),
              nativeSchedules.map((schedule) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(NativeScheduleCard, { schedule, openSession }, schedule.item.id)),
              col.native.map((n) => /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(NativePendingCard, { item: n, openSession }, n.sessionId))
            ] })
          ]
        },
        col.key
      );
    }) })
  ] });
}

// src/client/components/MemoryHub.tsx
var import_react7 = require("react");

// src/client/components/MemoryContextPanel.tsx
var import_react6 = require("react");
var import_jsx_runtime6 = require("react/jsx-runtime");
var ROLE_OPTIONS = [
  { value: "master", label: "\u603B\u7BA1" },
  { value: "worker", label: "Worker" }
];
function MemoryContextPanel() {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const [open, setOpen] = (0, import_react6.useState)(false);
  const [role, setRole] = (0, import_react6.useState)("master");
  const [selectedCwd, setSelectedCwd] = (0, import_react6.useState)("");
  const [preview, setPreview] = (0, import_react6.useState)(null);
  const [error, setError] = (0, import_react6.useState)("");
  const [revision, setRevision] = (0, import_react6.useState)(0);
  const workspaces = (0, import_react6.useMemo)(() => {
    const set = /* @__PURE__ */ new Set([
      ...(snapshot?.workspaces ?? []).map((w) => w.path),
      ...(snapshot?.tasks ?? []).map((t) => t.cwd),
      ...snapshot?.defaultCwd ? [snapshot.defaultCwd] : []
    ]);
    return [...set].filter(Boolean);
  }, [snapshot?.workspaces, snapshot?.tasks, snapshot?.defaultCwd]);
  const cwd = workspaces.includes(selectedCwd) ? selectedCwd : workspaces[0] || "";
  const workspaceOptions = (0, import_react6.useMemo)(
    () => workspaces.map((path) => ({ value: path, label: shortPath(path), description: path })),
    [workspaces]
  );
  (0, import_react6.useEffect)(() => {
    if (!open || role === "worker" && !cwd) return;
    let current = true;
    setPreview(null);
    setError("");
    fetchContextPreview(role, cwd).then(
      (result) => {
        if (current) setPreview(result);
      },
      (reason) => {
        if (current) setError(reason.message);
      }
    );
    return () => {
      current = false;
    };
  }, [open, role, cwd, revision]);
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("section", { className: "ap-section", children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ap-section-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { style: { fontSize: 13.5, fontWeight: 500 }, children: "\u4E0A\u4E0B\u6587\u5B9E\u65F6\u9884\u89C8" }),
      /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm ap-btn-ghost",
          "aria-expanded": open,
          onClick: () => setOpen(!open),
          children: open ? "\u6536\u8D77\u9884\u89C8" : "\u5C55\u5F00\u9884\u89C8"
        }
      )
    ] }),
    open && /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "ap-toolbar-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          DshSelect,
          {
            variant: "subtle",
            ariaLabel: "\u9884\u89C8\u89D2\u8272",
            value: role,
            options: ROLE_OPTIONS,
            onChange: (val) => setRole(val === "worker" ? "worker" : "master")
          }
        ),
        role === "worker" && /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          DshSelect,
          {
            variant: "subtle",
            searchable: true,
            ariaLabel: "\u9884\u89C8\u5DE5\u4F5C\u533A",
            value: cwd,
            options: workspaceOptions,
            onChange: setSelectedCwd
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime6.jsx)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm",
            onClick: () => setRevision((n) => n + 1),
            children: "\u5237\u65B0\u9884\u89C8"
          }
        )
      ] }),
      role === "worker" && !cwd ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ap-empty-hint", children: "\u6682\u65E0\u5DE5\u4F5C\u533A" }) : error ? /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ap-card-error-text", role: "alert", children: error }) : preview ? /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)(import_jsx_runtime6.Fragment, { children: [
        /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("span", { className: "ap-pill", style: { alignSelf: "flex-start" }, children: [
          "\u4F30\u7B97 ",
          preview.estimatedTokens,
          " tokens"
        ] }),
        preview.sections.map((section, index) => /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 5 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("strong", { style: { fontSize: 12.5, fontWeight: 500 }, children: section.title }),
          /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("pre", { className: "ap-preview-box", children: section.content })
        ] }, index))
      ] }) : /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { className: "ap-empty-hint", children: "\u6B63\u5728\u751F\u6210\u9884\u89C8\u2026" })
    ] })
  ] });
}

// src/client/components/MemoryHub.tsx
var import_jsx_runtime7 = require("react/jsx-runtime");
var PROTECTED_FILES = /* @__PURE__ */ new Set([
  "long_term/global/persona.md",
  "long_term/global/user_profile.md",
  "long_term/global/proactive_policy.md",
  "runtime/orchestrator/dispatch_state.md"
]);
var TRACK_OPTIONS = [
  { value: "all", label: "\u5168\u90E8\u8F68\u9053" },
  { value: "long_term", label: "\u957F\u671F B (long_term)" },
  { value: "runtime", label: "\u8FD0\u884C A (runtime)" }
];
var PROPOSAL_ACTION_OPTIONS = [
  { value: "append", label: "\u8FFD\u52A0 (append)" },
  { value: "replace_section", label: "\u66FF\u6362\u8282" },
  { value: "new_file", label: "\u65B0\u5EFA / \u8986\u76D6\u6587\u4EF6" }
];
function formatShortTime(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
var ProposalCardRow = (0, import_react7.memo)(function ProposalCardRow2({
  card,
  onError,
  onApproved,
  onRejected
}) {
  const [content, setContent] = (0, import_react7.useState)(card.content);
  const [target, setTarget] = (0, import_react7.useState)(card.suggestedTarget);
  const [section, setSection] = (0, import_react7.useState)(card.suggestedSection ?? "");
  const [action, setAction] = (0, import_react7.useState)(card.action);
  const [showEvidence, setShowEvidence] = (0, import_react7.useState)(false);
  const [busy, setBusy] = (0, import_react7.useState)(false);
  (0, import_react7.useEffect)(() => {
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
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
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
    } catch (err) {
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-mem-card", "data-proposal-id": card.candidateId, children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 11.5, opacity: 0.78, flexWrap: "wrap" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: card.candidateId }),
        " \xB7 \u6765\u6E90\uFF1A",
        card.sourceSession
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: formatShortTime(card.createdAt) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      "textarea",
      {
        className: "ap-textarea",
        rows: 2,
        value: content,
        onChange: (e) => setContent(e.target.value)
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "grid", gridTemplateColumns: "minmax(200px, 2fr) minmax(120px, 1fr) 150px", gap: 6, alignItems: "center" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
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
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        "input",
        {
          className: "ap-input",
          placeholder: "\u53EF\u9009\u7AE0\u8282\uFF08\u5982 ## \u7F13\u5B58\u7B56\u7565\uFF09",
          value: section,
          onChange: (e) => setSection(e.target.value),
          style: { fontSize: 12 }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        DshSelect,
        {
          variant: "subtle",
          align: "end",
          ariaLabel: "\u63D0\u6848\u5199\u5165\u65B9\u5F0F",
          value: action,
          options: PROPOSAL_ACTION_OPTIONS,
          onChange: (val) => setAction(val)
        }
      )
    ] }),
    card.evidence && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm ap-btn-ghost",
          onClick: () => setShowEvidence((v) => !v),
          children: showEvidence ? "\u6536\u8D77\u539F\u6587\u4F9D\u636E" : "\u67E5\u770B\u539F\u6587\u4F9D\u636E"
        }
      ),
      showEvidence && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("pre", { className: "ap-preview-box", style: { marginTop: 6, maxHeight: 110 }, children: card.evidence })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm ap-btn-primary",
          disabled: busy || !content.trim() || !target.trim(),
          onClick: () => void handleApprove(),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(CheckIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: "\u6279\u51C6\u5165\u5E93\u5E76 Commit" })
          ]
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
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
});
var MemoryFileTree = (0, import_react7.memo)(function MemoryFileTree2({
  groups,
  selectedPath,
  workspaceTitleMap,
  onSelect
}) {
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-md-tree", "data-md-index": "", children: groups.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-empty-hint", style: { padding: "12px 6px" }, children: "\u5F53\u524D\u7B5B\u9009\u6761\u4EF6\u4E0B\u65E0\u5339\u914D\u6587\u4EF6\u3002" }) : groups.map(([key, entries]) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("details", { open: true, children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("summary", { className: "ap-md-group-label", children: [
      workspaceTitleMap.get(key) || key,
      " (",
      entries.length,
      ")"
    ] }),
    entries.map((f) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
      "button",
      {
        type: "button",
        title: f.summary,
        className: `ap-md-item${selectedPath === f.relPath ? " active" : ""}`,
        onClick: () => onSelect(f.relPath),
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, width: "100%" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { style: { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 500 }, children: f.title }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-pill", style: { fontSize: 10.5, padding: "0 5px", flexShrink: 0 }, children: f.track === "long_term" ? "\u957F\u671F B" : "\u8FD0\u884C A" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-md-path", children: f.relPath })
        ]
      },
      f.relPath
    ))
  ] }, key)) });
});
var MemoryEditorPane = (0, import_react7.memo)(function MemoryEditorPane2({
  selectedPath,
  activeEntry,
  reloadNonce,
  gitHistory,
  showGitHistory,
  loadingGit,
  onSelectPath,
  onStatusMsg,
  onReloadLibrary,
  onRevertCommit
}) {
  const [editorContent, setEditorContent] = (0, import_react7.useState)("");
  const [originalContent, setOriginalContent] = (0, import_react7.useState)("");
  const [selectedAbsPath, setSelectedAbsPath] = (0, import_react7.useState)("");
  const [loadingFile, setLoadingFile] = (0, import_react7.useState)(false);
  const [savingFile, setSavingFile] = (0, import_react7.useState)(false);
  const [renamePath, setRenamePath] = (0, import_react7.useState)(null);
  const [commitDiff, setCommitDiff] = (0, import_react7.useState)(null);
  const [busy, setBusy] = (0, import_react7.useState)(false);
  (0, import_react7.useEffect)(() => {
    if (!selectedPath) {
      setEditorContent("");
      setOriginalContent("");
      setSelectedAbsPath("");
      return;
    }
    let cancelled = false;
    setRenamePath(null);
    setSelectedAbsPath("");
    setEditorContent("");
    setOriginalContent("");
    setLoadingFile(true);
    readMemoryFile(selectedPath).then((res) => {
      if (cancelled) return;
      setEditorContent(res.content);
      setOriginalContent(res.content);
      setSelectedAbsPath(res.absPath);
    }).catch((err) => {
      if (cancelled) return;
      onStatusMsg(`\u8BFB\u53D6\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    }).finally(() => {
      if (!cancelled) setLoadingFile(false);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedPath, reloadNonce, onStatusMsg]);
  const isDirty = editorContent !== originalContent;
  const handleSaveFile = async () => {
    if (!selectedPath || savingFile) return;
    setSavingFile(true);
    onStatusMsg(null);
    try {
      const res = await clientStore.saveMemoryMarkdown(selectedPath, editorContent);
      setOriginalContent(editorContent);
      onStatusMsg(
        `\u5DF2\u4FDD\u5B58 ${res.relPath}${res.commitHash ? `\uFF08long_term \u81EA\u52A8 Git Commit: ${res.commitHash}\uFF09` : ""}\uFF0Cfilememo \u7F13\u5B58\u5DF2\u5373\u65F6\u5237\u65B0`
      );
    } catch (err) {
      onStatusMsg(`\u4FDD\u5B58\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSavingFile(false);
    }
  };
  const handleCopyPath = async () => {
    try {
      await navigator.clipboard.writeText(selectedAbsPath);
      onStatusMsg(`\u5DF2\u590D\u5236\u672C\u673A\u8DEF\u5F84\uFF1A${selectedAbsPath}`);
    } catch (err) {
      onStatusMsg(`\u590D\u5236\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    }
  };
  const handleDeleteFile = async () => {
    if (!window.confirm(`\u786E\u5B9A\u5220\u9664\u8BB0\u5FC6\u6587\u4EF6\u300C${selectedPath}\u300D\u5417\uFF1F`)) return;
    setBusy(true);
    try {
      await deleteMemoryFile(selectedPath);
      await onReloadLibrary();
      onSelectPath("");
      onStatusMsg(`\u5DF2\u5220\u9664 ${selectedPath}`);
    } catch (err) {
      onStatusMsg(`\u5220\u9664\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };
  const handleRenameSubmit = async (e) => {
    e.preventDefault();
    if (!renamePath?.trim() || busy) return;
    setBusy(true);
    try {
      const to = renamePath.trim();
      const file = await renameMemoryFile(selectedPath, to);
      onSelectPath(file.relPath);
      setRenamePath(null);
      await onReloadLibrary();
      onStatusMsg(`\u5DF2\u91CD\u547D\u540D\u4E3A ${to}`);
    } catch (err) {
      onStatusMsg(`\u91CD\u547D\u540D\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 10 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 2 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { style: { fontSize: 13.5, fontWeight: 500 }, children: selectedPath || "\u8BF7\u4ECE\u5DE6\u4FA7\u9009\u62E9\u4E00\u4EFD .md \u8BB0\u5FC6\u6587\u4EF6" }),
        activeEntry && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { style: { fontSize: 11.5, color: "var(--dsw-alias-label-tertiary, gray)" }, children: [
          activeEntry.track === "long_term" ? "\u957F\u671F\u8BB0\u5FC6 \xB7 \u4FDD\u5B58\u81EA\u52A8 Git Commit" : "\u8FD0\u884C\u6001\u9762\u677F \xB7 \u4E0D\u5165 Git",
          " \xB7 \u66F4\u65B0\u4E8E",
          " ",
          formatShortTime(activeEntry.updatedAt)
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            disabled: !activeEntry || PROTECTED_FILES.has(selectedPath) || isDirty || busy || savingFile,
            onClick: () => setRenamePath(selectedPath),
            children: "\u91CD\u547D\u540D"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-danger",
            disabled: !activeEntry || PROTECTED_FILES.has(selectedPath) || isDirty || busy || savingFile,
            onClick: () => void handleDeleteFile(),
            children: "\u5220\u9664\u6587\u4EF6"
          }
        ),
        selectedAbsPath && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", onClick: () => void handleCopyPath(), children: "\u590D\u5236\u8DEF\u5F84" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            disabled: !isDirty || savingFile,
            onClick: () => setEditorContent(originalContent),
            children: "\u8FD8\u539F"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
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
    renamePath !== null && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("form", { className: "ap-toolbar-row", onSubmit: (e) => void handleRenameSubmit(e), children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        "input",
        {
          className: "ap-input",
          style: { flex: 1 },
          "aria-label": "\u65B0\u6587\u4EF6\u8DEF\u5F84",
          value: renamePath,
          onChange: (e) => setRenamePath(e.target.value)
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        "button",
        {
          type: "submit",
          className: "ap-btn ap-btn-sm ap-btn-primary",
          disabled: busy || !renamePath.trim() || renamePath.trim() === selectedPath,
          children: "\u5E94\u7528\u91CD\u547D\u540D"
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", onClick: () => setRenamePath(null), children: "\u53D6\u6D88" })
    ] }),
    loadingFile ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-placeholder-box", style: { margin: 0 }, children: "\u6B63\u5728\u52A0\u8F7D\u6587\u4EF6\u5185\u5BB9\u2026" }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
      "textarea",
      {
        className: "ap-textarea ap-md-editor",
        value: editorContent,
        disabled: !selectedAbsPath || savingFile || busy,
        onChange: (e) => setEditorContent(e.target.value),
        placeholder: "\u5728\u6B64\u76F4\u63A5\u67E5\u770B\u6216\u7F16\u8F91 Markdown \u8BB0\u5FC6\u5185\u5BB9\u2026"
      }
    ),
    showGitHistory && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-mem-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { style: { fontSize: 12.5, fontWeight: 500 }, children: "long_term/ \u6700\u8FD1 Git \u7248\u672C\u8BB0\u5F55" }),
      loadingGit ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-empty-hint", children: "\u6B63\u5728\u52A0\u8F7D Git \u5386\u53F2\u2026" }) : gitHistory.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-empty-hint", children: "\u6682\u65E0\u63D0\u4EA4\u8BB0\u5F55\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-git-list", children: gitHistory.map((c) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-mem-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-toolbar-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("code", { children: c.hash }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: formatShortTime(c.date) }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: c.message })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-toolbar-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              disabled: busy,
              onClick: () => {
                if (commitDiff?.hash === c.hash) {
                  setCommitDiff(null);
                  return;
                }
                setBusy(true);
                getCommitDiff(c.hash).then(({ diff }) => setCommitDiff({ hash: c.hash, diff })).catch((err) => onStatusMsg(err instanceof Error ? err.message : String(err))).finally(() => setBusy(false));
              },
              children: commitDiff?.hash === c.hash ? "\u6536\u8D77\u63D0\u4EA4 Diff" : "\u67E5\u770B\u63D0\u4EA4 Diff"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              disabled: isDirty || busy || savingFile,
              onClick: () => onRevertCommit(c.hash),
              children: "\u56DE\u9000\u6574\u4E2A\u957F\u671F\u5E93"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              disabled: isDirty || busy || savingFile || activeEntry?.track !== "long_term",
              onClick: () => onRevertCommit(c.hash, selectedPath),
              children: "\u56DE\u9000\u5F53\u524D\u6587\u4EF6"
            }
          )
        ] }),
        commitDiff?.hash === c.hash && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("pre", { className: "ap-preview-box", children: commitDiff.diff })
      ] }, c.hash)) })
    ] })
  ] });
});
function MemoryHub() {
  const memoryLibrary = useAutopilotStore((s) => s.memoryLibrary);
  const pendingMemoryFile = useAutopilotStore((s) => s.pendingMemoryFile);
  const [selectedPath, setSelectedPath] = (0, import_react7.useState)("");
  const [fileReloadNonce, setFileReloadNonce] = (0, import_react7.useState)(0);
  const [showGitHistory, setShowGitHistory] = (0, import_react7.useState)(false);
  const [loadingGit, setLoadingGit] = (0, import_react7.useState)(false);
  const [archiveOpen, setArchiveOpen] = (0, import_react7.useState)(false);
  const [tidyReport, setTidyReport] = (0, import_react7.useState)(null);
  const [filterTrack, setFilterTrack] = (0, import_react7.useState)("all");
  const [filterWorkspace, setFilterWorkspace] = (0, import_react7.useState)("");
  const [queryText, setQueryText] = (0, import_react7.useState)("");
  const [searchHits, setSearchHits] = (0, import_react7.useState)(null);
  const [searching, setSearching] = (0, import_react7.useState)(false);
  const [newCandText, setNewCandText] = (0, import_react7.useState)("");
  const [actionBusy, setActionBusy] = (0, import_react7.useState)(false);
  const [showAuditDiff, setShowAuditDiff] = (0, import_react7.useState)(false);
  const [statusMsg, setStatusMsg] = (0, import_react7.useState)(null);
  (0, import_react7.useEffect)(() => {
    const unmount = clientStore.mountMemoryHub();
    void clientStore.refreshMemoryLibrary(false);
    return unmount;
  }, []);
  (0, import_react7.useEffect)(() => {
    if (pendingMemoryFile) {
      const target = clientStore.consumePendingMemoryFile();
      if (target) setSelectedPath(target);
    }
  }, [pendingMemoryFile]);
  const files = memoryLibrary.files;
  const proposals = memoryLibrary.proposals;
  const gitHistory = memoryLibrary.gitHistory;
  const audit = memoryLibrary.audit;
  const workspaceProfiles = memoryLibrary.workspaceProfiles ?? [];
  const longTermFiles = (0, import_react7.useMemo)(() => files.filter((f) => f.track === "long_term"), [files]);
  const runtimeFiles = (0, import_react7.useMemo)(() => files.filter((f) => f.track === "runtime"), [files]);
  const longTermPaths = (0, import_react7.useMemo)(() => longTermFiles.map((f) => f.relPath), [longTermFiles]);
  const workspaceTitleMap = (0, import_react7.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    for (const wp of workspaceProfiles) {
      map.set(wp.wsKey, wp.title || wp.path.split("/").filter(Boolean).pop() || wp.wsKey);
    }
    return map;
  }, [workspaceProfiles]);
  const workspaceFilterOptions = (0, import_react7.useMemo)(() => {
    const keys = [
      .../* @__PURE__ */ new Set([
        ...workspaceProfiles.map((w) => w.wsKey),
        ...files.flatMap((f) => f.workspaceId ? [f.workspaceId] : [])
      ])
    ];
    return [
      { value: "", label: "\u5168\u90E8\u5DE5\u4F5C\u533A" },
      { value: "__global__", label: "\u5168\u5C40\u4E0E\u603B\u7BA1" },
      ...keys.map((key) => ({ value: key, label: workspaceTitleMap.get(key) || key }))
    ];
  }, [workspaceProfiles, files, workspaceTitleMap]);
  const filteredFiles = (0, import_react7.useMemo)(() => {
    const q = queryText.trim().toLowerCase();
    return files.filter((f) => {
      if (filterTrack !== "all" && f.track !== filterTrack) return false;
      if (filterWorkspace === "__global__" && f.workspaceId) return false;
      if (filterWorkspace && filterWorkspace !== "__global__" && f.workspaceId !== filterWorkspace) return false;
      if (!q) return true;
      return f.relPath.toLowerCase().includes(q) || f.title.toLowerCase().includes(q) || f.summary.toLowerCase().includes(q) || (f.headings?.some((h) => h.toLowerCase().includes(q)) ?? false);
    });
  }, [files, filterTrack, filterWorkspace, queryText]);
  const fileGroups = (0, import_react7.useMemo)(() => {
    const groups = /* @__PURE__ */ new Map();
    for (const file of filteredFiles) {
      const group = file.workspaceId || (file.scope === "orchestrator" ? "\u603B\u7BA1" : "\u5168\u5C40");
      const groupFiles = groups.get(group) ?? [];
      groupFiles.push(file);
      groups.set(group, groupFiles);
    }
    return [...groups];
  }, [filteredFiles]);
  (0, import_react7.useEffect)(() => {
    if (!selectedPath && files.length > 0) {
      const preferred = files.find((f) => f.relPath === "long_term/global/user_profile.md") ?? files[0];
      setSelectedPath(preferred.relPath);
    }
  }, [selectedPath, files]);
  const activeEntry = (0, import_react7.useMemo)(
    () => files.find((f) => f.relPath === selectedPath),
    [files, selectedPath]
  );
  const handleToggleGitHistory = async () => {
    const nextOpen = !showGitHistory;
    setShowGitHistory(nextOpen);
    if (nextOpen && gitHistory.length === 0) {
      setLoadingGit(true);
      try {
        await clientStore.loadGitHistory(20);
      } catch (err) {
        setStatusMsg(`\u8BFB\u53D6 Git \u5386\u53F2\u5931\u8D25\uFF1A${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setLoadingGit(false);
      }
    }
  };
  const handleSearch = async (e) => {
    e.preventDefault();
    const q = queryText.trim();
    if (!q) {
      setSearchHits(null);
      return;
    }
    setSearching(true);
    try {
      const wsScope = filterWorkspace === "__global__" ? "" : filterWorkspace;
      const { hits } = await searchMemories(q, filterTrack, wsScope);
      setSearchHits(
        filterWorkspace === "__global__" ? hits.filter((h) => !h.workspaceId) : hits
      );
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
      setTidyReport(res);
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
      await clientStore.refreshMemoryLibrary(false);
      setNewCandText("");
      setStatusMsg("\u5DF2\u653E\u5165\u5F85\u5BA1\u63D0\u6848\u533A (inbox/pending/)");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setActionBusy(false);
    }
  };
  async function performAction(action) {
    setActionBusy(true);
    setStatusMsg(null);
    try {
      const msg = await action();
      if (msg) setStatusMsg(msg);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setActionBusy(false);
    }
  }
  const updateLibrary = async () => {
    await Promise.all([clientStore.refreshMemoryLibrary(showGitHistory), clientStore.refreshSnapshot()]);
  };
  const revertCommit = (hash, relPath) => {
    const prompt = relPath ? `\u786E\u5B9A\u5C06\u300C${relPath}\u300D\u56DE\u9000\u81F3\u63D0\u4EA4 ${hash} \u5417\uFF1F` : `\u786E\u5B9A\u5C06\u6574\u4E2A\u957F\u671F\u8BB0\u5FC6\u5E93 (long_term/) \u56DE\u9000\u81F3\u63D0\u4EA4 ${hash} \u5417\uFF1F\u8BE5\u63D0\u4EA4\u4E4B\u540E\u65B0\u589E\u7684\u6587\u4EF6\u5C06\u88AB\u79FB\u9664\uFF08\u4F1A\u751F\u6210\u65B0\u7684\u56DE\u9000\u63D0\u4EA4\uFF09\u3002`;
    if (!window.confirm(prompt)) return;
    void performAction(async () => {
      await revertMemoryCommit(hash, relPath);
      await updateLibrary();
      const latest = clientStore.getSnapshot().memoryLibrary.files;
      if (latest.some((file) => file.relPath === selectedPath)) {
        setFileReloadNonce((n) => n + 1);
      } else {
        setSelectedPath("");
      }
      return `\u5DF2\u56DE\u9000 ${relPath || "long_term/"} \u81F3 ${hash}`;
    });
  };
  const handleRevertAudit = async () => {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const nextAudit = await clientStore.revertLongTermDirty();
      const latestFiles = clientStore.getSnapshot().memoryLibrary.files;
      if (selectedPath && !latestFiles.some((f) => f.relPath === selectedPath)) {
        setSelectedPath("");
      } else if (selectedPath) {
        setFileReloadNonce((n) => n + 1);
      }
      setShowAuditDiff(!nextAudit.clean);
      setStatusMsg(nextAudit.clean ? "\u5DF2\u56DE\u6EDA long_term/ \u5168\u90E8\u672A\u5BA1\u6279\u6539\u52A8" : `\u56DE\u6EDA\u540E\u4ECD\u6709 ${nextAudit.dirtyFiles.length} \u5904\u6539\u52A8`);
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
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-scroll-panel", "data-autopilot-memory-hub": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("datalist", { id: "ap-long-term-paths", children: longTermPaths.map((p) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("option", { value: p }, p)) }),
    audit && !audit.clean && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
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
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: "\u5B89\u5168\u5BA1\u8BA1\u544A\u8B66\uFF1A" }),
              "\u68C0\u6D4B\u5230 ",
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("code", { children: "long_term/" }),
              " \u5B58\u5728",
              " ",
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: audit.dirtyFiles.length }),
              " \u5904\u672A\u7ECF\u5BA1\u6279\u6D41\u7684\u76F4\u63A5\u6539\u52A8\uFF08",
              audit.dirtyFiles.map((f) => `${f.status}:${f.relPath}`).join("\u3001"),
              "\uFF09"
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", gap: 6, flexWrap: "wrap" }, children: [
              audit.diffPreview && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-ghost",
                  onClick: () => setShowAuditDiff((v) => !v),
                  children: showAuditDiff ? "\u6536\u8D77 Diff" : "\u67E5\u770B Diff"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-danger",
                  disabled: actionBusy,
                  onClick: () => void handleRevertAudit(),
                  children: "\u4E00\u952E\u56DE\u6EDA"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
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
          showAuditDiff && audit.diffPreview && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("pre", { className: "ap-preview-box", style: { maxHeight: 160, margin: 0 }, children: audit.diffPreview })
        ]
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: "ap-section", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-toolbar-row", style: { justifyContent: "space-between" }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "ap-pill", children: [
            "\u957F\u671F B \xB7 ",
            longTermFiles.length,
            " \u4EFD"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "ap-pill", children: [
            "\u8FD0\u884C A \xB7 ",
            runtimeFiles.length,
            " \u4EFD"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { className: "ap-pill ap-pill-accent", children: [
            "\u5F85\u5BA1\u63D0\u6848 ",
            proposals.length,
            " \u6761"
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", disabled: actionBusy, onClick: () => void handleReadNow(), children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(SparklesIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: "\u7ACB\u5373\u63D0\u70BC" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", disabled: actionBusy, onClick: () => void handleTidyNow(), children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(LayersIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: "\u6574\u7406\u53BB\u91CD" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              disabled: actionBusy,
              onClick: () => void performAction(async () => {
                const result = await consolidateMemory();
                return `\u5DF2\u542F\u52A8\u667A\u80FD\u6574\u7406\u4F1A\u8BDD ${result.sessionId}\uFF0C\u63D0\u6848\u5C06\u8FDB\u5165\u5F85\u5BA1\u533A`;
              }),
              children: "AI \u667A\u80FD\u6574\u7406\u63D0\u6848"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              disabled: memoryLibrary.loading,
              onClick: () => void clientStore.refreshMemoryLibrary(showGitHistory),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(RefreshIcon, { size: 12 }),
                /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: "\u5237\u65B0\u7D22\u5F15" })
              ]
            }
          )
        ] })
      ] }),
      tidyReport && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-mem-card", role: "status", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { children: "\u6574\u7406\u4E0E\u8FD0\u884C\u6001\u4F53\u68C0" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { children: [
          "\u626B\u63CF ",
          tidyReport.scannedFiles,
          " \u4EFD\u6587\u4EF6\uFF0C\u5F52\u6863 ",
          tidyReport.deduplicatedCandidates,
          " \u6761\u63D0\u6848"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { children: [
          "\u7CBE\u786E\u91CD\u590D ",
          tidyReport.exactDuplicates,
          " \xB7 \u76F8\u4F3C\u91CD\u590D ",
          tidyReport.similarDuplicates,
          " \xB7 \u5DF2\u5728\u76EE\u6807\u6587\u4EF6 ",
          tidyReport.alreadyInTarget
        ] }),
        tidyReport.runtimeWarnings.length ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("ul", { children: tidyReport.runtimeWarnings.map((warning) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("li", { children: warning }, warning)) }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: "\u8FD0\u884C\u6001\u4F53\u68C0\u901A\u8FC7" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("form", { onSubmit: (e) => void handleSearch(e), className: "ap-toolbar-row", "data-memory-unified-search": "", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          DshSelect,
          {
            variant: "subtle",
            ariaLabel: "\u7B5B\u9009\u8BB0\u5FC6\u8F68\u9053",
            value: filterTrack,
            options: TRACK_OPTIONS,
            onChange: (val) => {
              setFilterTrack(val);
              setSearchHits(null);
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          DshSelect,
          {
            variant: "subtle",
            searchable: true,
            ariaLabel: "\u7B5B\u9009\u5DE5\u4F5C\u533A",
            value: filterWorkspace,
            options: workspaceFilterOptions,
            onChange: (val) => {
              setFilterWorkspace(val);
              setSearchHits(null);
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-search-wrap", style: { flex: 1, width: "auto", height: 32 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(SearchIcon, { size: 13 }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "input",
            {
              className: "ap-search-input",
              placeholder: "\u8F93\u5165\u5173\u952E\u8BCD\u5B9E\u65F6\u7B5B\u9009 .md\uFF0C\u6309 Enter \u5168\u6587\u641C\u7D22\u6B63\u6587\u2026",
              value: queryText,
              onChange: (e) => {
                setQueryText(e.target.value);
                if (!e.target.value.trim()) setSearchHits(null);
              }
            }
          ),
          queryText && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-icon-btn",
              "aria-label": "\u6E05\u7A7A",
              onClick: () => {
                setQueryText("");
                setSearchHits(null);
              },
              children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(XIcon, { size: 12 })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "submit", className: "ap-btn ap-btn-primary", disabled: searching || !queryText.trim(), children: searching ? "\u641C\u7D22\u4E2D\u2026" : "\u5168\u6587\u641C\u7D22" })
      ] }),
      memoryLibrary.error && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-card-error-text", role: "alert", children: memoryLibrary.error }),
      statusMsg && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-inline-notice", children: statusMsg }),
      searchHits && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", flexDirection: "column", gap: 6 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12.5, fontWeight: 500 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("span", { children: [
            "\u5168\u6587\u641C\u7D22\u547D\u4E2D (",
            searchHits.length,
            ")"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "ap-btn ap-btn-sm ap-btn-ghost", onClick: () => setSearchHits(null), children: "\u6536\u8D77\u641C\u7D22\u7ED3\u679C" })
        ] }),
        searchHits.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-empty-hint", children: "\u672A\u627E\u5230\u5339\u914D\u8BB0\u5FC6\u3002" }) : searchHits.map((hit) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-mem-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { flex: 1, minWidth: 0 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { fontSize: 12.5, fontWeight: 500 }, children: [
              hit.title,
              " ",
              hit.matchedHeading && `\xB7 ${hit.matchedHeading}`
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-md-path", children: hit.relPath }),
            /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { style: { fontSize: 11.5, opacity: 0.8, whiteSpace: "pre-wrap" }, children: hit.snippet })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              onClick: () => setSelectedPath(hit.relPath),
              children: "\u6253\u5F00\u7F16\u8F91"
            }
          )
        ] }, hit.relPath))
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: "ap-section", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-section-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("strong", { style: { fontSize: 13.5, fontWeight: 500 }, children: [
          "Markdown \u8BB0\u5FC6\u7D22\u5F15\u4E0E\u5728\u7EBF\u7F16\u8F91\uFF08",
          filteredFiles.length,
          "/",
          files.length,
          " \u4EFD .md\uFF09"
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            onClick: () => void handleToggleGitHistory(),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(ClockIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: showGitHistory ? "\u6536\u8D77 Git \u8BB0\u5F55" : `Git \u8BB0\u5F55${gitHistory.length ? ` (${gitHistory.length})` : ""}` })
            ]
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-mem-split", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          MemoryFileTree,
          {
            groups: fileGroups,
            selectedPath,
            workspaceTitleMap,
            onSelect: setSelectedPath
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          MemoryEditorPane,
          {
            selectedPath,
            activeEntry,
            reloadNonce: fileReloadNonce,
            gitHistory,
            showGitHistory,
            loadingGit,
            onSelectPath: setSelectedPath,
            onStatusMsg: setStatusMsg,
            onReloadLibrary: updateLibrary,
            onRevertCommit: revertCommit
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(MemoryContextPanel, {}),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("section", { className: "ap-section", children: [
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-section-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("strong", { style: { fontSize: 13.5, fontWeight: 500 }, children: "\u8BB0\u5FC6\u63D0\u6848" }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-segmented", children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-seg-btn${!archiveOpen ? " active" : ""}`,
              "aria-pressed": !archiveOpen,
              onClick: () => setArchiveOpen(false),
              children: [
                "\u5F85\u5BA1 (",
                proposals.length,
                ")"
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-seg-btn${archiveOpen ? " active" : ""}`,
              "aria-pressed": archiveOpen,
              onClick: () => setArchiveOpen(true),
              children: [
                "\u5DF2\u5F52\u6863 (",
                memoryLibrary.archivedProposals.length,
                ")"
              ]
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("form", { onSubmit: (e) => void handleQuickPropose(e), style: { display: "flex", gap: 8 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
          "input",
          {
            className: "ap-input",
            style: { flex: 1 },
            placeholder: "\u5FEB\u901F\u8BB0\u4E00\u6761\u5F85\u5BA1\u8BB0\u5FC6\u63D0\u6848\uFF0C\u7A0D\u540E\u51B3\u5B9A\u5199\u5165\u54EA\u4EFD long_term/*.md\u2026",
            value: newCandText,
            onChange: (e) => setNewCandText(e.target.value)
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "submit", className: "ap-btn", disabled: actionBusy || !newCandText.trim(), children: "+ \u653E\u5165\u63D0\u6848\u533A" })
      ] }),
      archiveOpen ? memoryLibrary.archivedProposals.length ? memoryLibrary.archivedProposals.map((card) => /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "ap-mem-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("strong", { children: [
            card.candidateId,
            " \xB7 ",
            card.status === "approved" ? "\u5DF2\u6279\u51C6" : "\u5DF2\u4E22\u5F03"
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              disabled: actionBusy,
              onClick: () => void performAction(async () => {
                await restoreMemoryProposal(card.candidateId);
                await updateLibrary();
                return `\u5DF2\u653E\u56DE\u5F85\u5BA1\uFF1A${card.candidateId}`;
              }),
              children: "\u653E\u56DE\u5F85\u5BA1"
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { children: card.content }),
        /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("code", { className: "ap-md-path", children: card.suggestedTarget })
      ] }, card.candidateId)) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "ap-empty-hint", children: "\u6682\u65E0\u5DF2\u5F52\u6863\u63D0\u6848" }) : proposals.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("div", { className: "ap-empty-hint", children: "\u5F53\u524D\u6CA1\u6709\u5F85\u5BA1\u6838\u7684\u8BB0\u5FC6\u63D0\u6848\u5361\u7247\u3002" }) : proposals.map((card) => /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(
        ProposalCardRow,
        {
          card,
          onError: setStatusMsg,
          onApproved: (msg) => {
            setStatusMsg(msg);
            setFileReloadNonce((n) => n + 1);
          },
          onRejected: (msg) => setStatusMsg(msg)
        },
        card.candidateId
      ))
    ] })
  ] });
}

// src/client/components/ScheduleDetailDrawer.tsx
var import_react8 = require("react");
var import_jsx_runtime8 = require("react/jsx-runtime");
var FREQUENCY_OPTIONS = [
  { value: "once", label: "\u4EC5\u4E00\u6B21" },
  { value: "minutely", label: "\u6BCF\u5206\u949F" },
  { value: "hourly", label: "\u6BCF\u5C0F\u65F6" },
  { value: "daily", label: "\u6BCF\u5929" },
  { value: "weekly", label: "\u6BCF\u5468" },
  { value: "monthly", label: "\u6BCF\u6708" },
  { value: "cron", label: "Cron \u8868\u8FBE\u5F0F" },
  { value: "rrule", label: "\u81EA\u5B9A\u4E49 RRULE" }
];
function ScheduleDetailDrawer({
  scheduleId,
  openSession
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const schedules = useAutopilotStore((s) => s.schedules);
  const catalog = useAutopilotStore((s) => s.catalog);
  const item = (0, import_react8.useMemo)(() => {
    const fromFull = schedules.items.find((s) => s.id === scheduleId);
    if (fromFull) return fromFull;
    const fromSnap = snapshot?.nativeSchedules.find((s) => s.id === scheduleId);
    return fromSnap ? { ...fromSnap } : void 0;
  }, [schedules.items, snapshot?.nativeSchedules, scheduleId]);
  const [tab, setTab] = (0, import_react8.useState)("rule");
  const [title, setTitle] = (0, import_react8.useState)("");
  const [prompt, setPrompt] = (0, import_react8.useState)("");
  const [targetMode, setTargetMode] = (0, import_react8.useState)("keep");
  const [cwd, setCwd] = (0, import_react8.useState)("");
  const [draft, setDraft] = (0, import_react8.useState)(() => ({
    frequency: "once",
    date: "",
    time: "09:00:00",
    timeZone: "Asia/Shanghai",
    interval: 1,
    weekdays: [1, 2, 3, 4, 5],
    monthDay: 1,
    cronExpr: "0 9 * * 1-5",
    rruleText: ""
  }));
  const initialDraft = (0, import_react8.useRef)(null);
  const [busy, setBusy] = (0, import_react8.useState)(false);
  const [notice, setNotice] = (0, import_react8.useState)(null);
  const [error, setError] = (0, import_react8.useState)(null);
  const [history, setHistory] = (0, import_react8.useState)(null);
  const [historyRecords, setHistoryRecords] = (0, import_react8.useState)([]);
  const [loadingHistory, setLoadingHistory] = (0, import_react8.useState)(false);
  const [historyError, setHistoryError] = (0, import_react8.useState)(null);
  (0, import_react8.useEffect)(() => {
    if (!item) return;
    setTitle(item.title);
    setPrompt(item.prompt);
    setTargetMode(
      item.target.kind === "session" ? "keep" : item.target.kind === "new_once" ? "new_once" : "new"
    );
    setCwd(
      item.cwd ?? (item.target.kind !== "session" ? item.target.create?.cwd ?? "" : "") ?? snapshot?.defaultCwd ?? ""
    );
    initialDraft.current = scheduleToFormDraft(item);
    setDraft(initialDraft.current);
    setNotice(null);
    setError(null);
  }, [item?.id, item?.updatedAt]);
  const loadHistory = async (before) => {
    if (!item) return;
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      const res = await fetchScheduleHistory(item.id, 20, before);
      const page = res.history;
      const incoming = page.records ?? page.items ?? [];
      setHistory(page);
      setHistoryRecords((prev) => before ? [...prev, ...incoming] : [...incoming]);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingHistory(false);
    }
  };
  (0, import_react8.useEffect)(() => {
    if (tab === "history" && item) {
      void loadHistory();
    }
  }, [tab, item?.id]);
  const workspaceOptions = (0, import_react8.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    const add = (path, label) => {
      if (!path?.trim()) return;
      if (!map.has(path)) {
        map.set(path, label && label !== path ? `${label} (${shortPath(path)})` : shortPath(path));
      }
    };
    if (cwd) add(cwd);
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    if (snapshot?.defaultCwd) add(snapshot.defaultCwd);
    return [...map.entries()].map(([value, label]) => ({ value, label, description: value }));
  }, [cwd, snapshot, catalog]);
  const timezoneOptions = (0, import_react8.useMemo)(() => {
    const list = COMMON_TIMEZONES.map((z) => ({ value: z.value, label: z.label }));
    if (draft.timeZone && !list.some((z) => z.value === draft.timeZone)) {
      list.unshift({ value: draft.timeZone, label: draft.timeZone });
    }
    return list;
  }, [draft.timeZone]);
  if (!item) return null;
  const sessionId = item.target.kind === "session" ? item.target.sessionId : item.lastDelivery?.targetSessionId;
  const targetOptions = [
    ...item.target.kind === "session" ? [
      {
        value: "keep",
        label: item.isMasterTarget ? "\u603B\u7BA1\u52A9\u7406\u4F1A\u8BDD" : "\u5F53\u524D\u5173\u8054\u4F1A\u8BDD",
        description: item.target.sessionId
      }
    ] : [],
    { value: "new_once", label: "\u65B0\u5EFA\u4F1A\u8BDD\u5E76\u590D\u7528", description: "\u9996\u6B21\u8FD0\u884C\u65F6\u521B\u5EFA\uFF0C\u4E4B\u540E\u6CBF\u7528\u8FD9\u4E2A\u4F1A\u8BDD" },
    { value: "new", label: "\u6BCF\u6B21\u65B0\u5EFA\u4F1A\u8BDD", description: "\u6BCF\u6B21\u8FD0\u884C\u90FD\u521B\u5EFA\u72EC\u7ACB\u4F1A\u8BDD" }
  ];
  const toggleWeekday = (num) => {
    setDraft((prev) => {
      const next = prev.weekdays.includes(num) ? prev.weekdays.filter((d) => d !== num) : [...prev.weekdays, num].sort((a, b) => a - b);
      return { ...prev, weekdays: next.length ? next : prev.weekdays };
    });
  };
  const runAction = async (fn, okMsg) => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await fn();
      if (okMsg) setNotice(okMsg);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  const handleSave = async () => {
    if (!title.trim() || !prompt.trim()) {
      setError("\u8BF7\u586B\u5199\u81EA\u52A8\u5316\u4EFB\u52A1\u540D\u79F0\u548C\u5185\u5BB9");
      return;
    }
    await runAction(async () => {
      const timingChanged = JSON.stringify(draft) !== JSON.stringify(initialDraft.current);
      const targetPatch = item.linkedTaskId || targetMode === "keep" || targetMode === item.target.kind && cwd === (item.target.create.cwd ?? "") ? void 0 : targetMode === "new_once" ? { kind: "new_once", create: cwd ? { cwd } : {} } : { kind: "new", create: cwd ? { cwd } : {} };
      await clientStore.updateSchedule(item.id, {
        patch: {
          title: title.trim(),
          prompt: prompt.trim(),
          ...timingChanged ? { timing: buildScheduleTimingPayload(draft).timing } : {},
          ...targetPatch ? { target: targetPatch } : {}
        },
        ...item.updatedAt ? { expectedUpdatedAt: item.updatedAt } : {}
      });
    }, "\u81EA\u52A8\u5316\u4EFB\u52A1\u5DF2\u4FDD\u5B58");
  };
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
    "div",
    {
      className: "ap-drawer-backdrop",
      "data-autopilot-schedule-drawer": "",
      onClick: (e) => {
        if (e.target === e.currentTarget) clientStore.openScheduleDrawer(null);
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("aside", { className: "ap-drawer", "aria-label": "\u81EA\u52A8\u5316\u4EFB\u52A1\u8BE6\u60C5", children: [
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("header", { className: "ap-drawer-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { style: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { style: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("strong", { style: { fontSize: 16, fontWeight: 500 }, children: item.title }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { className: `ap-status-chip${item.linkedTaskId ? " ap-status-source" : ""}`, children: item.linkedTaskId ? "\u5DF2\u7ED1\u5B9A\u770B\u677F" : "\u539F\u751F\u5B9A\u65F6" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "span",
                {
                  className: `ap-status-chip${item.executionActive ? " ap-status-running" : item.status === "active" ? " ap-status-triage" : ""}`,
                  children: item.executionActive ? "\u6267\u884C\u4E2D" : item.status === "active" ? "\u5DF2\u5F00\u542F" : item.status === "paused" ? "\u5DF2\u6682\u505C" : "\u5DF2\u7ED3\u675F"
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { style: { fontSize: 12, color: "var(--dsw-alias-label-tertiary, gray)" }, children: [
              formatScheduleRule(item),
              item.status === "active" && ` \xB7 \u4E0B\u6B21\u8BA1\u5212\u65F6\u95F4\uFF1A${formatRelativeScheduleTime(item.scheduledAt)}`
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
            "button",
            {
              type: "button",
              className: "ap-icon-btn",
              "aria-label": "\u5173\u95ED\u8BE6\u60C5",
              onClick: () => clientStore.openScheduleDrawer(null),
              children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(XIcon, { size: 15 })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { style: { padding: "10px 18px 0", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-segmented", role: "tablist", "aria-label": "\u81EA\u52A8\u5316\u4EFB\u52A1\u89C6\u56FE", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
              "button",
              {
                type: "button",
                role: "tab",
                "aria-selected": tab === "rule",
                className: `ap-seg-btn${tab === "rule" ? " active" : ""}`,
                onClick: () => setTab("rule"),
                children: "\u89C4\u5219\u4E0E\u7F16\u8F91"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
              "button",
              {
                type: "button",
                role: "tab",
                "aria-selected": tab === "history",
                className: `ap-seg-btn${tab === "history" ? " active" : ""}`,
                onClick: () => setTab("history"),
                children: "\u4EFB\u52A1\u8FD0\u884C\u8BB0\u5F55"
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { style: { display: "inline-flex", gap: 6 }, children: item.linkedTaskId ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              onClick: () => clientStore.openTaskDrawer(item.linkedTaskId),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(KanbanIcon, { size: 12 }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u6253\u5F00\u770B\u677F\u4EFB\u52A1" })
              ]
            }
          ) : /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-brand",
              disabled: busy,
              onClick: () => void runAction(async () => {
                await clientStore.adoptSchedule(item.id);
              }),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(KanbanIcon, { size: 12 }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u7EB3\u5165\u770B\u677F" })
              ]
            }
          ) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-drawer-body", children: [
          notice && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-inline-notice", children: notice }),
          error && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-card-error-text", role: "alert", children: error }),
          tab === "rule" ? /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-pills", children: [
              item.status !== "ended" && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(import_jsx_runtime8.Fragment, { children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm",
                    disabled: busy || Boolean(item.executionActive),
                    onClick: () => void runAction(() => clientStore.runScheduleNow(item.id), "\u5DF2\u89E6\u53D1\u7ACB\u5373\u6267\u884C"),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(PlayIcon, { size: 12 }),
                      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u7ACB\u5373\u6267\u884C" })
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm",
                    disabled: busy,
                    onClick: () => void runAction(
                      () => clientStore.toggleScheduleActive(item.id, item.status === "paused", item.updatedAt),
                      item.status === "paused" ? "\u5DF2\u6062\u590D\u4EFB\u52A1" : "\u5DF2\u6682\u505C\u4EFB\u52A1"
                    ),
                    children: [
                      item.status === "paused" ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(PlayIcon, { size: 12 }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(PauseIcon, { size: 12 }),
                      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: item.status === "paused" ? "\u6062\u590D\u4EFB\u52A1" : "\u6682\u505C\u4EFB\u52A1" })
                    ]
                  }
                )
              ] }),
              sessionId && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  onClick: () => {
                    clientStore.openScheduleDrawer(null);
                    openSession(sessionId);
                  },
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(ExternalLinkIcon, { size: 12 }),
                    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u67E5\u770B\u4F1A\u8BDD" })
                  ]
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-danger",
                  style: { marginLeft: "auto" },
                  disabled: busy,
                  onClick: () => {
                    if (!window.confirm(`\u786E\u5B9A\u5220\u9664\u81EA\u52A8\u5316\u4EFB\u52A1\u300C${item.title}\u300D\u5417\uFF1F`)) return;
                    void runAction(() => clientStore.deleteSchedule(item.id, item.updatedAt));
                  },
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(TrashIcon, { size: 12 }),
                    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u5220\u9664" })
                  ]
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("label", { className: "ap-label", children: "\u81EA\u52A8\u5316\u4EFB\u52A1\u540D\u79F0" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "input",
                {
                  className: "ap-input",
                  value: title,
                  placeholder: "\u4F8B\u5982\uFF1A\u6BCF\u65E5\u9605\u8BFB\u6458\u8981",
                  onChange: (e) => setTitle(e.target.value)
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("label", { className: "ap-label", children: "\u81EA\u52A8\u5316\u4EFB\u52A1\u5185\u5BB9" }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "textarea",
                {
                  className: "ap-textarea",
                  rows: 4,
                  value: prompt,
                  placeholder: "\u8BF4\u660E\u4EFB\u52A1\u5185\u5BB9\u548C\u9884\u671F\u7ED3\u679C",
                  onChange: (e) => setPrompt(e.target.value)
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(DshFormCard, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "\u6267\u884C\u4F4D\u7F6E", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  ariaLabel: "\u6267\u884C\u4F4D\u7F6E",
                  disabled: Boolean(item.linkedTaskId),
                  value: targetMode,
                  options: targetOptions,
                  onChange: (val) => setTargetMode(val)
                }
              ) }),
              !item.linkedTaskId && targetMode !== "keep" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "\u5173\u8054\u5DE5\u4F5C\u533A", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  ariaLabel: "\u5173\u8054\u5DE5\u4F5C\u533A",
                  value: cwd,
                  options: workspaceOptions,
                  onChange: setCwd
                }
              ) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(DshFormCard, { title: "\u8FD0\u884C\u65F6\u95F4", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "\u91CD\u590D", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  ariaLabel: "\u91CD\u590D\u9891\u7387",
                  value: draft.frequency,
                  options: FREQUENCY_OPTIONS,
                  onChange: (val) => setDraft((prev) => ({ ...prev, frequency: val }))
                }
              ) }),
              (draft.frequency === "minutely" || draft.frequency === "hourly" || draft.frequency === "daily" || draft.frequency === "weekly" || draft.frequency === "monthly") && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                DshFormRow,
                {
                  label: "\u91CD\u590D\u95F4\u9694",
                  description: draft.frequency === "minutely" ? "\u5206\u949F" : draft.frequency === "hourly" ? "\u5C0F\u65F6" : draft.frequency === "daily" ? "\u5929" : draft.frequency === "weekly" ? "\u5468" : "\u6708",
                  children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                    "input",
                    {
                      type: "number",
                      min: 1,
                      className: "ap-row-input",
                      style: { width: 76 },
                      value: draft.interval,
                      onChange: (e) => setDraft((prev) => ({ ...prev, interval: Math.max(1, Number(e.target.value) || 1) }))
                    }
                  )
                }
              ),
              draft.frequency === "once" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "\u65E5\u671F", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "input",
                {
                  type: "date",
                  className: "ap-row-input",
                  value: draft.date,
                  onChange: (e) => setDraft((prev) => ({ ...prev, date: e.target.value }))
                }
              ) }),
              draft.frequency === "weekly" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "\u91CD\u590D\u661F\u671F", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-pills", children: WEEKDAY_LABELS.map((w) => /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "button",
                {
                  type: "button",
                  className: `ap-btn ap-btn-sm${draft.weekdays.includes(w.num) ? " ap-btn-brand" : ""}`,
                  onClick: () => toggleWeekday(w.num),
                  children: w.label
                },
                w.num
              )) }) }),
              draft.frequency === "monthly" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "\u6BCF\u6708\u65E5\u671F", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "input",
                {
                  type: "number",
                  min: 1,
                  max: 31,
                  className: "ap-row-input",
                  style: { width: 76 },
                  value: draft.monthDay,
                  onChange: (e) => setDraft((prev) => ({
                    ...prev,
                    monthDay: Math.max(1, Math.min(31, Number(e.target.value) || 1))
                  }))
                }
              ) }),
              (draft.frequency === "once" || draft.frequency === "daily" || draft.frequency === "weekly" || draft.frequency === "monthly") && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "\u65F6\u95F4", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "input",
                {
                  type: "time",
                  step: "1",
                  className: "ap-row-input",
                  value: draft.time,
                  onChange: (e) => setDraft((prev) => ({ ...prev, time: e.target.value }))
                }
              ) }),
              draft.frequency === "cron" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "Cron \u8868\u8FBE\u5F0F", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "input",
                {
                  className: "ap-row-input",
                  style: { width: 170 },
                  placeholder: "0 9 * * 1-5",
                  value: draft.cronExpr,
                  onChange: (e) => setDraft((prev) => ({ ...prev, cronExpr: e.target.value }))
                }
              ) }),
              draft.frequency === "rrule" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { style: { padding: "8px 0" }, children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                "textarea",
                {
                  className: "ap-textarea",
                  rows: 3,
                  style: { width: "100%" },
                  value: draft.rruleText,
                  onChange: (e) => setDraft((prev) => ({ ...prev, rruleText: e.target.value }))
                }
              ) }),
              draft.frequency !== "minutely" && draft.frequency !== "hourly" && draft.frequency !== "rrule" && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(DshFormRow, { label: "\u65F6\u533A", children: /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  searchable: true,
                  ariaLabel: "\u65F6\u533A",
                  value: draft.timeZone,
                  options: timezoneOptions,
                  onChange: (val) => setDraft((prev) => ({ ...prev, timeZone: val }))
                }
              ) })
            ] })
          ] }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between" }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("span", { className: "ap-drawer-sec-title", children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(ClockIcon, { size: 13 }),
                /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u5386\u53F2\u8FD0\u884C\u8BB0\u5F55" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-ghost",
                  disabled: loadingHistory,
                  onClick: () => void loadHistory(),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(RefreshIcon, { size: 12 }),
                    /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u5237\u65B0" })
                  ]
                }
              )
            ] }),
            historyError && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-card-error-text", role: "alert", children: historyError }),
            loadingHistory && historyRecords.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-empty-hint", children: "\u6B63\u5728\u52A0\u8F7D\u4EFB\u52A1\u8FD0\u884C\u8BB0\u5F55\u2026" }) : historyRecords.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-empty-hint", children: "\u6682\u65E0\u4EFB\u52A1\u8FD0\u884C\u8BB0\u5F55\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-tail-list", children: historyRecords.map((rec, idx) => /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-tail-item", children: [
              /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("span", { className: "ap-tail-role", style: { marginBottom: 0 }, children: [
                  rec.deliveredAt ? `\u6267\u884C\u4E8E ${formatCompactTime(rec.deliveredAt)}` : rec.scheduledAt ? `\u8BA1\u5212\u4E8E ${formatCompactTime(rec.scheduledAt)}` : `\u8BB0\u5F55 #${idx + 1}`,
                  rec.status ? ` \xB7 ${{
                    delivered: "\u5DF2\u6295\u9012",
                    succeeded: "\u5DF2\u6295\u9012",
                    failed: "\u6295\u9012\u5931\u8D25",
                    skipped: "\u5DF2\u8DF3\u8FC7",
                    missed: "\u5DF2\u9519\u8FC7",
                    running: "\u6267\u884C\u4E2D"
                  }[rec.status] ?? rec.status}` : ""
                ] }),
                rec.targetSessionId && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm ap-btn-ghost",
                    onClick: () => {
                      clientStore.openScheduleDrawer(null);
                      openSession(rec.targetSessionId);
                    },
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(ExternalLinkIcon, { size: 11 }),
                      /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("span", { children: "\u67E5\u770B\u4F1A\u8BDD" })
                    ]
                  }
                )
              ] }),
              rec.error && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-card-error-text", style: { marginTop: 6 }, children: rec.error }),
              rec.summary && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)("div", { className: "ap-tail-text", style: { marginTop: 4 }, children: rec.summary })
            ] }, rec.messageId ?? rec.id ?? idx)) }),
            history?.nextBefore && /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm",
                disabled: loadingHistory,
                onClick: () => void loadHistory(history.nextBefore),
                children: "\u52A0\u8F7D\u66F4\u591A"
              }
            ),
            history?.retention && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("div", { className: "ap-empty-hint", children: [
              "\u4FDD\u7559\u89C4\u5219\uFF1A\u6BCF\u4E2A\u4EFB\u52A1\u6700\u591A\u4FDD\u7559\u8FD1 ",
              history.retention.days ?? 30,
              " \u5929\u5185\u7684",
              " ",
              history.retention.maxRecords ?? history.retention.records ?? 100,
              " \u6761\u8FD0\u884C\u8BB0\u5F55\u3002"
            ] })
          ] })
        ] }),
        tab === "rule" && item.status !== "ended" && /* @__PURE__ */ (0, import_jsx_runtime8.jsxs)("footer", { className: "ap-drawer-foot", children: [
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-ghost",
              disabled: busy,
              onClick: () => clientStore.openScheduleDrawer(null),
              children: "\u653E\u5F03"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-primary",
              disabled: busy || !title.trim() || !prompt.trim(),
              onClick: () => void handleSave(),
              children: busy ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58\u4FEE\u6539"
            }
          )
        ] })
      ] })
    }
  );
}

// src/client/components/TaskDrawer.tsx
var import_react10 = require("react");

// src/client/components/SkillPicker.tsx
var import_react9 = require("react");
var import_jsx_runtime9 = require("react/jsx-runtime");
function SkillPicker({
  selected,
  available,
  onChange,
  disabled = false,
  memorySkillActive = false,
  placeholder = "\u8F93\u5165\u6280\u80FD\u540D\u7B5B\u9009\uFF0C\u6216\u76F4\u63A5\u56DE\u8F66\u6DFB\u52A0\u2026"
}) {
  const [open, setOpen] = (0, import_react9.useState)(false);
  const [openUp, setOpenUp] = (0, import_react9.useState)(false);
  const [query, setQuery] = (0, import_react9.useState)("");
  const [activeIndex, setActiveIndex] = (0, import_react9.useState)(0);
  const rootRef = (0, import_react9.useRef)(null);
  const inputRef = (0, import_react9.useRef)(null);
  const selectedSet = (0, import_react9.useMemo)(() => new Set(selected), [selected]);
  const candidates = (0, import_react9.useMemo)(() => {
    const q = query.trim().toLowerCase();
    return available.filter((sk) => sk.name !== "autopilot-memory" || !memorySkillActive).filter((sk) => !selectedSet.has(sk.name)).filter(
      (sk) => !q || sk.name.toLowerCase().includes(q) || (sk.description?.toLowerCase().includes(q) ?? false)
    );
  }, [available, selectedSet, query, memorySkillActive]);
  const canAddCustom = (0, import_react9.useMemo)(() => {
    const trimmed = query.trim();
    if (!trimmed) return false;
    return !selectedSet.has(trimmed) && !candidates.some((c) => c.name === trimmed);
  }, [query, selectedSet, candidates]);
  (0, import_react9.useEffect)(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
      setOpenUp(false);
      return;
    }
    if (typeof window !== "undefined" && rootRef.current?.getBoundingClientRect) {
      const rect = rootRef.current.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom;
      setOpenUp(below < 280 && rect.top > below);
    }
    const id = typeof window !== "undefined" ? window.setTimeout(() => inputRef.current?.focus(), 10) : void 0;
    return () => {
      if (id !== void 0) window.clearTimeout(id);
    };
  }, [open]);
  (0, import_react9.useEffect)(() => {
    if (!open || typeof document === "undefined") return;
    const onPointerDown = (e) => {
      const node = rootRef.current;
      if (node && e.target instanceof Node && !node.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);
  const addSkill = (name2) => {
    const clean = name2.trim();
    if (!clean || selectedSet.has(clean)) return;
    onChange([...selected, clean]);
    setQuery("");
    setActiveIndex(0);
    setOpen(false);
  };
  const removeSkill = (name2) => {
    onChange(selected.filter((item) => item !== name2));
  };
  const handleKeyDown = (e) => {
    const total = candidates.length + (canAddCustom ? 1 : 0);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (total > 0) setActiveIndex((idx) => (idx + 1) % total);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (total > 0) setActiveIndex((idx) => idx <= 0 ? total - 1 : idx - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (candidates[activeIndex]) {
        addSkill(candidates[activeIndex].name);
      } else if (canAddCustom) {
        addSkill(query);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { ref: rootRef, className: "ap-skill-picker", "data-skill-picker": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-skill-chips", children: [
      selected.map((name2) => /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "ap-skill-chip", "data-skill-chip": name2, children: [
        /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: name2 }),
        !disabled && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
          "button",
          {
            type: "button",
            className: "ap-skill-chip-remove",
            "aria-label": `\u79FB\u9664\u6280\u80FD ${name2}`,
            onClick: () => removeSkill(name2),
            children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(XIcon, { size: 11 })
          }
        )
      ] }, name2)),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm ap-skill-add-btn",
          disabled,
          "aria-expanded": open,
          onClick: () => setOpen((v) => !v),
          children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(PlusIcon, { size: 12 }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { children: "\u6DFB\u52A0\u6280\u80FD" })
          ]
        }
      )
    ] }),
    memorySkillActive && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-skill-hint", children: [
      "\u5DF2\u81EA\u52A8\u7EE7\u627F\u6587\u4EF6\u8BB0\u5FC6\u89C4\u8303 ",
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("code", { children: "autopilot-memory" })
    ] }),
    open && /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
      "div",
      {
        className: `ap-dsh-menu ap-dsh-menu-start ap-skill-popover${openUp ? " ap-dsh-menu-up" : ""}`,
        role: "listbox",
        "aria-label": "\u9009\u62E9\u6280\u80FD",
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-dsh-menu-search", children: [
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(SearchIcon, { size: 13 }),
            /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
              "input",
              {
                ref: inputRef,
                type: "text",
                className: "ap-dsh-menu-search-input",
                placeholder,
                value: query,
                onChange: (e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                },
                onKeyDown: handleKeyDown
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "ap-dsh-menu-group-label", children: "\u6280\u80FD" }),
          /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "ap-dsh-menu-scroll", children: [
            candidates.map((sk, idx) => /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)(
              "button",
              {
                type: "button",
                role: "option",
                "aria-selected": false,
                className: `ap-skill-option${idx === activeIndex ? " highlighted" : ""}`,
                onMouseEnter: () => setActiveIndex(idx),
                onClick: () => addSkill(sk.name),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "ap-skill-option-name", children: sk.name }),
                  sk.description && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "ap-skill-option-desc", children: sk.description })
                ]
              },
              sk.name
            )),
            canAddCustom && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
              "button",
              {
                type: "button",
                role: "option",
                "aria-selected": false,
                className: `ap-skill-option${activeIndex === candidates.length ? " highlighted" : ""}`,
                onMouseEnter: () => setActiveIndex(candidates.length),
                onClick: () => addSkill(query),
                children: /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("span", { className: "ap-skill-option-name", children: [
                  "+ \u6DFB\u52A0\u81EA\u5B9A\u4E49\u6280\u80FD\u300C",
                  query.trim(),
                  "\u300D"
                ] })
              }
            ),
            candidates.length === 0 && !canAddCustom && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("div", { className: "ap-dsh-menu-empty", children: "\u6682\u65E0\u53EF\u6DFB\u52A0\u7684\u66F4\u591A\u6280\u80FD" })
          ] })
        ]
      }
    )
  ] });
}

// src/client/components/TaskDrawer.tsx
var import_jsx_runtime10 = require("react/jsx-runtime");
var PRIORITY_OPTIONS = [
  { value: "0", label: "\u666E\u901A" },
  { value: "1", label: "\u8F83\u9AD8 (P1)" },
  { value: "2", label: "\u7D27\u6025 (P2)" }
];
function TaskDrawer({
  taskId,
  openSession
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const schedules = useAutopilotStore((s) => s.schedules);
  const task = snapshot?.tasks.find((t) => t.id === taskId);
  const [title, setTitle] = (0, import_react10.useState)("");
  const [description, setDescription] = (0, import_react10.useState)("");
  const [cwd, setCwd] = (0, import_react10.useState)("");
  const [priority, setPriority] = (0, import_react10.useState)(0);
  const [modelKey, setModelKey] = (0, import_react10.useState)("");
  const [skills, setSkills] = (0, import_react10.useState)([]);
  const [deadline, setDeadline] = (0, import_react10.useState)("");
  const [replyText, setReplyText] = (0, import_react10.useState)("");
  const [turns, setTurns] = (0, import_react10.useState)([]);
  const [loadingTail, setLoadingTail] = (0, import_react10.useState)(false);
  const [busy, setBusy] = (0, import_react10.useState)(false);
  const [notice, setNotice] = (0, import_react10.useState)(null);
  (0, import_react10.useEffect)(() => {
    if (!task) return;
    setTitle(task.title);
    setDescription(task.description ?? "");
    setCwd(task.cwd);
    setPriority(task.priority ?? 0);
    setModelKey(encodeModelKey(task.model));
    setSkills((task.skills ?? []).filter((s) => s !== "autopilot-memory"));
    setDeadline(task.deadline ?? "");
    setNotice(null);
  }, [task?.id, task?.updatedAt]);
  (0, import_react10.useEffect)(() => {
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
  const workspaceOptions = (0, import_react10.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    const add = (path, label) => {
      if (!path?.trim() || map.has(path)) return;
      map.set(path, label && label !== path ? `${label} (${shortPath(path)})` : shortPath(path));
    };
    if (task?.cwd) add(task.cwd);
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    return [...map.entries()].map(([value, label]) => ({ value, label, description: value }));
  }, [task?.cwd, snapshot?.workspaces, catalog?.workspaces]);
  const modelGroups = (0, import_react10.useMemo)(() => {
    const groups = [{ label: "", options: [{ value: "", label: "\u8DDF\u968F\u9ED8\u8BA4" }] }];
    for (const g of catalog?.models?.groups ?? []) {
      groups.push({
        label: g.name || g.id,
        options: g.models.map((m) => ({
          value: `${g.id}/${m.id}`,
          label: m.name || m.id,
          description: `${g.id}/${m.id}`
        }))
      });
    }
    return groups;
  }, [catalog]);
  if (!task) return null;
  const boundNativeSchedule = task.schedule?.scheduleId ? schedules.items.find((s) => s.id === task.schedule?.scheduleId) : void 0;
  const isRecurring = task.schedule?.mode === "recurring" && !task.schedule.paused;
  const memorySkillActive = snapshot?.settings.memorySkillEnabled !== false;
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
    await run(() => clientStore.deleteTask(task.id));
  };
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
    "div",
    {
      className: "ap-drawer-backdrop",
      "data-autopilot-task-drawer": "",
      onClick: (e) => {
        if (e.target === e.currentTarget) clientStore.openTaskDrawer(null);
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("aside", { className: "ap-drawer", "aria-label": "\u4EFB\u52A1\u8BE6\u60C5\u62BD\u5C49", children: [
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("header", { className: "ap-drawer-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { style: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "input",
              {
                className: "ap-drawer-title-input",
                value: title,
                onChange: (e) => setTitle(e.target.value),
                "aria-label": "\u4EFB\u52A1\u6807\u9898"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-pills", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: `ap-status-chip ap-status-${task.column}`, children: formatTaskStatusLabel(task) }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "ap-pill", children: task.id }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "ap-pill", title: task.cwd, children: shortPath(task.cwd) })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { style: { display: "flex", gap: 4, flexShrink: 0 }, children: [
            task.column !== "triage" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
              "button",
              {
                type: "button",
                className: "ap-btn ap-btn-sm ap-btn-ghost",
                onClick: () => {
                  clientStore.openTaskDrawer(null);
                  openSession(task.sessionId);
                },
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ExternalLinkIcon, { size: 12 }),
                  /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u4F1A\u8BDD" })
                ]
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "button",
              {
                type: "button",
                className: "ap-icon-btn",
                "aria-label": "\u5173\u95ED\u62BD\u5C49",
                onClick: () => clientStore.openTaskDrawer(null),
                children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(XIcon, { size: 15 })
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-body", children: [
          notice && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-inline-notice", children: notice }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-drawer-sec-title", children: "\u72B6\u6001\u6D41\u8F6C" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-pills", children: [
              (task.column === "triage" || task.column === "later") && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-primary",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.wakeTaskNow(task.id), "\u5DF2\u542F\u52A8\u5B50\u4F1A\u8BDD"),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(PlayIcon, { size: 11 }),
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u7ACB\u5373\u542F\u52A8" })
                  ]
                }
              ),
              task.column !== "triage" && task.column !== "done" && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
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
              task.column !== "done" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.completeTaskWithUndo(task)),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(CheckIcon, { size: 11 }),
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: isRecurring ? "\u672C\u6B21\u5DF2\u9605\uFF08\u56DE\u6392\u671F\uFF09" : "\u6807\u8BB0\u5B8C\u6210" })
                  ]
                }
              ),
              isRecurring && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.completeTaskWithUndo(task, true), "\u5DF2\u5F7B\u5E95\u5F52\u6863"),
                  children: "\u5F7B\u5E95\u5F52\u6863"
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-danger",
                  style: { marginLeft: "auto" },
                  disabled: busy,
                  onClick: () => void handleDelete(),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(TrashIcon, { size: 11 }),
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u5220\u9664" })
                  ]
                }
              )
            ] }),
            task.column === "triage" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-triage-bar", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { style: { fontSize: 12 }, children: "\u5206\u8BCA\u534F\u4F5C\uFF1A" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.triageAssistTask(task, "specify"), "\u5DF2\u8BF7\u603B\u7BA1\u7EC6\u5316\u6B64\u5361\u7247"),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(SparklesIcon, { size: 12 }),
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u8BF7\u603B\u7BA1\u7EC6\u5316 (Specify)" })
                  ]
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: busy,
                  onClick: () => void run(() => clientStore.triageAssistTask(task, "decompose"), "\u5DF2\u8BF7\u603B\u7BA1\u62C6\u89E3\u4E3A\u5B50\u4EFB\u52A1"),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(SparklesIcon, { size: 12 }),
                    /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u8BF7\u603B\u7BA1\u62C6\u89E3 (Decompose)" })
                  ]
                }
              )
            ] })
          ] }),
          (task.schedule || task.snoozedUntil) && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-sec-title", children: [
              task.schedule?.mode === "recurring" ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(RepeatIcon, { size: 12 }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(ClockIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u65F6\u95F4\u7ED1\u5B9A\u4E0E\u81EA\u52A8\u5316" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-subpanel", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { style: { display: "flex", justifyContent: "space-between", gap: 8, fontSize: 12.5, flexWrap: "wrap" }, children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("strong", { children: boundNativeSchedule ? formatScheduleRule(boundNativeSchedule) : task.schedule?.summary || "\u4E00\u6B21\u6027\u5B9A\u65F6\u5524\u9192" }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { style: { color: "var(--dsw-alias-label-tertiary, gray)" }, children: boundNativeSchedule ? boundNativeSchedule.status === "paused" ? "\u5DF2\u6682\u505C" : `\u4E0B\u6B21\uFF1A${formatRelativeScheduleTime(boundNativeSchedule.scheduledAt)}` : task.snoozedUntil ? `\u5230\u671F\uFF1A${formatCompactTime(task.snoozedUntil)}` : task.schedule?.nextRunAt ? `\u4E0B\u6B21\uFF1A${formatRelativeScheduleTime(task.schedule.nextRunAt)}` : "" })
              ] }),
              boundNativeSchedule && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-pills", children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm ap-btn-primary",
                    disabled: busy,
                    onClick: () => void run(() => clientStore.runScheduleNow(boundNativeSchedule.id), "\u5DF2\u89E6\u53D1\u7ACB\u5373\u8FD0\u884C\u4E00\u6B21"),
                    children: [
                      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(PlayIcon, { size: 11 }),
                      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u7ACB\u5373\u8FD0\u884C\u4E00\u6B21" })
                    ]
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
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
                    }, boundNativeSchedule.status === "paused" ? "\u5DF2\u6062\u590D\u5468\u671F\u8C03\u5EA6" : "\u5DF2\u6682\u505C\u5468\u671F\u8C03\u5EA6"),
                    children: boundNativeSchedule.status === "paused" ? "\u6062\u590D\u8C03\u5EA6" : "\u6682\u505C\u8C03\u5EA6"
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                  "button",
                  {
                    type: "button",
                    className: "ap-btn ap-btn-sm ap-btn-ghost",
                    onClick: () => clientStore.openScheduleDrawer(boundNativeSchedule.id),
                    children: "\u7F16\u8F91\u89C4\u5219 / \u8FD0\u884C\u8BB0\u5F55"
                  }
                )
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-drawer-sec-title", children: "\u63CF\u8FF0\u4E0E\u5C5E\u6027" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
              "textarea",
              {
                className: "ap-textarea",
                rows: 4,
                placeholder: "\u8865\u5145 Markdown \u4EFB\u52A1\u63CF\u8FF0\u3001\u4E0A\u4E0B\u6587\u7EBF\u7D22\u6216\u9A8C\u6536\u8981\u6C42\u2026",
                value: description,
                onChange: (e) => setDescription(e.target.value)
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)(DshFormCard, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(DshFormRow, { label: "\u5DE5\u4F5C\u533A", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  searchable: true,
                  ariaLabel: "\u5DE5\u4F5C\u533A",
                  value: cwd,
                  options: workspaceOptions,
                  onChange: setCwd
                }
              ) }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(DshFormRow, { label: "\u4F18\u5148\u7EA7", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  ariaLabel: "\u4F18\u5148\u7EA7",
                  value: String(priority),
                  options: PRIORITY_OPTIONS,
                  onChange: (val) => setPriority(Number(val))
                }
              ) }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(DshFormRow, { label: "\u6A21\u578B", children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  searchable: true,
                  ariaLabel: "\u6A21\u578B",
                  value: modelKey,
                  groups: modelGroups,
                  onChange: setModelKey
                }
              ) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("label", { className: "ap-label", children: "\u4EFB\u52A1\u6280\u80FD" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                SkillPicker,
                {
                  selected: skills,
                  available: catalog?.skills ?? [],
                  memorySkillActive,
                  onChange: setSkills
                }
              )
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { style: { display: "flex", justifyContent: "flex-end" }, children: /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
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
          task.deliverables && task.deliverables.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-drawer-sec-title", children: "\u4EA4\u4ED8\u7269" }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-pills", children: task.deliverables.map((file) => /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "ap-pill", children: file }, file)) })
          ] }),
          task.column !== "done" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-sec-title", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(MessageIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u5411\u5B50\u4F1A\u8BDD\u8865\u5145\u6307\u4EE4" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("form", { onSubmit: (e) => void handleSendReply(e), className: "ap-quick-row", children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(
                "input",
                {
                  className: "ap-input",
                  style: { flex: 1 },
                  placeholder: "\u8865\u5145\u7EC6\u8282\u3001\u7EA0\u504F\u65B9\u5411\u6216\u786E\u8BA4\u65B9\u6848\u2026",
                  value: replyText,
                  onChange: (e) => setReplyText(e.target.value)
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("button", { type: "submit", className: "ap-btn ap-btn-sm ap-btn-primary", disabled: busy || !replyText.trim(), children: [
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)(SendIcon, { size: 12 }),
                /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { children: "\u53D1\u9001" })
              ] })
            ] })
          ] }),
          task.column !== "triage" && /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "ap-drawer-sec", children: [
            /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-drawer-sec-title", children: "\u6700\u8FD1\u5BF9\u8BDD\u5C3E\u6D41" }),
            loadingTail ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-empty-hint", children: "\u6B63\u5728\u52A0\u8F7D\u6700\u8FD1\u5BF9\u8BDD\u2026" }) : turns.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-empty-hint", children: "\u6682\u65E0\u4F1A\u8BDD\u8BB0\u5F55\u3002" }) : /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-tail-list", children: turns.map((turn, idx) => /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: `ap-tail-item ap-tail-${turn.role}`, children: [
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-tail-role", children: turn.role === "user" ? "\u7528\u6237 / \u6307\u4EE4" : "\u5B50\u4F1A\u8BDD" }),
              /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("div", { className: "ap-tail-text", children: turn.text })
            ] }, idx)) })
          ] })
        ] })
      ] })
    }
  );
}

// src/client/components/AutopilotWorkbench.tsx
var import_jsx_runtime11 = require("react/jsx-runtime");
function AutopilotWorkbench({
  useSessions,
  useSessionStatus,
  openSession
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const loadedProposalsCount = useAutopilotStore((s) => s.memoryLibrary.proposals.length);
  const loadedActiveSchedulesCount = useAutopilotStore(
    (s) => s.schedules.items.filter((i) => i.status === "active").length
  );
  const loading = useAutopilotStore((s) => s.loading);
  const error = useAutopilotStore((s) => s.error);
  const activeTab = useAutopilotStore((s) => s.activeTab);
  const selectedTaskId = useAutopilotStore((s) => s.selectedTaskId);
  const selectedScheduleId = useAutopilotStore((s) => s.selectedScheduleId);
  const pendingKey = useSessionStatus ? useSessionStatus(selectNativePendingKey) : "";
  const relevantSessionIds = (0, import_react11.useMemo)(() => {
    const ids = /* @__PURE__ */ new Set();
    if (pendingKey) {
      for (const row of pendingKey.split("")) {
        const sid = row.split("")[0];
        if (sid) ids.add(sid);
      }
    }
    for (const sched of snapshot?.nativeSchedules ?? []) {
      if (sched.target.kind === "session") ids.add(sched.target.sessionId);
      else if (sched.lastDelivery?.targetSessionId) ids.add(sched.lastDelivery.targetSessionId);
    }
    return [...ids].sort();
  }, [pendingKey, snapshot?.nativeSchedules]);
  const sessionMetaKey = useSessions ? useSessions((s) => selectSessionMetaKey(s, relevantSessionIds)) : "";
  const sessionList = (0, import_react11.useMemo)(() => parseSessionMetaKey(sessionMetaKey), [sessionMetaKey]);
  const nativePending = (0, import_react11.useMemo)(
    () => parseNativePendingKey(pendingKey, snapshot?.tasks ?? [], sessionList?.byId),
    [pendingKey, snapshot?.tasks, sessionList]
  );
  (0, import_react11.useEffect)(() => {
    void clientStore.ensureCatalog();
  }, []);
  const pendingProposalsCount = loadedProposalsCount || snapshot?.memory.pendingProposalsCount || snapshot?.memory.candidates.length || 0;
  const activeAutomationsCount = (0, import_react11.useMemo)(() => {
    if (loadedActiveSchedulesCount > 0) return loadedActiveSchedulesCount;
    const unbound = (snapshot?.nativeSchedules ?? []).filter((s) => s.status === "active").length;
    const bound = (snapshot?.tasks ?? []).filter((t) => t.schedule?.scheduleId && !t.schedule.paused && t.column !== "done").length;
    return unbound + bound;
  }, [loadedActiveSchedulesCount, snapshot?.nativeSchedules, snapshot?.tasks]);
  const masterId = snapshot?.masterSessionId || "autopilot-master";
  const telemetry = snapshot?.telemetry;
  const kvBadgeText = telemetry ? telemetry.cacheHitRate !== void 0 ? `KV ${Math.round(telemetry.cacheHitRate * 100)}%` : telemetry.promptEvals > 0 ? `\u524D\u7F00\u53D8 ${telemetry.promptMutations}/${telemetry.promptEvals}` : null : null;
  const kvBadgeTitle = telemetry ? [
    `\u603B\u7BA1\u524D\u7F00\u6C42\u503C ${telemetry.promptEvals} \u6B21\uFF08\u53D8\u66F4 ${telemetry.promptMutations} \u6B21\uFF0C\u9759\u6001\u53D8 ${telemetry.staticMutations} / \u52A8\u6001\u53D8 ${telemetry.dynamicMutations}\uFF0C\u5355\u8F6E\u5CF0\u503C ${telemetry.maxEvalsPerRun} \u6B21\uFF09`,
    telemetry.usageSamples > 0 ? `KV \u547D\u4E2D ${telemetry.totalCacheHitTokens} / \u5931\u914D ${telemetry.totalCacheMissTokens} tokens\uFF08\u6837\u672C ${telemetry.usageSamples} \u6B21\uFF09` : "\u6682\u672A\u5728\u603B\u7BA1\u4F1A\u8BDD\u4E8B\u4EF6\u4E2D\u89C2\u6D4B\u5230\u7F13\u5B58 token usage \u5B57\u6BB5\uFF08\u8BE6\u60C5\u89C1 /api/autopilot/telemetry\uFF09",
    telemetry.triageRuns && telemetry.triageRuns > 0 ? `\u5DE1\u68C0\u5206\u8BCA ${telemetry.triageRuns} \u6B21\uFF08\u62E6\u622A NO_ACTION ${telemetry.triageNoActionCount ?? 0} / \u5347\u7EA7 ${telemetry.triageEscalatedCount ?? 0}\uFF09` : ""
  ].filter(Boolean).join("\n") : void 0;
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "ap-page", "data-autopilot-workbench": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("header", { className: "ap-header", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "ap-brand", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(KanbanIcon, { size: 16 }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "ap-brand-title", children: "\u770B\u677F\uFF08\u81EA\u52A8\u5316\u4EFB\u52A1\uFF09" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("nav", { className: "ap-segmented", "aria-label": "Autopilot \u89C6\u56FE\u5207\u6362", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "button",
          {
            type: "button",
            className: `ap-seg-btn${activeTab === "kanban" ? " active" : ""}`,
            onClick: () => clientStore.setActiveTab("kanban"),
            children: "\u4EFB\u52A1\u770B\u677F"
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
          "button",
          {
            type: "button",
            className: `ap-seg-btn${activeTab === "automation" ? " active" : ""}`,
            onClick: () => clientStore.setActiveTab("automation"),
            children: [
              "\u81EA\u52A8\u5316\u4EFB\u52A1",
              activeAutomationsCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "ap-count-pill", children: activeAutomationsCount })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
          "button",
          {
            type: "button",
            className: `ap-seg-btn${activeTab === "memory" ? " active" : ""}`,
            onClick: () => clientStore.setActiveTab("memory"),
            children: [
              "\u8BB0\u5FC6\u4E2D\u5FC3",
              pendingProposalsCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "ap-count-pill", children: pendingProposalsCount })
            ]
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { style: { flex: 1 } }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "ap-header-actions", children: [
        kvBadgeText && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "span",
          {
            className: "ap-chip",
            title: kvBadgeTitle,
            "data-kv-telemetry": "",
            style: { fontVariantNumeric: "tabular-nums", cursor: "default" },
            children: kvBadgeText
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-ghost",
            onClick: () => openSession(masterId),
            title: "\u6253\u5F00\u603B\u7BA1\u5168\u5C4F\u5BF9\u8BDD\u4F1A\u8BDD",
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(ExternalLinkIcon, { size: 13 }),
              /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { children: "\u603B\u7BA1\u5BF9\u8BDD" })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          DshSplitButton,
          {
            label: "\u65B0\u5EFA",
            icon: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(PlusIcon, { size: 13 }),
            onClick: () => clientStore.setCreateModalOpen(true, activeTab === "automation" ? "once" : "running"),
            menuItems: [
              {
                label: "\u624B\u52A8\u521B\u5EFA\u770B\u677F\u4EFB\u52A1",
                description: "\u7ACB\u5373\u6D3E\u53D1\u5B50\u4F1A\u8BDD\u6216\u653E\u5165\u5206\u8BCA\u5217",
                onClick: () => clientStore.setCreateModalOpen(true, "running")
              },
              {
                label: "\u624B\u52A8\u521B\u5EFA\u81EA\u52A8\u5316 / \u5B9A\u65F6\u4EFB\u52A1",
                description: "\u8BBE\u7F6E\u4E00\u6B21\u6027\u5B9A\u65F6\u6216\u5468\u671F\u8C03\u5EA6\u89C4\u5219",
                onClick: () => clientStore.setCreateModalOpen(true, "once")
              },
              {
                label: "\u5728\u603B\u7BA1\u4F1A\u8BDD\u4E2D\u521B\u5EFA",
                description: "\u76F4\u63A5\u53E3\u5934\u544A\u8BC9\u603B\u7BA1\u52A9\u7406\u81EA\u52A8\u6392\u671F\u4E0E\u62C6\u5355",
                onClick: () => openSession(masterId)
              }
            ]
          }
        )
      ] })
    ] }),
    loading && !snapshot && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { className: "ap-placeholder-box", children: "\u6B63\u5728\u52A0\u8F7D\u603B\u7BA1\u52A9\u7406\u72B6\u6001\u2026" }),
    !loading && error && !snapshot && /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "ap-placeholder-box", children: [
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "ap-card-error-text", children: [
        "\u52A0\u8F7D\u5931\u8D25\uFF1A",
        error
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { type: "button", className: "ap-btn", onClick: () => void clientStore.refreshAll(), children: "\u91CD\u8BD5" }) })
    ] }),
    snapshot && activeTab === "kanban" && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(KanbanBoard, { sessions: sessionList, nativePending, openSession }),
    snapshot && activeTab === "automation" && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(AutomationView, { openSession }),
    snapshot && activeTab === "memory" && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(MemoryHub, {}),
    snapshot && selectedTaskId && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(TaskDrawer, { taskId: selectedTaskId, openSession }),
    snapshot && selectedScheduleId && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(ScheduleDetailDrawer, { scheduleId: selectedScheduleId, openSession })
  ] });
}

// src/client/components/AutopilotSettingsSection.tsx
var import_react12 = require("react");
var import_jsx_runtime12 = require("react/jsx-runtime");
var MODEL_ROLES = [
  ["masterModel", "\u603B\u7BA1\u52A9\u7406", "\u8D1F\u8D23\u7EDF\u7B79\u591A\u5DE5\u4F5C\u533A\u4E0E\u62C6\u6D3E\u4EFB\u52A1", "\u8DDF\u968F DSH \u5168\u5C40"],
  ["workerDefaultModel", "\u5B50\u4EFB\u52A1\u9ED8\u8BA4", "\u65B0\u5EFA\u770B\u677F\u5B50\u4F1A\u8BDD\u9ED8\u8BA4\u4F7F\u7528\u7684\u6A21\u578B", "\u8DDF\u968F DSH \u5168\u5C40"],
  ["triageModel", "\u5DE1\u68C0\u5206\u8BCA", "\u540E\u53F0\u4F4E\u6210\u672C\u4E34\u65F6\u4F1A\u8BDD\uFF0C\u8FC7\u6EE4\u65E0\u5173\u566A\u58F0", "\u8DDF\u968F\u5B50\u4EFB\u52A1\u9ED8\u8BA4\u6A21\u578B"],
  ["memoryModel", "\u8BB0\u5FC6\u6574\u7406\u4E0E\u753B\u50CF", "\u65C1\u8DEF\u8BB0\u5FC6\u63D0\u70BC\u4E0E\u9879\u76EE\u753B\u50CF\u751F\u6210\u6A21\u578B", "\u8DDF\u968F\u5DE1\u68C0 / \u5B50\u4EFB\u52A1\u6A21\u578B"]
];
function AutopilotSettingsSection({
  openMemoryFile
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const catalogError = useAutopilotStore((s) => s.catalogError);
  const loadError = useAutopilotStore((s) => s.error);
  const [bootstrapBusy, setBootstrapBusy] = (0, import_react12.useState)(false);
  const [profileBusyCwd, setProfileBusyCwd] = (0, import_react12.useState)(null);
  const [message, setMessage] = (0, import_react12.useState)("");
  const [status, setStatus] = (0, import_react12.useState)(null);
  (0, import_react12.useEffect)(() => {
    let active = true;
    void clientStore.ensureCatalog();
    getBootstrapStatus().then(
      (value) => {
        if (active) setStatus(value);
      },
      (error) => {
        if (active) setMessage(error.message);
      }
    );
    return () => {
      active = false;
    };
  }, []);
  const workspaceOptions = (0, import_react12.useMemo)(() => {
    const map = /* @__PURE__ */ new Map();
    const add = (path, title) => {
      if (!path?.trim() || map.has(path)) return;
      map.set(path, title && title !== path ? `${title} (${shortPath(path)})` : shortPath(path));
    };
    for (const w of snapshot?.workspaces ?? []) add(w.path, w.title);
    for (const w of catalog?.workspaces ?? []) add(w.path, w.title);
    if (snapshot?.settings.defaultCwd) add(snapshot.settings.defaultCwd);
    if (snapshot?.defaultCwd) add(snapshot.defaultCwd);
    for (const t of snapshot?.tasks ?? []) add(t.cwd);
    return [...map.entries()].map(([value, label]) => ({ value, label, description: value }));
  }, [snapshot, catalog]);
  const modelGroupsFor = (fallback) => {
    const groups = [{ label: "", options: [{ value: "", label: fallback }] }];
    for (const group of catalog?.models?.groups ?? []) {
      groups.push({
        label: group.name || group.id,
        options: group.models.map((m) => ({
          value: `${group.id}/${m.id}`,
          label: m.name || m.id,
          description: `${group.id}/${m.id}`
        }))
      });
    }
    return groups;
  };
  const patch = async (values) => {
    setMessage("");
    try {
      await clientStore.patchSettings(values);
    } catch (error) {
      setMessage(`\u4FDD\u5B58\u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`);
    }
  };
  const runBootstrapAction = async (generateMissingProfiles, ensureMaster, okText) => {
    if (bootstrapBusy) return;
    setBootstrapBusy(true);
    setMessage("");
    try {
      const next = await runBootstrap(generateMissingProfiles, ensureMaster);
      setStatus(next);
      setMessage(okText);
    } catch (error) {
      setMessage(`\u64CD\u4F5C\u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBootstrapBusy(false);
    }
  };
  const handleRequestProfile = async (cwd, title) => {
    if (profileBusyCwd) return;
    setProfileBusyCwd(cwd);
    setMessage("");
    try {
      const res = await clientStore.requestWorkspaceProfile(cwd, title);
      setMessage(`\u5DF2\u6D3E\u53D1\u753B\u50CF\u751F\u6210\u4EFB\u52A1\u300C${res.task.title}\u300D\uFF0C\u5B8C\u6210\u540E\u63D0\u6848\u5C06\u8FDB\u5165\u8BB0\u5FC6\u4E2D\u5FC3\u5F85\u5BA1\u533A`);
      setStatus(await getBootstrapStatus());
    } catch (error) {
      setMessage(`\u6D3E\u53D1\u753B\u50CF\u5931\u8D25\uFF1A${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setProfileBusyCwd(null);
    }
  };
  if (!snapshot) {
    return /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-placeholder-box", children: loadError || "\u6B63\u5728\u8BFB\u53D6\u81EA\u52A8\u6321\u8BBE\u7F6E\u2026" });
  }
  const { settings } = snapshot;
  const workspaces = status?.workspaces ?? [];
  const missingProfileCount = workspaces.filter((ws) => !ws.profileReady && !ws.pendingProfileProposal).length;
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-settings", "data-autopilot-settings": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("header", { className: "ap-set-header", children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("h2", { className: "ap-set-title", children: "\u81EA\u52A8\u6321" }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: "ap-set-intro", children: "\u96C6\u4E2D\u914D\u7F6E\u603B\u7BA1\u8C03\u5EA6\u3001\u89D2\u8272\u6A21\u578B\u3001\u53CC\u8F68\u6587\u4EF6\u8BB0\u5FC6\uFF0C\u4EE5\u53CA 0-Token \u5DE5\u4F5C\u533A\u8BB0\u5FC6\u6A21\u677F\u521D\u59CB\u5316\u4E0E\u9879\u76EE\u753B\u50CF\u3002" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("section", { className: "ap-set-group", children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-group-title", children: "\u5DE5\u4F5C\u533A\u4E0E\u8C03\u5EA6" }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row-text", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-title", children: "\u7531\u603B\u7BA1\u81EA\u52A8\u9009\u62E9\u5DE5\u4F5C\u533A" }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-desc", children: "\u6D3E\u53D1\u4EFB\u52A1\u672A\u6307\u5B9A\u76EE\u5F55\u65F6\uFF0C\u7531\u603B\u7BA1\u7ED3\u5408\u5DE5\u4F5C\u533A\u753B\u50CF\u81EA\u52A8\u5339\u914D\u6700\u5408\u9002\u7684\u9879\u76EE\u76EE\u5F55" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-control", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            DshSwitch,
            {
              ariaLabel: "\u7531\u603B\u7BA1\u81EA\u52A8\u9009\u62E9\u5DE5\u4F5C\u533A",
              checked: settings.autoSelectWorkspace !== false,
              onChange: (checked) => void patch({ autoSelectWorkspace: checked })
            }
          ) })
        ] }),
        settings.autoSelectWorkspace === false && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row-text", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-title", children: "\u9ED8\u8BA4\u76EE\u5F55" }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-desc", children: "\u65B0\u5EFA\u5B50\u4EFB\u52A1\u65F6\u9ED8\u8BA4\u843D\u5165\u7684\u5DE5\u4F5C\u533A\u76EE\u5F55" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-control", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            DshSelect,
            {
              className: "ap-set-select",
              align: "end",
              searchable: true,
              ariaLabel: "\u9ED8\u8BA4\u76EE\u5F55",
              value: settings.defaultCwd || snapshot.defaultCwd,
              options: workspaceOptions,
              onChange: (value) => void patch({ defaultCwd: value })
            }
          ) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row-text", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-title", children: "\u5F00\u542F\u5DE1\u68C0\u5206\u8BCA" }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-desc", children: "\u540E\u53F0\u5FC3\u8DF3\u4E0E\u5916\u90E8\u4E8B\u4EF6\u5148\u7ECF\u4E34\u65F6\u5206\u8BCA\u4F1A\u8BDD\u8FC7\u6EE4\uFF0C\u4EC5\u5FC5\u8981\u65F6\u5524\u9192\u603B\u7BA1" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-control", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            DshSwitch,
            {
              ariaLabel: "\u5F00\u542F\u5DE1\u68C0\u5206\u8BCA",
              checked: settings.triageEnabled !== false,
              onChange: (checked) => void patch({ triageEnabled: checked })
            }
          ) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row-text", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-title", children: "\u5B50\u4EFB\u52A1\u5B8C\u6210\u65F6\u5524\u9192\u603B\u7BA1" }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-desc", children: "\u5173\u95ED\u65F6\u7ED3\u679C\u76F4\u63A5\u6D6E\u56DE\u770B\u677F\u5F85\u9A8C\u6536\uFF0C\u4E0D\u989D\u5916\u6D88\u8017\u603B\u7BA1\u4E0A\u4E0B\u6587" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-control", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            DshSwitch,
            {
              ariaLabel: "\u5B50\u4EFB\u52A1\u5B8C\u6210\u65F6\u5524\u9192\u603B\u7BA1",
              checked: settings.wakeMasterOnWorkerDone,
              onChange: (checked) => void patch({ wakeMasterOnWorkerDone: checked })
            }
          ) })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("section", { className: "ap-set-group", children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-group-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-group-title", children: "\u89D2\u8272\u6A21\u578B" }),
        catalogError && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { style: { display: "inline-flex", alignItems: "center", gap: 8, fontSize: 12 }, role: "alert", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { style: { color: "var(--dsw-alias-state-error-primary, #cf222e)" }, children: [
            "\u6A21\u578B\u76EE\u5F55\u8BFB\u53D6\u5931\u8D25 \xB7 ",
            catalogError
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              onClick: () => void clientStore.refreshCatalog(),
              children: "\u91CD\u8BD5\u8BFB\u53D6"
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-card", children: MODEL_ROLES.map(([key, label, desc, fallback]) => /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row-text", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-title", children: label }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-desc", children: desc })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-control", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
          DshSelect,
          {
            className: "ap-set-select",
            align: "end",
            searchable: true,
            disabled: !catalog,
            ariaLabel: label,
            value: encodeModelKey(settings[key]),
            groups: modelGroupsFor(fallback),
            onChange: (value) => void patch({ [key]: decodeModelKey(value) ?? null })
          }
        ) })
      ] }, key)) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("section", { className: "ap-set-group", children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-group-title", children: "\u53CC\u8F68\u6587\u4EF6\u8BB0\u5FC6" }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row-text", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-title", children: "\u5411\u603B\u7BA1\u548C\u5B50\u4EFB\u52A1\u6CE8\u5165 autopilot-memory" }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: "ap-set-row-desc", children: [
              "\u540C\u65F6\u4FDD\u7559\u5728 DSH \u5168\u5C40 ",
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "/" }),
              " \u6280\u80FD\u83DC\u5355\uFF1B\u5355\u4EFB\u52A1\u989D\u5916\u6280\u80FD\u53EF\u5728\u770B\u677F\u65B0\u5EFA\u4EFB\u52A1\u6216\u8BE6\u60C5\u62BD\u5C49\u4E2D\u6309\u9700\u6DFB\u52A0"
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-control", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            DshSwitch,
            {
              ariaLabel: "\u5411\u603B\u7BA1\u548C\u5B50\u4EFB\u52A1\u6CE8\u5165 autopilot-memory",
              checked: settings.memorySkillEnabled !== false,
              onChange: (checked) => void patch({ memorySkillEnabled: checked })
            }
          ) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-row", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-info-box", style: { padding: 0 }, "data-dual-memory-guide": "", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("strong", { children: "\u6743\u9650\u5206\u754C\uFF08\u5BF9\u9F50 Magpie\uFF09\uFF1A" }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "runtime/" }),
          " \u4E3A",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("strong", { children: "\u7CFB\u7EDF A \u8FD0\u884C\u6001\u5DE5\u4F5C\u8BB0\u5FC6" }),
          "\uFF08",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "dispatch_state.md" }),
          " /",
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "board.md" }),
          " / ",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "scratchpad.md" }),
          "\uFF0CAgent \u81EA\u884C\u5B9E\u65F6\u8BFB\u5199\u3001\u65E0\u9700\u5BA1\u6279\uFF09\uFF1B",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "long_term/" }),
          " \u4E3A",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("strong", { children: "\u7CFB\u7EDF B \u957F\u671F\u6C89\u6DC0\u8BB0\u5FC6" }),
          "\uFF08",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "profile.md" }),
          " /",
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "rules.md" }),
          " / \u5168\u5C40\u753B\u50CF\uFF0C\u4EC5\u4F60\u624B\u52A8\u7F16\u8F91\u6216\u5BA1\u6279\u63D0\u6848\u5165\u5E93\uFF0C\u81EA\u52A8 Git \u5BA1\u8BA1\uFF09\uFF1B\u65C1\u8DEF\u63D0\u70BC\u53EA\u5199",
          " ",
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("code", { children: "inbox/pending/" }),
          "\u3002"
        ] }) })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("section", { className: "ap-set-group", "data-workspace-profiles": "", children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-group-head", children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-group-title", children: "\u521D\u59CB\u5316\u4E0E\u5DE5\u4F5C\u533A\u8BB0\u5FC6" }),
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { style: { display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-ghost",
              disabled: bootstrapBusy,
              onClick: () => void (async () => {
                setBootstrapBusy(true);
                try {
                  setStatus(await getBootstrapStatus());
                } catch (err) {
                  setMessage(err instanceof Error ? err.message : String(err));
                } finally {
                  setBootstrapBusy(false);
                }
              })(),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(RefreshIcon, { size: 12 }),
                /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { children: "\u5237\u65B0\u81EA\u68C0" })
              ]
            }
          ),
          missingProfileCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm",
              disabled: bootstrapBusy,
              onClick: () => void runBootstrapAction(
                true,
                false,
                `\u5DF2\u4E3A ${missingProfileCount} \u4E2A\u5F85\u586B\u5145\u5DE5\u4F5C\u533A\u6D3E\u53D1 AI \u753B\u50CF\u751F\u6210\u4EFB\u52A1`
              ),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(SparklesIcon, { size: 12 }),
                /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { children: [
                  "AI \u586B\u5145\u7F3A\u5931\u753B\u50CF (",
                  missingProfileCount,
                  ")"
                ] })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-sm ap-btn-primary",
              disabled: bootstrapBusy,
              onClick: () => void runBootstrapAction(
                false,
                true,
                "\u5DF2\u5B8C\u6210 0-Token \u521D\u59CB\u5316\uFF1A\u5168\u90E8\u5DE5\u4F5C\u533A 4 \u4EFD\u8BB0\u5FC6\u6A21\u677F\u4E0E\u603B\u7BA1\u4F1A\u8BDD\u5747\u5DF2\u5C31\u7EEA"
              ),
              children: bootstrapBusy ? "\u521D\u59CB\u5316\u4E2D\u2026" : "\u4E00\u952E\u521D\u59CB\u5316 (0 Token)"
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-card", children: [
        /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row", children: [
          /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-row-text", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: "ap-set-row-title", style: { display: "inline-flex", alignItems: "center", gap: 8 }, children: [
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: `ap-status-dot ${status?.masterReady ? "ap-status-dot-ok" : "ap-status-dot-muted"}` }),
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { children: "\u603B\u7BA1\u52A9\u7406\u4F1A\u8BDD" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-desc", children: status?.masterReady ? "\u5DF2\u5C31\u7EEA \xB7 \u5168\u5C40 4 \u4EFD\u8BB0\u5FC6\u6587\u4EF6\u4E0E\u5DE5\u4F5C\u533A 4 \u4EFD\u6A21\u677F\uFF08profile / rules / board / scratchpad\uFF09\u652F\u6301 0-Token \u4E00\u952E\u8865\u9F50" : "\u5C1A\u672A\u521D\u59CB\u5316 \xB7 \u70B9\u51FB\u300C\u4E00\u952E\u521D\u59CB\u5316 (0 Token)\u300D\u5373\u53EF\u8865\u9F50\u5168\u90E8\u9AA8\u67B6\u6587\u4EF6\u4E0E\u603B\u7BA1\u4F1A\u8BDD" })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: `ap-pill${status?.masterReady ? " ap-pill-ok" : ""}`, children: status?.masterReady ? "\u5DF2\u5C31\u7EEA" : "\u672A\u521B\u5EFA" })
        ] }),
        workspaces.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("div", { className: "ap-set-row", children: /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-row-desc", children: "\u6682\u672A\u68C0\u6D4B\u5230\u5DF2\u6CE8\u518C\u5DE5\u4F5C\u533A\uFF0C\u5728 DSH \u6DFB\u52A0\u9879\u76EE\u76EE\u5F55\u540E\u4F1A\u81EA\u52A8\u51FA\u73B0\u4E8E\u6B64\u3002" }) }) : workspaces.map((ws) => {
          const templateCount = Number(Boolean(ws.boardReady)) + Number(Boolean(ws.scratchpadReady)) + Number(Boolean(ws.rulesReady)) + Number(Boolean(ws.profileFileReady));
          const wsTitle = ws.title || ws.cwd.split("/").filter(Boolean).pop() || ws.cwd;
          const isBusy = profileBusyCwd === ws.cwd;
          return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-ws-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-ws-meta", children: [
              /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "ap-set-ws-name", children: [
                /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
                  "span",
                  {
                    className: `ap-status-dot ${ws.profileReady ? "ap-status-dot-ok" : templateCount === 4 ? "ap-status-dot-warn" : "ap-status-dot-muted"}`
                  }
                ),
                /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { children: wsTitle }),
                /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("span", { className: "ap-pill", children: [
                  "\u6A21\u677F ",
                  templateCount,
                  "/4"
                ] }),
                /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: `ap-pill${ws.profileReady ? " ap-pill-ok" : ws.pendingProfileProposal ? " ap-pill-accent" : ""}`, children: ws.profileReady ? "\u753B\u50CF\u5DF2\u586B\u5145" : ws.pendingProfileProposal ? "\u753B\u50CF\u5F85\u5BA1\u6279" : "\u753B\u50CF\u5F85\u586B\u5145" })
              ] }),
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "ap-set-ws-path", title: ws.cwd, children: ws.cwd })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { style: { display: "inline-flex", alignItems: "center", gap: 6 }, children: [
              (ws.profileReady || ws.profileFileReady) && openMemoryFile && /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm ap-btn-ghost",
                  onClick: () => openMemoryFile(ws.profileRelPath),
                  children: [
                    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(ExternalLinkIcon, { size: 12 }),
                    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { children: "\u67E5\u770B" })
                  ]
                }
              ),
              /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
                "button",
                {
                  type: "button",
                  className: "ap-btn ap-btn-sm",
                  disabled: isBusy || bootstrapBusy,
                  onClick: () => void handleRequestProfile(ws.cwd, wsTitle),
                  children: isBusy ? "\u6D3E\u53D1\u4E2D\u2026" : ws.profileReady ? "\u5237\u65B0\u63D0\u6848" : "AI \u751F\u6210\u753B\u50CF"
                }
              )
            ] })
          ] }, ws.cwd);
        })
      ] })
    ] }),
    message && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("output", { role: "status", className: "ap-set-status-msg", children: message })
  ] });
}

// src/client/components/GlobalOverlay.tsx
var import_react14 = require("react");
var import_react_dom = require("react-dom");

// src/client/components/CreateTaskModal.tsx
var import_react13 = require("react");
var import_jsx_runtime13 = require("react/jsx-runtime");
var RECUR_FREQ_OPTIONS = [
  { value: "daily", label: "\u6BCF\u5929" },
  { value: "weekly", label: "\u6BCF\u5468" },
  { value: "monthly", label: "\u6BCF\u6708" },
  { value: "hourly", label: "\u6BCF\u5C0F\u65F6" },
  { value: "minutely", label: "\u6BCF\u5206\u949F" },
  { value: "cron", label: "Cron \u8868\u8FBE\u5F0F" },
  { value: "rrule", label: "\u81EA\u5B9A\u4E49 RRULE" }
];
var PRIORITY_OPTIONS2 = [
  { value: "0", label: "\u666E\u901A" },
  { value: "1", label: "\u8F83\u9AD8 (P1)" },
  { value: "2", label: "\u7D27\u6025 (P2)" }
];
var TARGET_OPTIONS = [
  { value: "kanban", label: "\u770B\u677F\u4E13\u5C5E\u5B50\u4F1A\u8BDD\uFF08\u63A8\u8350\uFF09", description: "\u751F\u6210\u770B\u677F\u4EFB\u52A1\u5361\u7247\u5E76\u7ED1\u5B9A\u72EC\u7ACB\u5B50\u4F1A\u8BDD\uFF0C\u652F\u6301\u9A8C\u6536\u4E0E\u8FFD\u8E2A" },
  { value: "new_once", label: "\u65B0\u5EFA\u4F1A\u8BDD\u5E76\u590D\u7528", description: "\u9996\u6B21\u8FD0\u884C\u65F6\u521B\u5EFA\u539F\u751F\u4F1A\u8BDD\uFF0C\u4E4B\u540E\u6CBF\u7528" },
  { value: "new", label: "\u6BCF\u6B21\u65B0\u5EFA\u4F1A\u8BDD", description: "\u6BCF\u6B21\u89E6\u53D1\u90FD\u521B\u5EFA\u5168\u65B0\u72EC\u7ACB\u4F1A\u8BDD" },
  { value: "master", label: "\u53D1\u9001\u7ED9\u603B\u7BA1\u52A9\u7406", description: "\u5230\u70B9\u76F4\u63A5\u5728\u603B\u7BA1\u52A9\u7406\u4F1A\u8BDD\u4E2D\u89E6\u53D1" }
];
function CreateTaskModal() {
  const open = useAutopilotStore((s) => s.createModalOpen);
  const initialMode = useAutopilotStore((s) => s.createModalMode);
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const catalog = useAutopilotStore((s) => s.catalog);
  const schedules = useAutopilotStore((s) => s.schedules);
  const [mode, setMode] = (0, import_react13.useState)("running");
  const [title, setTitle] = (0, import_react13.useState)("");
  const [description, setDescription] = (0, import_react13.useState)("");
  const [cwd, setCwd] = (0, import_react13.useState)("");
  const [priority, setPriority] = (0, import_react13.useState)(0);
  const [selectedSkills, setSelectedSkills] = (0, import_react13.useState)([]);
  const [modelKey, setModelKey] = (0, import_react13.useState)("");
  const [effort, setEffort] = (0, import_react13.useState)("");
  const [showAdvanced, setShowAdvanced] = (0, import_react13.useState)(false);
  const [targetKind, setTargetKind] = (0, import_react13.useState)("kanban");
  const [oncePreset, setOncePreset] = (0, import_react13.useState)("custom");
  const [onceAction, setOnceAction] = (0, import_react13.useState)("wake_worker");
  const [scheduleDraft, setScheduleDraft] = (0, import_react13.useState)(() => defaultScheduleFormDraft());
  const [submitting, setSubmitting] = (0, import_react13.useState)(false);
  const [errorMsg, setErrorMsg] = (0, import_react13.useState)(null);
  const titleRef = (0, import_react13.useRef)(null);
  (0, import_react13.useEffect)(() => {
    if (!open) return;
    const baseDraft = defaultScheduleFormDraft();
    setMode(initialMode);
    setTitle("");
    setDescription("");
    setPriority(0);
    setCwd(snapshot?.settings.autoSelectWorkspace === false ? snapshot.settings.defaultCwd || "" : "");
    setSelectedSkills([]);
    setModelKey(encodeModelKey(snapshot?.settings.workerDefaultModel));
    setEffort(snapshot?.settings.workerDefaultModel?.reasoningEffort ?? "");
    setShowAdvanced(false);
    setTargetKind("kanban");
    setOncePreset("custom");
    setOnceAction("wake_worker");
    setScheduleDraft({
      ...baseDraft,
      frequency: initialMode === "recurring" ? "daily" : "once"
    });
    setErrorMsg(null);
    const id = typeof window !== "undefined" ? window.setTimeout(() => titleRef.current?.focus(), 20) : void 0;
    return () => {
      if (id !== void 0) window.clearTimeout(id);
    };
  }, [open, initialMode]);
  const workspaceOptions = (0, import_react13.useMemo)(() => {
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
    return [
      { value: "", label: "\u81EA\u52A8\uFF08\u7531\u603B\u7BA1\u6839\u636E\u4EFB\u52A1\u9009\u62E9\uFF09" },
      ...[...map.entries()].map(([value, label]) => ({ value, label, description: value }))
    ];
  }, [catalog, snapshot]);
  const modelGroups = (0, import_react13.useMemo)(() => {
    const groups = [
      { label: "", options: [{ value: "", label: "\u8DDF\u968F\u5B50\u4EFB\u52A1\u9ED8\u8BA4\u6A21\u578B" }] }
    ];
    for (const g of catalog?.models?.groups ?? []) {
      groups.push({
        label: g.name || g.id,
        options: g.models.map((m) => ({
          value: `${g.id}/${m.id}`,
          label: m.name || m.id,
          description: `${g.id}/${m.id}`
        }))
      });
    }
    return groups;
  }, [catalog]);
  const availableEfforts = (0, import_react13.useMemo)(() => {
    if (!modelKey || !catalog?.models?.groups) return [];
    const spec = decodeModelKey(modelKey);
    if (!spec) return [];
    const grp = catalog.models.groups.find((g) => g.id === spec.provider);
    const mod = grp?.models.find((m) => m.id === spec.model);
    const list = [...mod?.reasoning?.supportedEfforts ?? mod?.reasoning?.efforts ?? []];
    if (!list.length) return [];
    return [{ value: "", label: "\u9ED8\u8BA4" }, ...list.map((ef) => ({ value: ef, label: ef }))];
  }, [modelKey, catalog]);
  const timezoneOptions = (0, import_react13.useMemo)(() => {
    const list = COMMON_TIMEZONES.map((z) => ({ value: z.value, label: z.label }));
    if (scheduleDraft.timeZone && !list.some((z) => z.value === scheduleDraft.timeZone)) {
      list.unshift({ value: scheduleDraft.timeZone, label: scheduleDraft.timeZone });
    }
    return list;
  }, [scheduleDraft.timeZone]);
  if (!open) return null;
  const isScheduledMode = mode === "once" || mode === "recurring";
  const memorySkillActive = snapshot?.settings.memorySkillEnabled !== false;
  const toggleWeekday = (num) => {
    setScheduleDraft((prev) => {
      const next = prev.weekdays.includes(num) ? prev.weekdays.filter((d) => d !== num) : [...prev.weekdays, num].sort((a, b) => a - b);
      return { ...prev, weekdays: next.length ? next : prev.weekdays };
    });
  };
  const handleModeSwitch = (next) => {
    setMode(next);
    if (next === "once") {
      setScheduleDraft((prev) => ({ ...prev, frequency: "once" }));
    } else if (next === "recurring" && scheduleDraft.frequency === "once") {
      setScheduleDraft((prev) => ({ ...prev, frequency: "daily" }));
    }
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const model = modelKey ? decodeModelKey(modelKey) : void 0;
      const cleanPrompt = description.trim() || title.trim();
      const base = {
        title: title.trim(),
        prompt: cleanPrompt,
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
        if (schedules.available && onceAction === "wake_worker") {
          let timing;
          let summary;
          if (oncePreset === "custom") {
            const built = buildScheduleTimingPayload({ ...scheduleDraft, frequency: "once" });
            timing = built.timing;
            summary = built.summary;
          } else {
            const targetIso = computeSnoozeIso(oncePreset);
            timing = { kind: "at", at: targetIso };
            summary = "\u4EC5\u4E00\u6B21\u5B9A\u65F6";
          }
          if (targetKind !== "kanban") {
            const target = targetKind === "master" ? { kind: "master" } : targetKind === "new_once" ? { kind: "new_once", create: cwd ? { cwd } : {} } : { kind: "new", create: cwd ? { cwd } : {} };
            await clientStore.createSchedule({ title: base.title, prompt: cleanPrompt, timing, target });
          } else {
            await clientStore.createTask({
              ...base,
              startMode: "later",
              schedule: { mode: "once", summary, timing }
            });
          }
        } else {
          let targetIso;
          if (oncePreset === "custom") {
            targetIso = zonedReminderIso(scheduleDraft);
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
        }
      } else {
        const built = buildScheduleTimingPayload(scheduleDraft);
        if (targetKind !== "kanban") {
          const target = targetKind === "master" ? { kind: "master" } : targetKind === "new_once" ? { kind: "new_once", create: cwd ? { cwd } : {} } : { kind: "new", create: cwd ? { cwd } : {} };
          await clientStore.createSchedule({
            title: base.title,
            prompt: cleanPrompt,
            timing: built.timing,
            target
          });
        } else {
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
      }
      clientStore.setCreateModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
    "div",
    {
      className: "ap-modal-backdrop",
      onClick: (e) => {
        if (e.target === e.currentTarget) clientStore.setCreateModalOpen(false);
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("form", { className: "ap-modal", "data-create-task-modal": "", onSubmit: (e) => void handleSubmit(e), children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "ap-modal-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("strong", { className: "ap-modal-title", children: isScheduledMode ? "\u624B\u52A8\u521B\u5EFA\u81EA\u52A8\u5316\u4EFB\u52A1" : "\u65B0\u5EFA\u770B\u677F\u5F85\u529E" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "button",
            {
              type: "button",
              className: "ap-icon-btn",
              "aria-label": "\u5173\u95ED",
              onClick: () => clientStore.setCreateModalOpen(false),
              children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(XIcon, { size: 15 })
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "ap-mode-grid", role: "radiogroup", "aria-label": "\u6267\u884C\u4E0E\u65F6\u95F4\u7ED1\u5B9A\u6A21\u5F0F", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-mode-card${mode === "running" ? " active" : ""}`,
              onClick: () => handleModeSwitch("running"),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(PlayIcon, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "ap-mode-label", children: "\u7ACB\u5373\u6267\u884C" }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "ap-mode-desc", children: "\u7ACB\u523B\u6D3E\u53D1\u5B50\u4F1A\u8BDD" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-mode-card${mode === "triage" ? " active" : ""}`,
              onClick: () => handleModeSwitch("triage"),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(LayersIcon, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "ap-mode-label", children: "\u5148\u653E\u5206\u8BCA" }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "ap-mode-desc", children: "\u8BB0\u5F55\u60F3\u6CD5\u5F85\u5B8C\u5584" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-mode-card${mode === "once" ? " active" : ""}`,
              onClick: () => handleModeSwitch("once"),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(ClockIcon, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "ap-mode-label", children: "\u4EC5\u4E00\u6B21\u5B9A\u65F6" }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "ap-mode-desc", children: "\u6307\u5B9A\u65E5\u671F\u65F6\u95F4\u89E6\u53D1" })
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-mode-card${mode === "recurring" ? " active" : ""}`,
              onClick: () => handleModeSwitch("recurring"),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(RepeatIcon, { size: 14 }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "ap-mode-label", children: "\u91CD\u590D\u81EA\u52A8\u5316" }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "ap-mode-desc", children: "\u7ED1\u5B9A\u5468\u671F\u8C03\u5EA6\u89C4\u5219" })
              ]
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "ap-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("label", { className: "ap-label", children: isScheduledMode ? "\u81EA\u52A8\u5316\u4EFB\u52A1\u540D\u79F0 *" : "\u4EFB\u52A1\u540D\u79F0 *" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "input",
            {
              ref: titleRef,
              className: "ap-input",
              required: true,
              placeholder: mode === "triage" ? "\u5148\u8BB0\u4E0B\u7C97\u7565\u60F3\u6CD5\uFF0C\u7A0D\u540E\u5728\u62BD\u5C49\u91CC\u8865\u5145\u6216\u8BF7\u603B\u7BA1\u7EC6\u5316\u2026" : isScheduledMode ? "\u4F8B\u5982\uFF1A\u6BCF\u65E5\u9605\u8BFB\u6458\u8981" : "\u4F8B\u5982\uFF1A\u6392\u67E5\u63A5\u53E3\u8D85\u65F6\u5E76\u7ED9\u51FA\u6700\u5C0F\u4FEE\u590D\u65B9\u6848",
              value: title,
              onChange: (e) => setTitle(e.target.value)
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "ap-field", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("label", { className: "ap-label", children: mode === "triage" ? "\u521D\u6B65\u60F3\u6CD5 / \u80CC\u666F\u8BF4\u660E\uFF08\u53EF\u9009\uFF09" : isScheduledMode ? "\u81EA\u52A8\u5316\u4EFB\u52A1\u5185\u5BB9" : "\u6267\u884C\u6307\u4EE4 / \u9A8C\u6536\u8BF4\u660E\uFF08\u53EF\u9009\uFF09" }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "textarea",
            {
              className: "ap-textarea",
              rows: 3,
              placeholder: isScheduledMode ? "\u8BF4\u660E\u4EFB\u52A1\u5185\u5BB9\u548C\u9884\u671F\u7ED3\u679C\n\u4F8B\u5982\uFF1A\u6C47\u603B\u9605\u8BFB\u6E05\u5355\u4E2D\u7684\u65B0\u6587\u7AE0\uFF0C\u5E76\u9644\u539F\u6587\u94FE\u63A5" : "\u8865\u5145\u76EE\u6807\u3001\u8DEF\u5F84\u7EBF\u7D22\u3001\u7EA6\u675F\u6761\u4EF6\u6216\u9884\u671F\u4EA4\u4ED8\u7269\u2026",
              value: description,
              onChange: (e) => setDescription(e.target.value)
            }
          )
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(DshFormCard, { children: [
          isScheduledMode && schedules.available && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u6267\u884C\u4F4D\u7F6E", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            DshSelect,
            {
              variant: "row",
              align: "end",
              ariaLabel: "\u6267\u884C\u4F4D\u7F6E",
              value: targetKind,
              options: TARGET_OPTIONS,
              onChange: (val) => setTargetKind(val)
            }
          ) }),
          (!isScheduledMode || targetKind !== "master") && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u5173\u8054\u5DE5\u4F5C\u533A", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            DshSelect,
            {
              variant: "row",
              align: "end",
              searchable: true,
              ariaLabel: "\u5173\u8054\u5DE5\u4F5C\u533A",
              value: cwd,
              options: workspaceOptions,
              onChange: setCwd
            }
          ) }),
          (!isScheduledMode || targetKind === "kanban") && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u4F18\u5148\u7EA7", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            DshSelect,
            {
              variant: "row",
              align: "end",
              ariaLabel: "\u4F18\u5148\u7EA7",
              value: String(priority),
              options: PRIORITY_OPTIONS2,
              onChange: (val) => setPriority(Number(val))
            }
          ) })
        ] }),
        mode === "once" && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(DshFormCard, { title: "\u8FD0\u884C\u65F6\u95F4", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u89E6\u53D1\u65B9\u5F0F", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "ap-pills", children: [
            ["custom", "\u6307\u5B9A\u65F6\u95F4"],
            ["2h", "2 \u5C0F\u65F6\u540E"],
            ["tomorrow9", "\u660E\u65E9 09:00"],
            ["nextMon9", "\u4E0B\u5468\u4E00"]
          ].map(([k, lbl]) => /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "button",
            {
              type: "button",
              className: `ap-btn ap-btn-sm${oncePreset === k ? " ap-btn-brand" : ""}`,
              onClick: () => setOncePreset(k),
              children: lbl
            },
            k
          )) }) }),
          oncePreset === "custom" && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u65E5\u671F", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "input",
              {
                type: "date",
                className: "ap-row-input",
                value: scheduleDraft.date,
                onChange: (e) => setScheduleDraft((prev) => ({ ...prev, date: e.target.value }))
              }
            ) }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u65F6\u95F4", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "input",
              {
                type: "time",
                step: "1",
                className: "ap-row-input",
                value: scheduleDraft.time,
                onChange: (e) => setScheduleDraft((prev) => ({ ...prev, time: e.target.value }))
              }
            ) }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u65F6\u533A", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              DshSelect,
              {
                variant: "row",
                align: "end",
                searchable: true,
                ariaLabel: "\u65F6\u533A",
                value: scheduleDraft.timeZone,
                options: timezoneOptions,
                onChange: (val) => setScheduleDraft((prev) => ({ ...prev, timeZone: val }))
              }
            ) })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u5230\u70B9\u52A8\u4F5C", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "ap-segmented", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "button",
              {
                type: "button",
                className: `ap-seg-btn${onceAction === "wake_worker" ? " active" : ""}`,
                onClick: () => setOnceAction("wake_worker"),
                children: "\u81EA\u52A8\u62C9\u8D77\u6267\u884C"
              }
            ),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
              "button",
              {
                type: "button",
                className: `ap-seg-btn${onceAction === "notify" ? " active" : ""}`,
                onClick: () => setOnceAction("notify"),
                children: "\u4EC5\u6D6E\u56DE\u63D0\u9192 (0 Token)"
              }
            )
          ] }) })
        ] }),
        mode === "recurring" && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(DshFormCard, { title: "\u8FD0\u884C\u65F6\u95F4", children: [
          !schedules.available && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { style: { padding: "10px 0" }, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "ap-card-error-text", children: "\u5F53\u524D\u73AF\u5883\u672A\u542F\u7528 DSH \u539F\u751F dsh-schedule \u670D\u52A1\uFF0C\u65E0\u6CD5\u521B\u5EFA\u5468\u671F\u91CD\u590D\u4EFB\u52A1\uFF1B\u8BF7\u5148\u542F\u7528\u8C03\u5EA6\u670D\u52A1\u6216\u6539\u7528\u300C\u4EC5\u4E00\u6B21\u5B9A\u65F6\u300D\u3002" }) }),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u91CD\u590D", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            DshSelect,
            {
              variant: "row",
              align: "end",
              ariaLabel: "\u91CD\u590D\u9891\u7387",
              value: scheduleDraft.frequency,
              options: RECUR_FREQ_OPTIONS,
              onChange: (val) => setScheduleDraft((prev) => ({ ...prev, frequency: val }))
            }
          ) }),
          (scheduleDraft.frequency === "minutely" || scheduleDraft.frequency === "hourly" || scheduleDraft.frequency === "daily" || scheduleDraft.frequency === "weekly" || scheduleDraft.frequency === "monthly") && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            DshFormRow,
            {
              label: "\u91CD\u590D\u95F4\u9694",
              description: scheduleDraft.frequency === "minutely" ? "\u5206\u949F" : scheduleDraft.frequency === "hourly" ? "\u5C0F\u65F6" : scheduleDraft.frequency === "daily" ? "\u5929" : scheduleDraft.frequency === "weekly" ? "\u5468" : "\u6708",
              children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                "input",
                {
                  type: "number",
                  min: 1,
                  className: "ap-row-input",
                  style: { width: 76 },
                  value: scheduleDraft.interval,
                  onChange: (e) => setScheduleDraft((prev) => ({
                    ...prev,
                    interval: Math.max(1, Number(e.target.value) || 1)
                  }))
                }
              )
            }
          ),
          scheduleDraft.frequency === "weekly" && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u91CD\u590D\u661F\u671F", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "ap-pills", children: WEEKDAY_LABELS.map((w) => /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "button",
            {
              type: "button",
              className: `ap-btn ap-btn-sm${scheduleDraft.weekdays.includes(w.num) ? " ap-btn-brand" : ""}`,
              onClick: () => toggleWeekday(w.num),
              children: [
                "\u5468",
                w.label
              ]
            },
            w.num
          )) }) }),
          scheduleDraft.frequency === "monthly" && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u6BCF\u6708\u65E5\u671F", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "input",
            {
              type: "number",
              min: 1,
              max: 31,
              className: "ap-row-input",
              style: { width: 76 },
              value: scheduleDraft.monthDay,
              onChange: (e) => setScheduleDraft((prev) => ({
                ...prev,
                monthDay: Math.max(1, Math.min(31, Number(e.target.value) || 1))
              }))
            }
          ) }),
          (scheduleDraft.frequency === "daily" || scheduleDraft.frequency === "weekly" || scheduleDraft.frequency === "monthly") && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u65F6\u95F4", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "input",
            {
              type: "time",
              step: "1",
              className: "ap-row-input",
              value: scheduleDraft.time,
              onChange: (e) => setScheduleDraft((prev) => ({ ...prev, time: e.target.value }))
            }
          ) }),
          scheduleDraft.frequency === "cron" && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "Cron \u8868\u8FBE\u5F0F", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "input",
            {
              className: "ap-row-input",
              style: { width: 170 },
              placeholder: "0 9 * * 1-5",
              value: scheduleDraft.cronExpr,
              onChange: (e) => setScheduleDraft((prev) => ({ ...prev, cronExpr: e.target.value }))
            }
          ) }),
          scheduleDraft.frequency === "rrule" && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { style: { padding: "8px 0" }, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "textarea",
            {
              className: "ap-textarea",
              rows: 2,
              style: { width: "100%" },
              placeholder: "DTSTART;TZID=Asia/Shanghai:20261205T090000\nRRULE:FREQ=DAILY",
              value: scheduleDraft.rruleText,
              onChange: (e) => setScheduleDraft((prev) => ({ ...prev, rruleText: e.target.value }))
            }
          ) }),
          scheduleDraft.frequency !== "minutely" && scheduleDraft.frequency !== "hourly" && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u65F6\u533A", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            DshSelect,
            {
              variant: "row",
              align: "end",
              searchable: true,
              ariaLabel: "\u65F6\u533A",
              value: scheduleDraft.timeZone,
              options: timezoneOptions,
              onChange: (val) => setScheduleDraft((prev) => ({ ...prev, timeZone: val }))
            }
          ) })
        ] }),
        (!isScheduledMode || targetKind === "kanban") && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(import_jsx_runtime13.Fragment, { children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-ghost ap-btn-sm",
              onClick: () => setShowAdvanced((v) => !v),
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(SlidersIcon, { size: 13 }),
                /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { children: showAdvanced ? "\u6536\u8D77\u6A21\u578B\u4E0E\u6280\u80FD\u914D\u7F6E" : "\u6A21\u578B\u4E0E\u6280\u80FD\u914D\u7F6E\uFF08\u6309\u9700\u8986\u76D6\uFF09" })
              ]
            }
          ) }),
          showAdvanced && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "ap-subpanel", children: [
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)(DshFormCard, { children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u5B50\u4EFB\u52A1\u6A21\u578B", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  searchable: true,
                  ariaLabel: "\u6A21\u578B",
                  value: modelKey,
                  groups: modelGroups,
                  onChange: setModelKey
                }
              ) }),
              availableEfforts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(DshFormRow, { label: "\u601D\u8003\u6DF1\u5EA6", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                DshSelect,
                {
                  variant: "row",
                  align: "end",
                  ariaLabel: "\u601D\u8003\u6DF1\u5EA6",
                  value: effort,
                  options: availableEfforts,
                  onChange: setEffort
                }
              ) })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "ap-field", children: [
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("label", { className: "ap-label", children: "\u4EFB\u52A1\u6280\u80FD" }),
              /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
                SkillPicker,
                {
                  selected: selectedSkills,
                  available: catalog?.skills ?? [],
                  memorySkillActive,
                  onChange: setSelectedSkills
                }
              )
            ] })
          ] })
        ] }),
        errorMsg && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "ap-card-error-text", children: errorMsg }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "ap-modal-foot", children: [
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "button",
            {
              type: "button",
              className: "ap-btn ap-btn-ghost",
              onClick: () => clientStore.setCreateModalOpen(false),
              children: "\u653E\u5F03"
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(
            "button",
            {
              type: "submit",
              className: "ap-btn ap-btn-primary",
              disabled: submitting || !title.trim() || mode === "recurring" && !schedules.available,
              children: submitting ? "\u521B\u5EFA\u4E2D\u2026" : mode === "triage" ? "\u653E\u5165\u5206\u8BCA" : mode === "once" ? "\u521B\u5EFA\u5B9A\u65F6\u4EFB\u52A1" : mode === "recurring" ? "\u521B\u5EFA\u81EA\u52A8\u5316\u4EFB\u52A1" : "\u521B\u5EFA\u5E76\u8FD0\u884C"
            }
          )
        ] })
      ] })
    }
  );
}

// src/client/components/GlobalOverlay.tsx
var import_jsx_runtime14 = require("react/jsx-runtime");
function GlobalOverlay() {
  const quickOpen = useAutopilotStore((s) => s.quickCaptureOpen);
  const createOpen = useAutopilotStore((s) => s.createModalOpen);
  const undoToast = useAutopilotStore((s) => s.undoToast);
  const [quickText, setQuickText] = (0, import_react14.useState)("");
  const [sending, setSending] = (0, import_react14.useState)(false);
  const [quickError, setQuickError] = (0, import_react14.useState)(null);
  const quickInputRef = (0, import_react14.useRef)(null);
  (0, import_react14.useEffect)(() => {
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
        } else if (st.selectedScheduleId) {
          clientStore.openScheduleDrawer(null);
        } else if (st.selectedTaskId) {
          clientStore.openTaskDrawer(null);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  (0, import_react14.useEffect)(() => {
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
  if (!quickOpen && !createOpen && !undoToast) {
    return null;
  }
  const overlay = /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(import_jsx_runtime14.Fragment, { children: [
    quickOpen && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
      "div",
      {
        className: "ap-modal-backdrop",
        "data-autopilot-quick-capture": "",
        onClick: (e) => {
          if (e.target === e.currentTarget) clientStore.setQuickCaptureOpen(false);
        },
        children: /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("form", { className: "ap-modal ap-quick-modal", onSubmit: (e) => void submitQuick(e), children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "ap-modal-head", children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "ap-modal-title", children: [
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(CompassIcon, { size: 15 }),
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: "\u968F\u53E3\u4E00\u4E22\u7ED9\u603B\u7BA1" }),
              /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("kbd", { className: "ap-kbd", children: "Alt+K" })
            ] }),
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
              "button",
              {
                type: "button",
                className: "ap-icon-btn",
                "aria-label": "\u5173\u95ED",
                onClick: () => clientStore.setQuickCaptureOpen(false),
                children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(XIcon, { size: 14 })
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "ap-quick-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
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
            /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(
              "button",
              {
                type: "submit",
                className: "ap-btn ap-btn-primary",
                disabled: sending || !quickText.trim(),
                children: [
                  /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(SendIcon, { size: 13 }),
                  /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: sending ? "\u6295\u9012\u4E2D\u2026" : "\u53D1\u9001" })
                ]
              }
            )
          ] }),
          quickError && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("div", { className: "ap-card-error-text", children: quickError })
        ] })
      }
    ),
    createOpen && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(CreateTaskModal, {}),
    undoToast && /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "ap-toast", role: "status", "data-autopilot-undo-toast": "", children: [
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { children: undoToast.message }),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
        "button",
        {
          type: "button",
          className: "ap-btn ap-btn-sm ap-btn-primary",
          disabled: undoToast.busy,
          onClick: () => void clientStore.triggerUndo(),
          children: undoToast.busy ? "\u64A4\u9500\u4E2D\u2026" : "\u64A4\u9500"
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
        "button",
        {
          type: "button",
          className: "ap-icon-btn",
          "aria-label": "\u5173\u95ED\u63D0\u793A",
          onClick: () => clientStore.dismissUndoToast(),
          children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(XIcon, { size: 13 })
        }
      )
    ] })
  ] });
  if (typeof document !== "undefined" && document.body) {
    return (0, import_react_dom.createPortal)(overlay, document.body);
  }
  return overlay;
}

// src/client/components/RightDockKanban.tsx
var import_react15 = require("react");
var import_jsx_runtime15 = require("react/jsx-runtime");
function RightDockKanban({
  useSessions,
  useSessionStatus,
  openSession,
  openWorkbench
}) {
  const snapshot = useAutopilotStore((s) => s.snapshot);
  const pendingKey = useSessionStatus ? useSessionStatus(selectNativePendingKey) : "";
  const relevantSessionIds = (0, import_react15.useMemo)(() => {
    const ids = /* @__PURE__ */ new Set();
    if (pendingKey) {
      for (const row of pendingKey.split("")) {
        const sid = row.split("")[0];
        if (sid) ids.add(sid);
      }
    }
    for (const sched of snapshot?.nativeSchedules ?? []) {
      if (sched.target.kind === "session") ids.add(sched.target.sessionId);
      else if (sched.lastDelivery?.targetSessionId) ids.add(sched.lastDelivery.targetSessionId);
    }
    return [...ids].sort();
  }, [pendingKey, snapshot?.nativeSchedules]);
  const sessionMetaKey = useSessions ? useSessions((s) => selectSessionMetaKey(s, relevantSessionIds)) : "";
  const sessionList = (0, import_react15.useMemo)(() => parseSessionMetaKey(sessionMetaKey), [sessionMetaKey]);
  const tasks = snapshot?.tasks ?? [];
  const needsTasks = (0, import_react15.useMemo)(() => tasks.filter((t) => t.column === "needs_you"), [tasks]);
  const runningTasks = (0, import_react15.useMemo)(() => tasks.filter((t) => t.column === "running"), [tasks]);
  const triageCount = (0, import_react15.useMemo)(() => tasks.filter((t) => t.column === "triage").length, [tasks]);
  const schedules = (0, import_react15.useMemo)(() => snapshot ? projectNativeSchedules(snapshot, sessionList) : [], [snapshot, sessionList]);
  const runningSchedules = (0, import_react15.useMemo)(() => schedules.filter(({ item }) => item.executionActive), [schedules]);
  const runningCount = runningTasks.length + runningSchedules.length;
  const laterCount = tasks.filter((t) => t.column === "later").length + schedules.length - runningSchedules.length;
  const nativePending = (0, import_react15.useMemo)(
    () => parseNativePendingKey(pendingKey, tasks, sessionList?.byId),
    [pendingKey, tasks, sessionList]
  );
  const needsTotal = needsTasks.length + nativePending.length;
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "ap-dock", "data-autopilot-right-dock": "", children: [
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "ap-dock-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "ap-brand", style: { fontSize: 13 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(CompassIcon, { size: 14 }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "\u603B\u7BA1\u770B\u677F" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { style: { display: "flex", gap: 4 }, children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            onClick: () => clientStore.setCreateModalOpen(true),
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(PlusIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "\u4EFB\u52A1" })
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
          "button",
          {
            type: "button",
            className: "ap-btn ap-btn-sm ap-btn-ghost",
            onClick: openWorkbench,
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(ExternalLinkIcon, { size: 12 }),
              /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "\u5168\u666F" })
            ]
          }
        )
      ] })
    ] }),
    (triageCount > 0 || laterCount > 0) && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "ap-pills", children: [
      triageCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { type: "button", className: "ap-pill ap-pill-btn", onClick: openWorkbench, children: [
        "\u5206\u8BCA ",
        triageCount
      ] }),
      laterCount > 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
        "button",
        {
          type: "button",
          className: "ap-pill ap-pill-btn",
          onClick: () => {
            clientStore.setActiveTab("automation");
            openWorkbench();
          },
          children: [
            "\u5DF2\u6392\u671F ",
            laterCount
          ]
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "ap-dock-sec-title", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "ap-dot ap-dot-needs" }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { children: [
        "\u9700\u8981\u4F60\u5904\u7406 / \u53D7\u963B (",
        needsTotal,
        ")"
      ] })
    ] }),
    needsTasks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(TaskCard, { task: t, compact: true, openSession }, t.id)),
    nativePending.map((n) => /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(NativePendingCard, { item: n, openSession }, n.sessionId)),
    needsTotal === 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "ap-empty-hint", children: "\u5F53\u524D\u6CA1\u6709\u5F85\u62CD\u677F\u6216\u53D7\u963B\u4E8B\u9879\u3002" }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "ap-dock-sec-title", style: { marginTop: 4 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "ap-dot ap-dot-running" }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { children: [
        "\u8FD0\u884C\u4E2D (",
        runningCount,
        ")"
      ] })
    ] }),
    runningTasks.map((t) => /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(TaskCard, { task: t, compact: true, openSession }, t.id)),
    runningSchedules.map((schedule) => /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(NativeScheduleCard, { schedule, openSession }, schedule.item.id)),
    runningCount === 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("div", { className: "ap-empty-hint", children: "\u6682\u65E0\u8FD0\u884C\u4E2D\u7684\u5B50\u4EFB\u52A1\u3002" })
  ] });
}
function RightDockTabTitle() {
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("span", { style: { display: "inline-flex", alignItems: "center", gap: 5 }, children: [
    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(CompassIcon, { size: 14 }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "\u603B\u7BA1\u770B\u677F" })
  ] });
}
function AutopilotHeaderAction({
  useSessionStatus,
  onOpenDock
}) {
  const tasks = useAutopilotStore((s) => s.snapshot?.tasks);
  const pendingKey = useSessionStatus ? useSessionStatus(selectNativePendingKey) : "";
  const count = (0, import_react15.useMemo)(() => {
    const list = tasks ?? [];
    const nativePending = parseNativePendingKey(pendingKey, list);
    return countNeedsYouTotal(list, nativePending);
  }, [pendingKey, tasks]);
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(
    "button",
    {
      type: "button",
      className: "ap-btn ap-btn-sm ap-btn-ghost",
      title: "\u5728\u53F3\u4FA7\u680F\u6253\u5F00\u603B\u7BA1\u770B\u677F",
      onClick: onOpenDock,
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(CompassIcon, { size: 13 }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { children: "\u770B\u677F" }),
        count > 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "ap-dot ap-dot-needs", style: { marginLeft: 1 } })
      ]
    }
  );
}

// src/client/components/SidebarItems.tsx
var import_react16 = require("react");
var import_jsx_runtime16 = require("react/jsx-runtime");
function MasterPanelIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "ap-icon-wrap", style: { width: size, height: size }, children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(CompassIcon, { size }) });
}
function AutopilotPanelIcon({ size = 16 }) {
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { className: "ap-icon-wrap", style: { width: size, height: size }, children: /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(KanbanIcon, { size }) });
}
function AutopilotPanelTrailing({
  wide = true,
  useSessionStatus
}) {
  const tasks = useAutopilotStore((s) => s.snapshot?.tasks);
  const pendingKey = useSessionStatus ? useSessionStatus(selectNativePendingKey) : "";
  const count = (0, import_react16.useMemo)(() => {
    const list = tasks ?? [];
    const nativePending = parseNativePendingKey(pendingKey, list);
    return countNeedsYouTotal(list, nativePending);
  }, [pendingKey, tasks]);
  if (count <= 0) return null;
  const text = count > 99 ? "99+" : String(count);
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
    "span",
    {
      className: wide ? "ap-badge" : "ap-badge ap-badge-compact",
      "data-autopilot-needs-you-badge": "",
      "aria-label": `${text} \u9879\u5F85\u5904\u7406`,
      children: text
    }
  );
}
function MasterRowHider({ masterCwd }) {
  const anchorRef = (0, import_react16.useRef)(null);
  (0, import_react16.useEffect)(() => {
    return hideMasterSidebarRow(anchorRef.current, masterCwd);
  }, [masterCwd]);
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)("span", { ref: anchorRef, "data-autopilot-master-row-anchor": "", style: { display: "none" } });
}
function SessionRowHider({ sessionId }) {
  const hiddenCwd = useAutopilotStore((s) => {
    const masterId = s.snapshot?.masterSessionId || "autopilot-master";
    if (!isHiddenAutopilotSession(sessionId, masterId)) return null;
    return s.snapshot?.masterCwd || "";
  });
  if (hiddenCwd === null) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(MasterRowHider, { masterCwd: hiddenCwd || void 0 });
}
function SessionRowDot({ sessionId }) {
  const rowKey = useAutopilotStore((s) => {
    const masterId = s.snapshot?.masterSessionId || "autopilot-master";
    if (isHiddenAutopilotSession(sessionId, masterId)) {
      return "";
    }
    const task = s.tasksBySession.get(sessionId);
    if (!task || task.column === "done" || task.column === "running") return "";
    if (task.lastError) return `error|${task.lastError}`;
    return `${task.column}|`;
  });
  if (!rowKey) return null;
  const sepIdx = rowKey.indexOf("|");
  const kind = sepIdx >= 0 ? rowKey.slice(0, sepIdx) : rowKey;
  const detail = sepIdx >= 0 ? rowKey.slice(sepIdx + 1) : "";
  const dotClass = kind === "error" ? "ap-dot-error" : kind === "needs_you" ? "ap-dot-needs" : kind === "triage" ? "ap-dot-triage" : "ap-dot-later";
  const title = kind === "error" ? `\u51FA\u9519\uFF1A${detail}` : kind === "needs_you" ? "\u7B49\u5F85\u4F60\u7684\u51B3\u7B56\u6216\u67E5\u770B" : kind === "triage" ? "\u5206\u8BCA / \u5F85\u5B8C\u5584" : "\u5DF2\u6392\u671F / \u6302\u8D77";
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(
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
[data-autopilot-hidden-master-ws="true"],
[data-row-key="session:autopilot-master"],
[data-row-key^="session:autopilot-triage-"],
[data-row-key^="session:autopilot-distill-"],
[data-row-key^="session:autopilot-consolidate-"],
nav div:has(> button[aria-label="\u81EA\u52A8\u5316\u4EFB\u52A1"]),
nav div:has(> button[aria-label="Automation tasks"]),
nav div:has(> button[aria-label="Automations"]),
nav div:has(> button[aria-label="Scheduled tasks"]),
nav div:has(> button[aria-label="\u81EA\u52D5\u5316\u30BF\u30B9\u30AF"]),
nav div:has(> button[aria-label="Tareas de automatizaci\xF3n"]),
nav div:has(> button[aria-label="T\xE2ches d'automatisation"]),
nav div:has(> button[aria-label="Automatisierungsaufgaben"]),
nav div:has(> button[aria-label="\u0417\u0430\u0434\u0430\u0447\u0438 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0437\u0430\u0446\u0438\u0438"]),
nav div:has(> button[aria-label="Tarefas de automa\xE7\xE3o"]) {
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

/* Split primary button (replicates DSH "+ \u65B0\u5EFA | \u25BE") */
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

/* DSH Filter Pills ("\u5DF2\u5F00\u542F / \u5DF2\u6682\u505C / \u5DF2\u7ED3\u675F / \u5168\u90E8") */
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
/* Settings \u2192 \u81EA\u52A8\u6321 (DSH Native Settings Design System)                       */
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
/* Integrated Automation View (Replicates DSH Native "\u81EA\u52A8\u5316\u4EFB\u52A1")             */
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
var import_jsx_runtime17 = require("react/jsx-runtime");
var NS = "autopilot";
var PANEL_ID = "autopilot";
var MASTER_PANEL_ID = "autopilot-master";
var DOCK_TAB_ID = "dsh-autopilot-dock";
var DOCK_TAB_KIND = "autopilot-kanban";
var name = "dsh-autopilot";
var inject = ["slots", "locale"];
function MasterSessionLauncher({ openSession }) {
  const masterId = useAutopilotStore((s) => s.snapshot?.masterSessionId) || "autopilot-master";
  (0, import_react17.useEffect)(() => {
    openSession(masterId);
  }, [masterId, openSession]);
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { className: "ap-page", "data-autopilot-master-launcher": "", children: /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("div", { className: "ap-placeholder-box", children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { children: "\u6B63\u5728\u6253\u5F00\u603B\u7BA1\u52A9\u7406\u4F1A\u8BDD\u2026" }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("button", { type: "button", className: "ap-btn ap-btn-primary", onClick: () => openSession(masterId), children: "\u8FDB\u5165\u603B\u7BA1\u52A9\u7406\u5BF9\u8BDD" }) })
  ] }) });
}
function apply(ctx) {
  if (ctx.locale) {
    ctx.effect(
      () => ctx.locale.register(NS, {
        zh: { settingsNav: "\u81EA\u52A8\u6321", masterPanel: "\u603B\u7BA1\u52A9\u7406", panel: "\u770B\u677F\uFF08\u81EA\u52A8\u5316\u4EFB\u52A1\uFF09", tabTitle: "\u603B\u7BA1\u770B\u677F" },
        en: { settingsNav: "Autopilot", masterPanel: "Chief Assistant", panel: "Kanban (Automation)", tabTitle: "Autopilot Board" }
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
  const openMemoryFile = (relPath, closeSettings) => {
    clientStore.openMemoryFile(relPath);
    openWorkbench();
    if (typeof closeSettings === "function") {
      closeSettings();
      return;
    }
    if (typeof document !== "undefined" && typeof KeyboardEvent === "function") {
      try {
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      } catch {
      }
    }
  };
  ctx.slots.inject(
    "settings.section",
    () => ctx.slots.register(
      {
        name: "settings.section",
        id: PANEL_ID,
        order: 50,
        locale: NS,
        label: () => ctx.locale?.bind(NS)("settingsNav") ?? "\u81EA\u52A8\u6321"
      },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(AutopilotSettingsSection, { openMemoryFile: (relPath) => openMemoryFile(relPath, props?.close) })
    )
  );
  ctx.slots.inject(
    "settings.section.icon",
    () => ctx.slots.register(
      { name: "settings.section.icon", id: PANEL_ID, locale: NS },
      ({ size = 16 }) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(CompassIcon, { size })
    )
  );
  ctx.slots.inject(
    "main",
    () => ctx.slots.register(
      { name: "main", key: PANEL_ID, locale: NS },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(AutopilotWorkbench, { ...props, openSession })
    )
  );
  ctx.slots.inject(
    "main",
    () => ctx.slots.register(
      { name: "main", key: MASTER_PANEL_ID, locale: NS },
      () => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(MasterSessionLauncher, { openSession })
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
        label: () => ctx.locale?.bind(NS)("panel") ?? "\u770B\u677F\uFF08\u81EA\u52A8\u5316\u4EFB\u52A1\uFF09"
      },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(AutopilotPanelIcon, { ...props })
    )
  );
  ctx.slots.inject(
    "sidebar.panellist.trailing",
    () => ctx.slots.register(
      {
        name: "sidebar.panellist.trailing",
        id: PANEL_ID,
        locale: NS
      },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(AutopilotPanelTrailing, { ...props })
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
      (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(MasterPanelIcon, { ...props })
    )
  );
  ctx.slots.inject(
    "sidebar.session.row.leading",
    () => ctx.slots.register(
      { name: "sidebar.session.row.leading", id: "autopilot-row-dot", order: 5, locale: NS },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(SessionRowDot, { sessionId: props.sessionId })
    )
  );
  ctx.slots.inject(
    "sidebar.session.row.trailing",
    () => ctx.slots.register(
      { name: "sidebar.session.row.trailing", id: "autopilot-row-hider", order: 99, locale: NS },
      (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(SessionRowHider, { sessionId: props.sessionId })
    )
  );
  ctx.slots.inject(
    "shell.overlay",
    () => ctx.slots.register(
      { name: "shell.overlay", id: "autopilot-overlay", locale: NS },
      () => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(GlobalOverlay, {})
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
          (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(RightDockKanban, { ...props, openSession, openWorkbench })
        )
      );
      srCtx.slots.inject(
        "sidebar.right.pane.tab.title",
        () => srCtx.slots.register(
          { name: "sidebar.right.pane.tab.title", key: DOCK_TAB_ID, locale: NS },
          () => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(RightDockTabTitle, {})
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
          (props) => /* @__PURE__ */ (0, import_jsx_runtime17.jsx)(AutopilotHeaderAction, { ...props, onOpenDock: openDock })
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
