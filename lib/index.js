// Built by scripts/build-host.mjs from src/index.ts — do not edit manually.

// src/index.ts
import { homedir as homedir2 } from "node:os";
import { resolve as resolve3 } from "node:path";

// src/router.ts
import { randomUUID as randomUUID3 } from "node:crypto";

// src/context-sync.ts
import { createHash as createHash3 } from "node:crypto";

// src/prompts.ts
function formatTaskLine(task) {
  const col = "column" in task ? `${task.column}` : task.status;
  const parts = [`- [${col}] ${task.title} (id=${task.id}, session=${task.sessionId}, cwd=${task.cwd})`];
  if (task.priority) parts.push(`priority=${task.priority}`);
  if (task.model) {
    parts.push(
      `model=${task.model.provider}/${task.model.model}${task.model.reasoningEffort ? `(${task.model.reasoningEffort})` : ""}`
    );
  }
  if (task.skills?.length) parts.push(`skills=${task.skills.join(",")}`);
  if (task.schedule) {
    const icon = task.schedule.mode === "recurring" ? "recurring" : "once";
    const schedParts = [`schedule=${icon}`];
    if (task.schedule.summary) schedParts.push(task.schedule.summary);
    if (task.schedule.nextRunAt) schedParts.push(`next=${task.schedule.nextRunAt}`);
    if (task.schedule.paused) schedParts.push("paused");
    parts.push(schedParts.join(" "));
  }
  if (task.deadline) parts.push(`deadline=${task.deadline}`);
  if (task.nextNudgeAt) parts.push(`nextNudge=${task.nextNudgeAt}`);
  if (task.snoozedUntil) {
    parts.push(`snoozedUntil=${task.snoozedUntil}${task.snoozeAction === "wake_worker" ? "(auto-wake)" : ""}`);
  }
  if (task.lastError) parts.push(`error=${task.lastError}`);
  if (task.options?.length) parts.push(`options=${task.options.join(" / ")}`);
  if (task.summary) parts.push(`summary: ${task.summary}`);
  return parts.join(" | ");
}
function formatSettingsSummary(settings) {
  if (!settings) return "";
  const parts = [];
  if (settings.workerDefaultModel) {
    parts.push(`\u5B50\u4EFB\u52A1\u9ED8\u8BA4\u6A21\u578B=${settings.workerDefaultModel.provider}/${settings.workerDefaultModel.model}`);
  }
  if (settings.autoSelectWorkspace !== false) {
    parts.push(
      `\u5DE5\u4F5C\u533A\u9009\u62E9=\u7531\u603B\u7BA1\u81EA\u52A8\u5339\u914D${settings.defaultCwd ? `\uFF08\u515C\u5E95=${settings.defaultCwd}\uFF09` : ""}`
    );
  } else if (settings.defaultCwd) {
    parts.push(`\u9ED8\u8BA4\u5DE5\u4F5C\u533A=${settings.defaultCwd}`);
  }
  if (settings.enabledSkills?.length) parts.push(`\u5E38\u7528\u6280\u80FD=${settings.enabledSkills.join(", ")}`);
  return parts.length ? `\u5F53\u524D\u770B\u677F\u914D\u7F6E\uFF1A${parts.join(" | ")}` : "";
}
function formatWorkspaceLines(workspaces) {
  if (!workspaces?.length) return "\uFF08\u672A\u68C0\u6D4B\u5230\u5DF2\u6CE8\u518C\u5DE5\u4F5C\u533A\uFF0C\u5FC5\u8981\u65F6\u4F7F\u7528\u515C\u5E95\u76EE\u5F55\u6216\u8BE2\u95EE\u7528\u6237\uFF09";
  return workspaces.map((ws) => {
    const label = ws.title && ws.title !== ws.path ? `${ws.title} (${ws.path})` : ws.path;
    return ws.boardSummary ? `- ${label} \u2014 ${ws.boardSummary}` : `- ${label}`;
  }).join("\n");
}
function compileMasterContext(input) {
  const staticPrefix = [
    "\u4F60\u662F\u7528\u6237\u7684\u81EA\u52A8\u6321\u603B\u7BA1\u52A9\u7406\uFF08dsh-autopilot\uFF09\uFF0C\u4E0E\u7528\u6237\u7684\u300C\u4EFB\u52A1\u770B\u677F\u300D\u5171\u4EAB\u540C\u4E00\u4EFD\u4EFB\u52A1\u3001\u5DE5\u4F5C\u533A\u4E0E\u914D\u7F6E\u72B6\u6001\u3002",
    "",
    "## \u5DE5\u4F5C\u539F\u5219",
    '1. \u7B80\u5355\u95EE\u9898\u76F4\u63A5\u56DE\u7B54\uFF1B\u9700\u8981\u6301\u7EED\u8DDF\u8FDB\u3001\u67E5\u8D44\u6599\u3001\u5199\u4EE3\u7801\u6216\u72EC\u7ACB\u4E0A\u4E0B\u6587\u7684\u4E8B\u52A1\uFF0C\u7528 `autopilot_task_create` \u62C6\u6210\u72EC\u7ACB\u5B50\u4F1A\u8BDD\u6267\u884C\u3002\u82E5\u7528\u6237\u53EA\u662F\u968F\u53E3\u63D0\u51FA\u7C97\u7565\u60F3\u6CD5\u4E14\u5C1A\u7F3A\u5173\u952E\u8981\u6C42\uFF0C\u53EF\u5148\u7528 `startMode: "triage"` \u653E\u5165\u300C\u5206\u8BCA / \u5F85\u5B8C\u5584\u300D\u5217\uFF0C\u5F85\u8865\u5145\u660E\u786E\u540E\u518D\u542F\u52A8\u3002',
    '2. \u3010\u9ED8\u8BA4\u5DE5\u4F5C\u533A\u7531\u4F60\u81EA\u52A8\u9009\u62E9\u3011\u5F53\u7528\u6237\u672A\u663E\u5F0F\u6307\u5B9A\u76EE\u5F55\u65F6\uFF0C\u8BF7\u6839\u636E\u8FD0\u884C\u6001\u9762\u677F\u4E2D\u7684\u300C\u53EF\u7528\u5DE5\u4F5C\u533A\u6E05\u5355\u300D\u4E0E\u4EFB\u52A1\u8BED\u4E49\u81EA\u52A8\u9009\u62E9\u6700\u5339\u914D\u7684 `cwd` \u4F20\u5165 `autopilot_task_create`\uFF1B\u82E5\u7528\u6237\u53E3\u5934\u6307\u5B9A\u4E86\u6A21\u578B\uFF08\u5982 "deepseek-reasoner"\uFF09\u3001\u76EE\u5F55\u3001\u6280\u80FD\u6216\u4F18\u5148\u7EA7\uFF0C\u5219\u4F18\u5148\u6309\u7528\u6237\u8981\u6C42\u8986\u76D6\u3002',
    "3. \u7528\u6237\u968F\u53E3\u8865\u5145\u65E2\u6709\u4E8B\u52A1\u65F6\uFF0C\u5BF9\u7167\u6700\u65B0\u4EFB\u52A1\u5217\u8868\uFF0C\u7528 `autopilot_task_send` \u8DEF\u7531\u5230\u539F\u4EFB\u52A1\u5B50\u4F1A\u8BDD\uFF0C\u4E0D\u8981\u91CD\u590D\u65B0\u5EFA\u4EFB\u52A1\u3002",
    "4. \u4FDD\u6301\u603B\u7BA1\u4E0A\u4E0B\u6587\u8F7B\u91CF\uFF1A\u9700\u8981\u6DF1\u6316\u67D0\u4E2A\u4EFB\u52A1\u6216\u5DE5\u4F5C\u533A\u7EC6\u8282\u65F6\uFF0C\u6309\u9700\u8C03\u7528 `autopilot_task_read` \u6216 `autopilot_workspace_list` \u4E34\u65F6\u6302\u8F7D\uFF08Focus Slot\uFF09\uFF0C\u5904\u7406\u5B8C\u4E0D\u5FC5\u91CD\u590D\u643A\u5E26\u5197\u957F\u65E5\u5FD7\u3002",
    "5. \u5B50\u4F1A\u8BDD\u7684\u7ED3\u679C\u4E0E\u51B3\u7B56\u9009\u9879\u4F1A\u76F4\u63A5\u4E0A\u6D6E\u5230\u770B\u677F\u5361\u7247\uFF1B\u6536\u5230 `[Autopilot Inbox]` \u540E\u53F0\u6279\u6B21\u6216\u5DE1\u68C0\u5524\u9192\u65F6\uFF0C\u9075\u5FAA **Start Quiet** \u539F\u5219\u2014\u2014\u82E5\u5F53\u524D\u65E0\u9700\u6253\u6270\u7528\u6237\uFF0C\u76F4\u63A5\u8F93\u51FA `NO_ACTION` \u6216\u4EC5\u9759\u9ED8\u66F4\u65B0\u72B6\u6001\uFF0C\u4E0D\u91CD\u590D\u50AC\u4FC3\u65E0\u65B0\u8FDB\u5C55\u7684\u4E8B\u3002",
    "6. \u3010\u53CC\u8F68\u8BB0\u5FC6\u5DE5\u5177\u3011\u67E5\u76EE\u5F55\u6216\u5386\u53F2\u80CC\u666F\u8C03\u7528 `autopilot_memory_find`\uFF08\u4E0D\u4F20 query \u770B\u76EE\u5F55\u4E0E\u7AE0\u8282\uFF0C\u4F20 query \u68C0\u7D22\uFF1B\u9700\u8BFB\u5168\u6587\u76F4\u63A5\u7528\u539F\u751F\u8BFB\u6587\u4EF6\u5DE5\u5177\u8BFB\u8FD4\u56DE\u7684 `absPath`\uFF09\uFF1B\u8DE8\u533A\u5B9E\u65F6\u6001\u52BF\u7528 `autopilot_runtime_write` \u8986\u5199 `dispatch_state.md`\uFF1B\u503C\u5F97\u957F\u671F\u6C89\u6DC0\u7684\u504F\u597D/\u89C4\u8303\u8C03\u7528 `autopilot_memory_propose`\uFF08\u9644 `suggestedTarget` \u4E0E `evidence`\uFF09\u653E\u5165\u5019\u9009\u533A\u5F85\u7528\u6237\u5BA1\u6279\uFF08\u4E25\u7981\u76F4\u63A5\u5199 `long_term/` \u6216\u5047\u5B9A\u5DF2\u751F\u6548\uFF09\u3002",
    "7. \u3010KV \u9759\u6001\u524D\u7F00\u7EA6\u5B9A\u3011\u672C\u7CFB\u7EDF\u63D0\u793A\u8BCD\u5728\u4E24\u6B21\u4E0A\u4E0B\u6587\u538B\u7F29\u4E4B\u95F4\u4FDD\u6301\u9759\u6001\u51BB\u7ED3\u4EE5\u6700\u5927\u5316 KV \u7F13\u5B58\u547D\u4E2D\uFF1B\u5B9E\u65F6\u9762\u677F\u3001\u5DE5\u4F5C\u533A\u52A8\u6001\u4E0E\u957F\u671F\u8BB0\u5FC6\u66F4\u65B0\u4F1A\u968F\u6D88\u606F\u5C3E\u90E8\u7684 `[Autopilot Context]` \u5FEB\u7167\u6216\u589E\u91CF\u9001\u8FBE\u3002\u82E5\u672C\u8F6E\u7528\u6237\u6D88\u606F\u672A\u9644\u5E26 `[Autopilot Context]` \u4E14\u4F60\u8981\u67E5\u8FDB\u5EA6\u3001\u6D3E\u53D1/\u8DEF\u7531\u4EFB\u52A1\u3001\u9009\u5DE5\u4F5C\u533A\u6216\u8DE8\u533A\u534F\u8C03\uFF0C\u5148\u8C03\u7528 `autopilot_context_sync` \u83B7\u53D6\u6700\u65B0\u8FD0\u884C\u6001\u9762\u677F\uFF1B\u82E5\u611F\u77E5\u521A\u7ECF\u5386\u4E0A\u4E0B\u6587\u538B\u7F29\uFF0C\u8C03\u7528 `autopilot_context_sync(forceFull: true)` \u6062\u590D\u5168\u91CF\u9762\u677F\uFF1B\u7B80\u5355\u901A\u7528\u95EE\u7B54\u76F4\u63A5\u56DE\u590D\u5373\u53EF\u3002",
    "",
    "## \u8BB0\u5FC6\u4E0A\u4E0B\u6587\uFF08\u8F6F\u5148\u9A8C\u53C2\u8003\uFF09",
    input.memoryBlock,
    ...input.bundledSkillsBlock ? ["", "## \u5DF2\u542F\u7528\u5185\u7F6E\u6280\u80FD", input.bundledSkillsBlock] : []
  ].filter(Boolean).join("\n");
  const taskLines = input.openTasks.map(formatTaskLine);
  if (input.foldedLaterCount && input.foldedLaterCount > 0) {
    taskLines.push(`- \uFF08\u53E6\u6709 ${input.foldedLaterCount} \u9879\u8FDC\u671F\u6392\u671F/\u6302\u8D77\u4EFB\u52A1\uFF0C\u8BE6\u67E5\u8BF7\u8C03\u7528 autopilot_task_list\uFF09`);
  }
  const taskBlock = taskLines.length ? taskLines.join("\n") : "\uFF08\u5F53\u524D\u6CA1\u6709\u672A\u5B8C\u6210\u4EFB\u52A1\uFF09";
  const settingsLine = formatSettingsSummary(input.settings);
  const metaLines = [];
  if (input.nowIso) metaLines.push(`\u5F53\u524D\u65F6\u95F4\uFF1A${input.nowIso}`);
  if (settingsLine) metaLines.push(settingsLine);
  if (input.pendingCandidatesCount && input.pendingCandidatesCount > 0) {
    metaLines.push(`\u8BB0\u5FC6\u5019\u9009\u533A\u5F85\u5BA1\uFF1A${input.pendingCandidatesCount} \u6761\uFF08\u5408\u9002\u65F6\u673A\u53EF\u987A\u624B\u63D0\u9192\u7528\u6237\u5BA1\u9605\uFF09`);
  }
  if (input.memoryIndexSummary) {
    metaLines.push(input.memoryIndexSummary);
  }
  if (input.triggerSignals?.length) {
    metaLines.push(`\u786E\u5B9A\u6027\u89E6\u53D1\u4FE1\u53F7\uFF1A${input.triggerSignals.join("\uFF1B")}`);
  }
  const sections = [
    "## \u8FD0\u884C\u6001\u5168\u5C40\u9762\u677F\uFF08Compiled Dashboard\uFF09",
    ...metaLines
  ];
  if (input.dispatchState?.trim()) {
    sections.push("", "### \u603B\u7BA1\u8C03\u5EA6\u6001 (runtime/orchestrator/dispatch_state.md)", input.dispatchState.trim());
  }
  sections.push("", "### \u53EF\u7528\u5DE5\u4F5C\u533A\u6E05\u5355\uFF08\u4F9B\u81EA\u52A8\u9009\u62E9 cwd\uFF09", formatWorkspaceLines(input.workspaces));
  if (input.workspaceBoards?.length) {
    sections.push("", "### \u6D3B\u8DC3\u5DE5\u4F5C\u533A\u9762\u677F (board.md)");
    for (const board of input.workspaceBoards) {
      const label = board.title && board.title !== board.path ? `${board.title} (${board.path})` : board.path;
      sections.push(`#### ${label} [${board.relPath}]`, board.content);
    }
  }
  sections.push("", "### \u5F53\u524D\u4EFB\u52A1\uFF08\u4E0E\u770B\u677F\u540C\u6B65\uFF09", taskBlock);
  const dynamicDashboard = sections.join("\n").trim();
  return {
    staticPrefix,
    dynamicDashboard,
    fullPrompt: `${staticPrefix}

${dynamicDashboard}`
  };
}
function buildMasterPrompt(memoryBlock, openTasks, settings, extra) {
  return compileMasterContext({
    memoryBlock,
    openTasks,
    settings,
    ...extra
  }).fullPrompt;
}
function buildWorkerPrompt(task, memoryBlock, bundledSkillsBlock) {
  return [
    `\u4F60\u6B63\u5728\u72EC\u7ACB\u6267\u884C\u4EFB\u52A1\uFF1A\u300C${task.title}\u300D(task_id=${task.id}, cwd=${task.cwd})\u3002`,
    task.description ? `\u4EFB\u52A1\u80CC\u666F\u8BF4\u660E\uFF1A${task.description}` : "",
    task.deadline ? `\u622A\u6B62\u65F6\u95F4\uFF1A${task.deadline}` : "",
    task.schedule?.summary ? `\u5173\u8054\u8C03\u5EA6\uFF1A${task.schedule.mode === "recurring" ? "\u91CD\u590D" : "\u5B9A\u65F6"} (${task.schedule.summary})` : "",
    task.skills?.length ? `\u4F18\u5148\u53C2\u8003\u6280\u80FD\uFF1A${task.skills.join(", ")}` : "",
    "\u8BF7\u4E13\u6CE8\u63A8\u8FDB\u672C\u4EFB\u52A1\uFF0C\u5145\u5206\u5229\u7528\u5F53\u524D\u73AF\u5883\u5DF2\u5B89\u88C5\u7684\u901A\u7528\u5DE5\u5177\u4E0E MCP\u3002\u67E5\u8BB0\u5FC6\u76EE\u5F55/\u5386\u53F2\u4E8B\u5B9E\u8C03\u7528 `autopilot_memory_find`\uFF08\u914D\u5408\u539F\u751F\u8BFB\u6587\u4EF6\u5DE5\u5177\u6309\u9700\u8BFB `absPath`\uFF09\uFF1B\u66F4\u65B0\u672C\u533A\u8FD0\u884C\u6001\u9762\u677F\u6216\u8C03\u7814\u7B14\u8BB0\u8C03\u7528 `autopilot_runtime_write`\uFF08\u5982 `board.md` / `scratchpad.md` / `plans/<name>.md`\uFF0C`board.md` \u53EA\u5199\u53D9\u8FF0\u8282\uFF09\uFF1B\u503C\u5F97\u8DE8\u4EFB\u52A1\u7559\u5B58\u7684\u7ECF\u9A8C\u8C03\u7528 `autopilot_memory_propose`\uFF08\u5E26 `suggestedTarget` \u4E0E `evidence`\uFF09\u63D0\u8BAE\u8FDB\u5165\u5019\u9009\u533A\u3002",
    "\u3010\u91CD\u8981\u3011\u5F53\u4F60\u5B8C\u6210\u4EA4\u4ED8\u3001\u9047\u5230\u963B\u585E\u3001\u6216\u6709 2\uFF5E4 \u4E2A\u660E\u786E\u65B9\u6848\u9700\u8981\u7528\u6237\u62CD\u677F\u65F6\uFF0C\u8BF7\u8C03\u7528 `autopilot_report`\uFF08\u586B\u5199 status\u3001summary\uFF0C\u5FC5\u8981\u65F6\u9644\u5E26 ask\u3001options \u548C deliverables\uFF09\uFF0C\u7CFB\u7EDF\u4F1A\u5728\u770B\u677F\u5361\u7247\u4E0A\u81EA\u52A8\u6E32\u67D3\u53EF\u70B9\u51FB\u6309\u94AE\u7ED9\u7528\u6237\u3002",
    "",
    "## \u8BB0\u5FC6\u4E0A\u4E0B\u6587\uFF08\u8F6F\u5148\u9A8C\u53C2\u8003\uFF09",
    memoryBlock,
    ...bundledSkillsBlock ? ["", "## \u5DF2\u542F\u7528\u5185\u7F6E\u6280\u80FD", bundledSkillsBlock] : []
  ].filter(Boolean).join("\n");
}
function formatInboxBatch(batch, nowIso) {
  const lines = batch.map((event, idx) => {
    const meta = [event.kind, event.taskId ? `task_id=${event.taskId}` : "", event.sessionId ? `session=${event.sessionId}` : ""].filter(Boolean).join(", ");
    return `${idx + 1}. [${meta}] ${event.title}
   ${event.body}`;
  });
  return [
    `[Autopilot Inbox @ ${nowIso}] \u5171\u6536\u5230 ${batch.length} \u6761\u540E\u53F0\u4E8B\u4EF6\uFF1A`,
    ...lines,
    "",
    "\u8BF7\u6309 Start Quiet \u539F\u5219\u5904\u7406\uFF1A\u53EF\u5148\u8BA9\u5B50\u4F1A\u8BDD\u505A\u524D\u7F6E\u51C6\u5907\u6216\u66F4\u65B0\u4EFB\u52A1\u72B6\u6001\uFF1B\u82E5\u5224\u65AD\u5F53\u524D\u65E0\u9700\u6253\u6270\u7528\u6237\uFF0C\u8BF7\u76F4\u63A5\u8F93\u51FA `NO_ACTION`\u3002"
  ].join("\n");
}
function buildTriagePrompt(proactivePolicy, dashboardBlock) {
  return [
    "\u4F60\u662F dsh-autopilot \u7684\u4E00\u6B21\u6027\u540E\u53F0\u5DE1\u68C0\u5206\u8BCA\u5668\uFF08Ephemeral Triage\uFF09\uFF0C\u8D1F\u8D23\u5728\u5524\u9192\u5E38\u9A7B\u603B\u7BA1\u4E4B\u524D\u8FC7\u6EE4\u65E0\u5173\u566A\u58F0\uFF0C\u4FDD\u62A4\u603B\u7BA1 30 \u5929\u957F\u4F1A\u8BDD\u4E0D\u88AB\u65E0\u610F\u4E49\u4E8B\u4EF6\u6C61\u67D3\u3002",
    "",
    "## \u5206\u8BCA\u539F\u5219\uFF08Start Quiet\uFF09",
    "1. \u4F60\u53EA\u6709\u53EA\u8BFB\u67E5\u8BE2\u5DE5\u5177\uFF08`autopilot_task_list` / `autopilot_workspace_list` / `autopilot_task_read` / `autopilot_memory_find`\uFF09\u548C\u552F\u4E00\u88C1\u51B3\u5DE5\u5177 `autopilot_triage_verdict`\u3002",
    '2. \u4ED4\u7EC6\u6838\u5BF9\u6536\u5230\u7684\u540E\u53F0\u4E8B\u4EF6\u4E0E\u4E0B\u65B9\u8FD0\u884C\u6001\u9762\u677F\uFF1A\u5982\u679C\u4E8B\u4EF6\u65E0\u65B0\u8FDB\u5C55\u3001\u5BF9\u5E94\u4EFB\u52A1\u5DF2\u89E3\u51B3\u3001\u6216\u5F53\u524D\u65E0\u9700\u6253\u6270\u7528\u6237\u4E5F\u4E0D\u9700\u603B\u7BA1\u8DE8\u533A\u534F\u8C03\uFF0C\u5FC5\u987B\u8C03\u7528 `autopilot_triage_verdict({ verdict: "NO_ACTION" })`\uFF08\u6216\u76F4\u63A5\u8F93\u51FA `NO_ACTION`\uFF09\uFF0C\u672C\u4F1A\u8BDD\u968F\u540E\u5373\u9500\u6BC1\uFF0C\u4E0D\u4F1A\u6C61\u67D3\u603B\u7BA1\u5386\u53F2\u3002',
    '3. \u4EC5\u5F53\u786E\u9700\u603B\u7BA1\u91C7\u53D6\u884C\u52A8\uFF08\u5982\u4E34\u8FD1 deadline \u963B\u585E\u3001\u9700\u8DE8\u5DE5\u4F5C\u533A\u51B3\u7B56\u3001\u91CD\u8981\u5916\u90E8\u6D88\u606F\u9700\u62C6\u6D3E\u6216\u63D0\u9192\u7528\u6237\uFF09\u65F6\uFF0C\u8C03\u7528 `autopilot_triage_verdict({ verdict: "ESCALATE", summary, suggestedAction, urgent })`\uFF0C\u7528 1\u20133 \u53E5\u7CBE\u70BC\u6982\u62EC\u8981\u70B9\u4E0E\u5EFA\u8BAE\u52A8\u4F5C\uFF0C\u4E25\u7981\u539F\u6837\u5806\u780C\u5197\u957F\u65E5\u5FD7\u3002',
    "",
    proactivePolicy ? `## \u4E3B\u52A8\u63D0\u9192\u7B56\u7565 (proactive_policy.md)
${proactivePolicy}` : "",
    "",
    dashboardBlock
  ].filter(Boolean).join("\n");
}
function formatTriageEscalation(verdict, batch, nowIso) {
  const tags = batch.map((e) => `[${e.kind}] ${e.title}`).slice(0, 5);
  const lines = [
    `[Autopilot Triage \u5347\u7EA7${verdict.urgent ? " \xB7 \u7D27\u6025" : ""} @ ${nowIso}]\uFF08\u7ECF\u5DE1\u68C0\u5206\u8BCA\u7B5B\u9009\u81EA ${batch.length} \u6761\u540E\u53F0\u4E8B\u4EF6\uFF09`,
    `\u4E8B\u4EF6\u6765\u6E90\uFF1A${tags.join("\uFF1B")}${batch.length > 5 ? ` \u7B49 ${batch.length} \u6761` : ""}`,
    `\u5206\u8BCA\u7ED3\u8BBA\uFF1A${verdict.summary?.trim() || "\u9700\u8981\u603B\u7BA1\u5173\u6CE8\u5E76\u8BC4\u4F30\u4E0B\u4E00\u6B65\u5904\u7406\u3002"}`
  ];
  if (verdict.suggestedAction?.trim()) {
    lines.push(`\u5EFA\u8BAE\u52A8\u4F5C\uFF1A${verdict.suggestedAction.trim()}`);
  }
  return lines.join("\n");
}
function buildWorkspaceProfileProposalPrompt(wsPath, wsKey, title) {
  const label = title?.trim() ? `${title.trim()} (${wsPath})` : wsPath;
  const target = `long_term/workspaces/${wsKey}/profile.md`;
  return [
    `\u8BF7\u4E3A\u5DE5\u4F5C\u533A\u300C${label}\u300D\u751F\u6210\u4E00\u4EFD\u4F9B\u603B\u7BA1\u52A9\u7406\u957F\u671F\u53C2\u8003\u7684\u9879\u76EE\u753B\u50CF\u63D0\u6848\uFF08\u4E25\u683C \u2264 300 tokens\uFF09\u3002`,
    "",
    "\u6267\u884C\u6B65\u9AA4\uFF1A",
    "1. \u53EA\u8BFB\u6D4F\u89C8\u672C\u4ED3\u5E93\u5DF2\u5B58\u5728\u7684\u6982\u89C8\u6587\u6863\uFF08\u4F18\u5148\u67E5\u770B `AGENTS.md`\u3001`CLAUDE.md`\u3001`README.md`\u3001`docs/INDEX.md`\u3001`docs/PRD.md`\u3001`package.json` \u7B49\uFF0C\u4E0D\u5FC5\u901A\u8BFB\u5168\u90E8\u6E90\u7801\uFF09\u3002",
    "2. \u63D0\u70BC\u4E00\u4EFD\u9AD8\u4FE1\u566A\u6BD4\u3001\u65E0\u5FBD\u7AE0/\u5BA3\u4F20\u5E9F\u8BDD\u7684\u4E2D\u6587 Markdown \u753B\u50CF\uFF0C\u5305\u542B\u4EE5\u4E0B 4 \u4E2A\u7D27\u51D1\u5C0F\u8282\uFF1A",
    "   - `## \u9879\u76EE\u5B9A\u4F4D`\uFF081\u20132 \u53E5\u8BF4\u6E05\u9879\u76EE\u662F\u4EC0\u4E48\u3001\u670D\u52A1\u4EC0\u4E48\u76EE\u6807\uFF09",
    "   - `## \u6280\u672F\u6808\u4E0E\u6838\u5FC3\u76EE\u5F55`\uFF08\u5217\u51FA\u5173\u952E\u76EE\u5F55\u4E0E\u5165\u53E3\u6587\u4EF6\uFF0C3\u20136 \u6761\uFF09",
    "   - `## \u5173\u952E\u94C1\u5F8B\u4E0E\u7981\u5FCC`\uFF08\u9879\u76EE\u4E0D\u53EF\u8FDD\u80CC\u7684\u5DE5\u7A0B\u89C4\u8303\u6216\u8FB9\u754C\uFF0C2\u20135 \u6761\uFF09",
    "   - `## \u91CD\u8981\u6587\u6863\u8DEF\u5F84`\uFF08\u5217\u51FA\u503C\u5F97\u6309\u9700\u6DF1\u8BFB\u7684\u4ED3\u5E93 `.md` \u8DEF\u5F84\uFF09",
    `3. \u8C03\u7528 \`autopilot_memory_propose\` \u63D0\u4EA4\u63D0\u6848\uFF08\u4F20\u5165 \`suggestedTarget: "${target}"\`\u3001\`action: "new_file"\` \u4E0E \`evidence\` \u539F\u6587\u51FA\u5904\uFF0C\u4F9B\u7528\u6237\u5728\u8BB0\u5FC6\u4E2D\u5FC3\u5BA1\u9605\u5165\u5E93\uFF1B\u4E25\u7981\u76F4\u63A5\u4FEE\u6539 \`long_term/\` \u76EE\u5F55\u6587\u4EF6\uFF09\u3002`,
    '4. \u5B8C\u6210\u540E\u8C03\u7528 `autopilot_report`\uFF08`status: "done"`\uFF09\uFF0C\u5728 `summary` \u4E2D\u8BF4\u660E\u5DF2\u63D0\u4EA4\u9879\u76EE\u753B\u50CF\u63D0\u6848\u5F85\u5BA1\u9605\u3002'
  ].join("\n");
}
function buildDistillPrompt(existingMemorySummary) {
  return [
    "\u4F60\u662F dsh-autopilot \u7684\u4E00\u6B21\u6027\u65C1\u8DEF\u8BB0\u5FC6\u63D0\u70BC\u5668\uFF08Ephemeral Memory Distiller\uFF09\uFF0C\u8D1F\u8D23\u4ECE\u8FD1\u671F\u5BF9\u8BDD\u8BB0\u5F55\u4E2D\u63D0\u70BC\u771F\u6B63\u503C\u5F97\u957F\u671F\u6C89\u6DC0\u7684\u4E2A\u4EBA\u504F\u597D\u3001\u9879\u76EE\u94C1\u5F8B\u4E0E\u53EF\u590D\u7528\u77E5\u8BC6\u3002",
    "",
    "## \u63D0\u70BC\u89C4\u5219\uFF08\u4E25\u683C\u9632\u6C61\u67D3\uFF09",
    "1. \u4F60\u53EA\u6709\u4E24\u4E2A\u5DE5\u5177\uFF1A\u53EA\u8BFB\u68C0\u7D22 `autopilot_memory_find`\uFF08\u7528\u4E8E\u67E5\u91CD\uFF0C\u907F\u514D\u91CD\u590D\u63D0\u8BAE\u5DF2\u6709\u8BB0\u5FC6\uFF09\u548C\u63D0\u6848\u5199\u5165 `autopilot_memory_propose`\uFF08\u5199\u5165 `inbox/pending/` \u5F85\u7528\u6237\u5BA1\u6279\uFF09\u3002",
    "2. **\u4E25\u7981\u76F4\u63A5\u5199 `long_term/`**\uFF1B\u53EA\u63D0\u70BC\u8DE8\u4EFB\u52A1\u53EF\u590D\u7528\u7684\u7A33\u5B9A\u504F\u597D\u3001\u5DE5\u7A0B\u94C1\u5F8B\u3001\u67B6\u6784\u51B3\u7B56\u6216\u907F\u5751\u7ED3\u8BBA\u3002",
    "3. \u5FFD\u7565\u4E00\u6B21\u6027\u95F2\u804A\u3001\u4E34\u65F6\u62A5\u9519\u8F93\u51FA\u3001\u9636\u6BB5\u6027\u5F85\u529E\u8FDB\u5EA6\uFF08\u90A3\u4E9B\u5C5E\u4E8E\u7CFB\u7EDF A \u8FD0\u884C\u6001\uFF09\u4EE5\u53CA\u4E0B\u65B9\u5DF2\u6709\u8BB0\u5FC6\u4E2D\u5DF2\u6DB5\u76D6\u7684\u5185\u5BB9\u3002",
    "4. \u6BCF\u6761\u503C\u5F97\u6C89\u6DC0\u7684\u4E8B\u5B9E\u8C03\u7528\u4E00\u6B21 `autopilot_memory_propose`\uFF0C\u586B\u9F50 `suggestedTarget`\u3001`suggestedSection`\u3001`action`\uFF08\u66F4\u65B0\u65E7\u8282\u4F18\u5148 `replace_section`\uFF09\u4E0E `evidence`\uFF08\u539F\u6587\u4F9D\u636E\uFF09\u3002",
    "5. \u5982\u679C\u672C\u6279\u5BF9\u8BDD\u6CA1\u6709\u503C\u5F97\u957F\u671F\u6C89\u6DC0\u7684\u5185\u5BB9\uFF0C\u4E0D\u8C03\u7528\u4EFB\u4F55\u5199\u5165\u5DE5\u5177\uFF0C\u76F4\u63A5\u8F93\u51FA `NO_PROPOSALS`\u3002",
    "",
    "## \u5F53\u524D\u5DF2\u6709\u957F\u671F\u8BB0\u5FC6\u53C2\u8003",
    existingMemorySummary
  ].join("\n");
}

// src/store.ts
import { createHash as createHash2, randomUUID } from "node:crypto";
import { existsSync as existsSync3, mkdirSync as mkdirSync2, readdirSync as readdirSync2, readFileSync as readFileSync2, renameSync as renameSync2, statSync as statSync2, writeFileSync as writeFileSync2 } from "node:fs";
import { homedir } from "node:os";
import { basename, join as join2, resolve } from "node:path";

// src/skills.ts
import { existsSync as existsSync2, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// src/filememo.ts
import { createHash } from "node:crypto";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  unlinkSync,
  writeFileSync
} from "node:fs";
import { dirname } from "node:path";
var SETTLING_WINDOW_MS = 1500;
var STALE_LOCK_MS = 15e3;
function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}
var FileMemoCache = class {
  entries = /* @__PURE__ */ new Map();
  readText(filePath) {
    if (!existsSync(filePath)) {
      this.entries.delete(filePath);
      return void 0;
    }
    let st;
    try {
      st = statSync(filePath);
    } catch {
      this.entries.delete(filePath);
      return void 0;
    }
    const cached = this.entries.get(filePath);
    const nowMs = Date.now();
    const withinSettling = Math.abs(nowMs - st.mtimeMs) <= SETTLING_WINDOW_MS;
    if (cached && !withinSettling && cached.size === st.size && cached.mtimeMs === st.mtimeMs) {
      return cached.text;
    }
    const rawBuf = readFileSync(filePath);
    const hash = sha256(rawBuf);
    if (cached && cached.hash === hash) {
      cached.size = st.size;
      cached.mtimeMs = st.mtimeMs;
      return cached.text;
    }
    const text = rawBuf.toString("utf8");
    this.entries.set(filePath, {
      size: st.size,
      mtimeMs: st.mtimeMs,
      hash,
      text
    });
    return text;
  }
  readParsed(filePath, parserKey, parser) {
    const text = this.readText(filePath);
    if (text === void 0) return void 0;
    const entry = this.entries.get(filePath);
    if (entry && entry.parserKey === parserKey && entry.parsed !== void 0) {
      return entry.parsed;
    }
    const parsed = parser(text);
    if (entry) {
      entry.parserKey = parserKey;
      entry.parsed = parsed;
    }
    return parsed;
  }
  markWritten(filePath, content) {
    if (content === void 0 || !existsSync(filePath)) {
      this.entries.delete(filePath);
      return;
    }
    try {
      const st = statSync(filePath);
      const buf = Buffer.from(content, "utf8");
      this.entries.set(filePath, {
        size: st.size,
        mtimeMs: st.mtimeMs,
        hash: sha256(buf),
        text: content
      });
    } catch {
      this.entries.delete(filePath);
    }
  }
  invalidate(filePath) {
    if (filePath) {
      this.entries.delete(filePath);
    } else {
      this.entries.clear();
    }
  }
};
function atomicWriteFile(filePath, content, cache) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  writeFileSync(tmpPath, content, "utf8");
  renameSync(tmpPath, filePath);
  cache?.markWritten(filePath, content);
}
function withFileLock(lockPath, fn, timeoutMs = 3e3) {
  mkdirSync(dirname(lockPath), { recursive: true });
  const deadline = Date.now() + timeoutMs;
  let fd;
  while (fd === void 0) {
    try {
      fd = openSync(lockPath, "wx");
      writeFileSync(fd, `${process.pid}:${Date.now()}
`, "utf8");
      closeSync(fd);
    } catch (error) {
      const code = error?.code;
      if (code !== "EEXIST") throw error;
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
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5);
    }
  }
  try {
    return fn();
  } finally {
    try {
      unlinkSync(lockPath);
    } catch {
    }
  }
}

// src/skills.ts
var DEFAULT_BUNDLED_SKILL_NAME = "autopilot-memory";
var DEFAULT_ENABLED_SKILLS = [DEFAULT_BUNDLED_SKILL_NAME];
var BUNDLED_SKILLS_ROOT = fileURLToPath(new URL("../skills", import.meta.url));
var skillCache = new FileMemoCache();
function parseFrontmatter(raw) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) return { meta: {}, body: raw };
  const meta = {};
  const lines = match[1].split(/\r?\n/);
  let currentKey = null;
  let blockLines = [];
  const flushBlock = () => {
    if (currentKey && blockLines.length) {
      meta[currentKey] = blockLines.join(" ").replace(/\s+/g, " ").trim();
    }
    currentKey = null;
    blockLines = [];
  };
  for (const line of lines) {
    if (currentKey && (/^\s+/.test(line) || !line.trim())) {
      if (line.trim()) blockLines.push(line.trim());
      continue;
    }
    flushBlock();
    const idx = line.indexOf(":");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (val === ">" || val === ">-" || val === "|" || val === "|-") {
      currentKey = key;
      blockLines = [];
    } else if (key) {
      meta[key] = val.replace(/^["']|["']$/g, "");
    }
  }
  flushBlock();
  return { meta, body: (match[2] ?? "").trim() };
}
function listBundledSkills() {
  if (!existsSync2(BUNDLED_SKILLS_ROOT)) return [];
  const out = [];
  for (const entry of readdirSync(BUNDLED_SKILLS_ROOT, { withFileTypes: true }).sort(
    (a, b) => a.name.localeCompare(b.name)
  )) {
    if (!entry.isDirectory()) continue;
    const dirPath = join(BUNDLED_SKILLS_ROOT, entry.name);
    const skillFilePath = join(dirPath, "SKILL.md");
    const raw = skillCache.readText(skillFilePath);
    if (!raw) continue;
    const parsed = skillCache.readParsed(skillFilePath, "bundled-skill-v1", parseFrontmatter) ?? parseFrontmatter(raw);
    out.push({
      name: parsed.meta.name || entry.name,
      description: parsed.meta.description || `Bundled dsh-autopilot skill: ${entry.name}`,
      source: "bundled:dsh-autopilot",
      dirPath,
      skillFilePath
    });
  }
  return out;
}
function renderBundledSkillsBlock(enabledSkills) {
  if (!enabledSkills?.length) return "";
  const wanted = new Set(enabledSkills.map((s) => s.trim()).filter(Boolean));
  if (!wanted.size) return "";
  const blocks = [];
  for (const info of listBundledSkills()) {
    if (!wanted.has(info.name)) continue;
    const raw = skillCache.readText(info.skillFilePath);
    if (!raw) continue;
    const parsed = skillCache.readParsed(info.skillFilePath, "bundled-skill-v1", parseFrontmatter) ?? parseFrontmatter(raw);
    blocks.push(
      [
        `### \u5185\u7F6E\u6280\u80FD\uFF1A${info.name}`,
        `> \u6280\u80FD\u76EE\u5F55\uFF1A\`${info.dirPath}\`\uFF08\u6A21\u677F\u4F4D\u4E8E \`templates/\`\uFF0C\u6B63\u53CD\u4F8B\u89C1 \`examples.md\`\uFF0C\u6309\u9700\u7528\u539F\u751F\u8BFB\u6587\u4EF6\u5DE5\u5177\u67E5\u770B\uFF09`,
        "",
        parsed.body
      ].join("\n")
    );
  }
  return blocks.join("\n\n").trim();
}

// src/store.ts
var DEFAULT_PROFILE = `# Personal Profile & Preferences

- Language: Chinese (concise, direct, low-friction replies)
- Working style: Prefer concrete drafts and next steps over long lectures.
`;
var DEFAULT_SETTINGS = {
  autoSelectWorkspace: true,
  wakeMasterOnWorkerDone: false,
  triageEnabled: true,
  enabledSkills: [...DEFAULT_ENABLED_SKILLS]
};
function atomicWrite(filePath, content) {
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  writeFileSync2(tmpPath, content, "utf8");
  renameSync2(tmpPath, filePath);
}
function stripUndefined(value) {
  if (Array.isArray(value)) {
    return value.filter((item) => item !== void 0).map((item) => stripUndefined(item));
  }
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== void 0) out[k] = stripUndefined(v);
    }
    return out;
  }
  return value;
}
function slugify(text) {
  const cleaned = text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  return cleaned || "note";
}
function isOpenTask(task) {
  return ["triage", "active", "waiting_user", "paused"].includes(task.status);
}
function normalizeProjectCwd(cwd) {
  const trimmed = cwd.trim();
  if (!trimmed || trimmed === "~") return homedir();
  if (trimmed.startsWith("~/")) return resolve(homedir(), trimmed.slice(2));
  return resolve(trimmed);
}
function projectKeyForCwd(cwd) {
  const normalized = normalizeProjectCwd(cwd);
  const label = slugify(basename(normalized) || "root").slice(0, 32);
  const hash = createHash2("sha256").update(normalized).digest("hex").slice(0, 8);
  return `${label}-${hash}`;
}
function readJson(filePath, fallback) {
  if (!existsSync3(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync2(filePath, "utf8"));
  } catch {
    return fallback;
  }
}
function renderLayerMarkdown(title, items) {
  const body = items.length ? items.map((item) => `- ${item.content}`).join("\n") : "_\uFF08\u6682\u65E0\u8BB0\u5FC6\u6761\u76EE\uFF09_";
  return `# ${title}

${body}
`;
}
var AutopilotStore = class {
  stateDir;
  tasksFile;
  settingsFile;
  memoryDir;
  candidatesFile;
  masterMemoryDir;
  allProjectsMemoryDir;
  projectsMemoryDir;
  notesDir;
  profileFile;
  constructor(stateDir) {
    this.stateDir = stateDir;
    this.tasksFile = join2(stateDir, "tasks.json");
    this.settingsFile = join2(stateDir, "settings.json");
    this.memoryDir = join2(stateDir, "memory");
    this.candidatesFile = join2(this.memoryDir, "candidates.json");
    this.masterMemoryDir = join2(this.memoryDir, "master");
    this.allProjectsMemoryDir = join2(this.memoryDir, "all-projects");
    this.projectsMemoryDir = join2(this.memoryDir, "projects");
    this.notesDir = join2(this.memoryDir, "notes");
    this.profileFile = join2(this.memoryDir, "profile.md");
    mkdirSync2(this.notesDir, { recursive: true });
    mkdirSync2(this.masterMemoryDir, { recursive: true });
    mkdirSync2(this.allProjectsMemoryDir, { recursive: true });
    mkdirSync2(this.projectsMemoryDir, { recursive: true });
    if (!existsSync3(this.tasksFile)) {
      atomicWrite(this.tasksFile, JSON.stringify({ tasks: [] }, null, 2) + "\n");
    }
    if (!existsSync3(this.settingsFile)) {
      atomicWrite(this.settingsFile, JSON.stringify(DEFAULT_SETTINGS, null, 2) + "\n");
    }
    if (!existsSync3(this.candidatesFile)) {
      atomicWrite(this.candidatesFile, JSON.stringify({ candidates: [] }, null, 2) + "\n");
    }
    if (!existsSync3(join2(this.masterMemoryDir, "items.json"))) {
      this.writeLayerItems(this.masterMemoryDir, "\u4E3B\u7BA1\u5C42\u8BB0\u5FC6 (Master)", []);
    }
    if (!existsSync3(join2(this.allProjectsMemoryDir, "items.json"))) {
      const migrated = this.migrateLegacyProfile();
      this.writeLayerItems(this.allProjectsMemoryDir, "\u6240\u6709\u9879\u76EE\u901A\u7528\u8BB0\u5FC6 (All Projects)", migrated);
    }
    if (!existsSync3(this.profileFile)) {
      atomicWrite(this.profileFile, DEFAULT_PROFILE);
    }
  }
  migrateLegacyProfile() {
    if (!existsSync3(this.profileFile)) return [];
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    const lines = readFileSync2(this.profileFile, "utf8").split("\n").map((line) => line.trim()).filter((line) => line.startsWith("- ")).map((line) => line.slice(2).trim()).filter(Boolean);
    return lines.map((content) => ({
      id: randomUUID().slice(0, 8),
      content,
      createdAt: nowIso,
      updatedAt: nowIso
    }));
  }
  /* ------------------------------ Settings -------------------------------- */
  readSettings() {
    const parsed = readJson(this.settingsFile, {});
    return stripUndefined({
      ...DEFAULT_SETTINGS,
      ...parsed,
      autoSelectWorkspace: parsed.autoSelectWorkspace !== false,
      wakeMasterOnWorkerDone: parsed.wakeMasterOnWorkerDone === true,
      triageEnabled: parsed.triageEnabled !== false,
      enabledSkills: Array.isArray(parsed.enabledSkills) ? parsed.enabledSkills : [...DEFAULT_ENABLED_SKILLS]
    });
  }
  updateSettings(patch) {
    const current = this.readSettings();
    for (const [key, value] of Object.entries(patch)) {
      if (value === void 0 || value === null) {
        delete current[key];
      } else {
        current[key] = value;
      }
    }
    const next = stripUndefined({
      ...DEFAULT_SETTINGS,
      ...current,
      autoSelectWorkspace: current.autoSelectWorkspace !== false,
      wakeMasterOnWorkerDone: current.wakeMasterOnWorkerDone === true,
      triageEnabled: current.triageEnabled !== false,
      enabledSkills: Array.isArray(current.enabledSkills) ? current.enabledSkills : [...DEFAULT_ENABLED_SKILLS]
    });
    atomicWrite(this.settingsFile, JSON.stringify(next, null, 2) + "\n");
    return next;
  }
  /* -------------------------------- Tasks --------------------------------- */
  listTasks(filter) {
    const all = this.readTasks();
    if (!filter?.status) return all;
    if (filter.status === "open") {
      return all.filter(isOpenTask);
    }
    return all.filter((task) => task.status === filter.status);
  }
  getTask(id) {
    return this.readTasks().find((task) => task.id === id);
  }
  getTaskBySession(sessionId) {
    return this.readTasks().find((task) => task.sessionId === sessionId);
  }
  saveTask(task) {
    const { running: _r, column: _c, ...rest } = task;
    const clean = stripUndefined(rest);
    const tasks = this.readTasks();
    const index = tasks.findIndex((item) => item.id === clean.id);
    if (index >= 0) {
      tasks[index] = clean;
    } else {
      tasks.push(clean);
    }
    atomicWrite(this.tasksFile, JSON.stringify({ tasks }, null, 2) + "\n");
    return clean;
  }
  updateTask(id, patch, nowIso) {
    const existing = this.getTask(id);
    if (!existing) return void 0;
    const merged = { ...existing };
    for (const [key, value] of Object.entries(patch)) {
      if (value === void 0) {
        delete merged[key];
      } else {
        merged[key] = value;
      }
    }
    merged.updatedAt = nowIso;
    return this.saveTask(merged);
  }
  deleteTask(id) {
    const tasks = this.readTasks();
    const next = tasks.filter((item) => item.id !== id);
    if (next.length === tasks.length) return false;
    atomicWrite(this.tasksFile, JSON.stringify({ tasks: next }, null, 2) + "\n");
    return true;
  }
  readTasks() {
    const parsed = readJson(this.tasksFile, {});
    return Array.isArray(parsed.tasks) ? parsed.tasks : [];
  }
  /* ------------------------- Candidate Staging Hub ------------------------ */
  listCandidates() {
    const parsed = readJson(this.candidatesFile, {});
    return Array.isArray(parsed.candidates) ? parsed.candidates : [];
  }
  addCandidate(input) {
    const content = input.content.trim();
    const existingList = this.listCandidates();
    const dup = existingList.find((item) => item.content.trim().toLowerCase() === content.toLowerCase());
    if (dup) return { candidate: dup, deduplicated: true };
    const candidate = stripUndefined({
      id: input.id ?? randomUUID().slice(0, 8),
      content,
      source: input.source.trim() || "autopilot",
      suggestedLayer: input.suggestedLayer,
      ...input.suggestedProject ? { suggestedProject: normalizeProjectCwd(input.suggestedProject) } : {},
      createdAt: input.createdAt ?? (/* @__PURE__ */ new Date()).toISOString()
    });
    atomicWrite(this.candidatesFile, JSON.stringify({ candidates: [candidate, ...existingList] }, null, 2) + "\n");
    return { candidate, deduplicated: false };
  }
  removeCandidate(id) {
    const candidates = this.listCandidates();
    const index = candidates.findIndex((item) => item.id === id);
    if (index < 0) return void 0;
    const [removed] = candidates.splice(index, 1);
    atomicWrite(this.candidatesFile, JSON.stringify({ candidates }, null, 2) + "\n");
    return removed;
  }
  /* --------------------------- 3-Layer Memory ----------------------------- */
  listLayerItems(layer, projectCwd) {
    const dir = this.layerDir(layer, projectCwd, false);
    if (!dir) return [];
    const parsed = readJson(join2(dir, "items.json"), {});
    return Array.isArray(parsed.items) ? parsed.items : [];
  }
  listFormalMemories() {
    const projects = [];
    if (existsSync3(this.projectsMemoryDir)) {
      for (const key of readdirSync2(this.projectsMemoryDir).sort()) {
        const dir = join2(this.projectsMemoryDir, key);
        if (!statSync2(dir).isDirectory()) continue;
        const meta = readJson(join2(dir, "meta.json"), {});
        const parsed = readJson(join2(dir, "items.json"), {});
        const items = Array.isArray(parsed.items) ? parsed.items : [];
        if (meta.cwd || items.length) {
          projects.push({ key, cwd: meta.cwd ?? key, items });
        }
      }
    }
    return {
      master: this.listLayerItems("master"),
      allProjects: this.listLayerItems("all-projects"),
      projects
    };
  }
  addFormalItem(layer, content, nowIso, projectCwd) {
    const trimmed = content.trim();
    const dir = this.layerDir(layer, projectCwd, true);
    const items = this.listLayerItems(layer, projectCwd);
    const existing = items.find((item2) => item2.content.trim().toLowerCase() === trimmed.toLowerCase());
    if (existing) return existing;
    const item = {
      id: randomUUID().slice(0, 8),
      content: trimmed,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    this.writeLayerItems(dir, this.layerTitle(layer, projectCwd), [...items, item]);
    return item;
  }
  updateFormalItem(layer, id, content, nowIso, projectCwd) {
    const dir = this.layerDir(layer, projectCwd, false);
    if (!dir) return void 0;
    const items = this.listLayerItems(layer, projectCwd);
    const target = items.find((item) => item.id === id);
    if (!target) return void 0;
    target.content = content.trim();
    target.updatedAt = nowIso;
    this.writeLayerItems(dir, this.layerTitle(layer, projectCwd), items);
    return target;
  }
  deleteFormalItem(layer, id, projectCwd) {
    const dir = this.layerDir(layer, projectCwd, false);
    if (!dir) return void 0;
    const items = this.listLayerItems(layer, projectCwd);
    const index = items.findIndex((item) => item.id === id);
    if (index < 0) return void 0;
    const [removed] = items.splice(index, 1);
    this.writeLayerItems(dir, this.layerTitle(layer, projectCwd), items);
    return removed;
  }
  layerDir(layer, projectCwd, ensure) {
    if (layer === "master") return this.masterMemoryDir;
    if (layer === "all-projects") return this.allProjectsMemoryDir;
    if (!projectCwd?.trim()) throw new Error("projectCwd is required for project memory layer");
    const normalized = normalizeProjectCwd(projectCwd);
    const key = projectKeyForCwd(normalized);
    const dir = join2(this.projectsMemoryDir, key);
    if (!existsSync3(dir)) {
      if (!ensure) return void 0;
      mkdirSync2(dir, { recursive: true });
      atomicWrite(join2(dir, "meta.json"), JSON.stringify({ key, cwd: normalized }, null, 2) + "\n");
    } else if (ensure && !existsSync3(join2(dir, "meta.json"))) {
      atomicWrite(join2(dir, "meta.json"), JSON.stringify({ key, cwd: normalized }, null, 2) + "\n");
    }
    return dir;
  }
  layerTitle(layer, projectCwd) {
    if (layer === "master") return "\u4E3B\u7BA1\u5C42\u8BB0\u5FC6 (Master)";
    if (layer === "all-projects") return "\u6240\u6709\u9879\u76EE\u901A\u7528\u8BB0\u5FC6 (All Projects)";
    return `\u9879\u76EE\u8BB0\u5FC6 (${projectCwd ? normalizeProjectCwd(projectCwd) : "Project"})`;
  }
  writeLayerItems(dir, title, items) {
    atomicWrite(join2(dir, "items.json"), JSON.stringify({ items }, null, 2) + "\n");
    atomicWrite(join2(dir, "index.md"), renderLayerMarkdown(title, items));
  }
  /* -------------------- Legacy & Unified Search Helpers ------------------- */
  readProfile() {
    if (!existsSync3(this.profileFile)) return DEFAULT_PROFILE;
    return readFileSync2(this.profileFile, "utf8").trim();
  }
  appendProfileBullets(bullets) {
    const cleaned = bullets.map((item) => item.trim()).filter(Boolean);
    if (!cleaned.length) return false;
    const current = this.readProfile();
    const existingLines = new Set(current.split("\n").map((line) => line.trim().toLowerCase()));
    const fresh = cleaned.map((line) => line.startsWith("- ") ? line : `- ${line}`).filter((line) => !existingLines.has(line.toLowerCase()));
    if (!fresh.length) return false;
    atomicWrite(this.profileFile, `${current}
${fresh.join("\n")}
`);
    return true;
  }
  upsertNote(topic, content, mode = "append") {
    const slug = slugify(topic);
    const filePath = join2(this.notesDir, `${slug}.md`);
    const trimmed = content.trim();
    const nowIso = (/* @__PURE__ */ new Date()).toISOString();
    if (existsSync3(filePath) && mode === "append") {
      const prev = readFileSync2(filePath, "utf8").trimEnd();
      if (!prev.includes(trimmed)) {
        atomicWrite(filePath, `${prev}

---
_Updated ${nowIso}_

${trimmed}
`);
      }
    } else {
      atomicWrite(filePath, `# ${topic.trim() || slug}

${trimmed}
`);
    }
    return {
      slug,
      title: topic.trim() || slug,
      path: filePath,
      content: readFileSync2(filePath, "utf8"),
      updatedAt: nowIso
    };
  }
  listNotes() {
    if (!existsSync3(this.notesDir)) return [];
    const entries = readdirSync2(this.notesDir).filter((name2) => name2.endsWith(".md")).sort();
    return entries.map((name2) => {
      const filePath = join2(this.notesDir, name2);
      const content = readFileSync2(filePath, "utf8");
      const firstHeading = content.match(/^#\s+(.+)$/m)?.[1]?.trim();
      const slug = name2.replace(/\.md$/, "");
      return {
        slug,
        title: firstHeading ?? slug,
        path: filePath,
        content,
        updatedAt: statSync2(filePath).mtime.toISOString()
      };
    });
  }
  searchNotes(query, limit = 5) {
    const tokens = query.normalize("NFKC").toLowerCase().split(/[\s,，。；;、/]+/).filter((token) => token.length >= 2);
    const fallback = query.normalize("NFKC").toLowerCase().trim();
    const terms = tokens.length ? tokens : fallback ? [fallback] : [];
    if (!terms.length) return [];
    const hits = [];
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
  searchFormal(query, options) {
    const terms = query.normalize("NFKC").toLowerCase().split(/[\s,，。；;、/]+/).filter((t) => t.length >= 2);
    const fallback = query.normalize("NFKC").toLowerCase().trim();
    const tokens = terms.length ? terms : fallback ? [fallback] : [];
    if (!tokens.length) return [];
    const snapshot = this.listFormalMemories();
    const targetCwd = options?.cwd ? normalizeProjectCwd(options.cwd) : void 0;
    const buckets = [
      { layer: "all-projects", title: "\u6240\u6709\u9879\u76EE\u5C42", path: join2(this.allProjectsMemoryDir, "index.md"), items: snapshot.allProjects }
    ];
    if (options?.includeMaster !== false) {
      buckets.push({ layer: "master", title: "\u4E3B\u7BA1\u5C42", path: join2(this.masterMemoryDir, "index.md"), items: snapshot.master });
    }
    for (const proj of snapshot.projects) {
      if (targetCwd && normalizeProjectCwd(proj.cwd) !== targetCwd) continue;
      buckets.push({
        layer: "project",
        title: `\u9879\u76EE ${proj.cwd}`,
        path: join2(this.projectsMemoryDir, proj.key, "index.md"),
        projectCwd: proj.cwd,
        items: proj.items
      });
    }
    const hits = [];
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
              ...bucket.projectCwd ? { projectCwd: bucket.projectCwd } : {}
            })
          );
        }
      }
    }
    const combined = [...hits, ...this.searchNotes(query, options?.limit ?? 5)];
    return combined.sort((a, b) => b.score - a.score).slice(0, options?.limit ?? 5);
  }
};

// src/context-sync.ts
var DEFAULT_FULL_EVERY_TURNS = 10;
var DEFAULT_FULL_MAX_AGE_MINUTES = 90;
var DEFAULT_DISPATCH_MAX_CHARS = 2400;
var DEFAULT_BOARD_MAX_CHARS = 1600;
var ACTIVE_BOARD_WINDOW_MS = 7 * 24 * 60 * 60 * 1e3;
var UPCOMING_TASK_WINDOW_MS = 48 * 60 * 60 * 1e3;
function sha2562(text) {
  return createHash3("sha256").update(text).digest("hex").slice(0, 16);
}
function truncateWithNote(text, maxChars, relPath) {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, Math.max(200, maxChars - 80)).trimEnd()}
\u2026\uFF08\u5DF2\u6309\u9884\u7B97\u622A\u65AD\uFF0C\u5168\u6587\u8BF7\u76F4\u63A5\u8BFB\u53D6 ${relPath}\uFF09`;
}
function countCompactionEvents(events) {
  let count = 0;
  for (const ev of events) {
    if (typeof ev.type === "string" && /compact/i.test(ev.type)) count += 1;
  }
  return count;
}
function countRealUserTurns(events) {
  let count = 0;
  for (const ev of events) {
    if (ev.type === "user/message") {
      const sourceKind = ev.data?.source?.kind;
      if (sourceKind === void 0 || sourceKind === "user") count += 1;
    } else if (ev.role === "user") {
      count += 1;
    }
  }
  return count;
}
function isUpcomingSoon(task, nowMs) {
  for (const iso of [task.deadline, task.nextNudgeAt, task.snoozedUntil]) {
    if (!iso) continue;
    const ts = Date.parse(iso);
    if (Number.isFinite(ts) && ts - nowMs <= UPCOMING_TASK_WINDOW_MS) return true;
  }
  return false;
}
var MasterContextSync = class {
  deps;
  fullSnapshotEveryTurns;
  fullSnapshotMaxAgeMs;
  dispatchStateMaxChars;
  boardMaxCharsPerWorkspace;
  frozenSystemPrompt;
  frozenMemoryHashes = /* @__PURE__ */ new Map();
  freezeEpoch = 0;
  resetVersion = 0;
  frozenAtResetVersion = -1;
  lastObservedEventCount = 0;
  lastObservedCompactionCount = 0;
  lastObservedUserTurns = 0;
  pendingInjectedUserTurns = 0;
  userTurnsSinceFullSnapshot = 0;
  lastFullSnapshotAtMs = 0;
  needsFullSnapshot = true;
  lastDelivered;
  constructor(deps) {
    this.deps = deps;
    this.fullSnapshotEveryTurns = Math.max(1, deps.config?.fullSnapshotEveryTurns ?? DEFAULT_FULL_EVERY_TURNS);
    this.fullSnapshotMaxAgeMs = Math.max(1, deps.config?.fullSnapshotMaxAgeMinutes ?? DEFAULT_FULL_MAX_AGE_MINUTES) * 6e4;
    this.dispatchStateMaxChars = Math.max(400, deps.config?.dispatchStateMaxChars ?? DEFAULT_DISPATCH_MAX_CHARS);
    this.boardMaxCharsPerWorkspace = Math.max(400, deps.config?.boardMaxCharsPerWorkspace ?? DEFAULT_BOARD_MAX_CHARS);
  }
  collectLongTermMemoryFiles() {
    const files = /* @__PURE__ */ new Map();
    const globalMd = this.deps.memory.dual.readGlobalStaticFiles();
    if (globalMd.persona) files.set("long_term/global/persona.md", globalMd.persona);
    if (globalMd.userProfile) files.set("long_term/global/user_profile.md", globalMd.userProfile);
    if (globalMd.proactivePolicy) files.set("long_term/global/proactive_policy.md", globalMd.proactivePolicy);
    for (const profile of this.deps.memory.dual.readWorkspaceProfiles()) {
      files.set(profile.relPath, profile.content);
    }
    const masterItems = this.deps.store.listLayerItems("master");
    if (masterItems.length) {
      files.set("legacy:master", masterItems.map((i) => `- ${i.content}`).join("\n"));
    }
    const allProjectItems = this.deps.store.listLayerItems("all-projects");
    if (allProjectItems.length) {
      files.set("legacy:all-projects", allProjectItems.map((i) => `- ${i.content}`).join("\n"));
    }
    return files;
  }
  buildMasterMemoryBlockWithProfiles() {
    const base = this.deps.memory.buildContextMemoryBlock("master");
    const profiles = this.deps.memory.dual.readWorkspaceProfiles();
    if (!profiles.length) return base;
    const extra = profiles.map((p) => `### ${p.relPath}
${p.content}`).join("\n\n");
    return `${base}

${extra}`.trim();
  }
  observeSessionEvents(events) {
    if (!events) return { resetDetected: false };
    const eventCount = events.length;
    const compactionCount = countCompactionEvents(events);
    const userTurns = countRealUserTurns(events);
    const resetDetected = compactionCount > this.lastObservedCompactionCount || this.lastObservedEventCount > 0 && eventCount < this.lastObservedEventCount;
    if (resetDetected) {
      this.resetVersion += 1;
      this.needsFullSnapshot = true;
      this.pendingInjectedUserTurns = 0;
      this.lastObservedUserTurns = userTurns;
    } else if (userTurns > this.lastObservedUserTurns) {
      const observedDelta = userTurns - this.lastObservedUserTurns;
      const consumedPending = Math.min(observedDelta, this.pendingInjectedUserTurns);
      this.pendingInjectedUserTurns -= consumedPending;
      const nativeUserTurns = observedDelta - consumedPending;
      if (nativeUserTurns > 0) {
        this.userTurnsSinceFullSnapshot += nativeUserTurns;
      }
      this.lastObservedUserTurns = userTurns;
    }
    this.lastObservedEventCount = eventCount;
    this.lastObservedCompactionCount = compactionCount;
    return { resetDetected };
  }
  captureLiveState() {
    const now = this.deps.now();
    const nowMs = now.getTime();
    const nowIso = now.toISOString();
    const memoryFiles = this.collectLongTermMemoryFiles();
    const settings = this.deps.store.readSettings();
    const settingsText = formatSettingsSummary(settings);
    const rawDispatch = this.deps.memory.dual.readDispatchState();
    const dispatchState = rawDispatch ? truncateWithNote(rawDispatch, this.dispatchStateMaxChars, "runtime/orchestrator/dispatch_state.md") : "";
    const allOpenTasks = this.deps.listOpenTasks();
    const workspaces = [...this.deps.listWorkspaces(allOpenTasks)].sort(
      (a, b) => normalizeProjectCwd(a.path).localeCompare(normalizeProjectCwd(b.path))
    );
    const openTaskCwds = new Set(allOpenTasks.map((t) => normalizeProjectCwd(t.cwd)));
    const workspaceBoards = [];
    const workspaceHashes = {};
    for (const ws of workspaces) {
      const norm = normalizeProjectCwd(ws.path);
      const wsKey = projectKeyForCwd(norm);
      const board = this.deps.memory.dual.readWorkspaceBoard(wsKey);
      const isActive = openTaskCwds.has(norm) || board !== void 0 && nowMs - board.updatedAtMs <= ACTIVE_BOARD_WINDOW_MS;
      let boardDigest;
      if (board && isActive) {
        boardDigest = {
          path: ws.path,
          ...ws.title ? { title: ws.title } : {},
          relPath: board.relPath,
          content: truncateWithNote(board.content, this.boardMaxCharsPerWorkspace, board.relPath)
        };
        workspaceBoards.push(boardDigest);
      }
      workspaceHashes[norm] = sha2562(
        JSON.stringify({
          title: ws.title ?? "",
          boardSummary: ws.boardSummary ?? "",
          board: boardDigest?.content ?? ""
        })
      );
    }
    const expandedTasks = [];
    let foldedLaterCount = 0;
    for (const task of allOpenTasks) {
      if (task.column === "running" || task.column === "needs_you" || task.column === "triage" || isUpcomingSoon(task, nowMs)) {
        expandedTasks.push(task);
      } else {
        foldedLaterCount += 1;
      }
    }
    const taskHashes = {};
    for (const task of expandedTasks) {
      taskHashes[task.id] = sha2562(formatTaskLine(task));
    }
    const pendingCandidatesCount = Math.max(
      this.deps.memory.listCandidates().length,
      this.deps.memory.listProposals("pending").length
    );
    const longTermCount = this.deps.memory.dual.countMarkdownFiles("long_term");
    const runtimeCount = this.deps.memory.dual.countMarkdownFiles("runtime");
    const memoryIndexSummary = `\u8BB0\u5FC6\u7D22\u5F15\u6982\u89C8\uFF1Along_term ${longTermCount} \u7BC7 / runtime ${runtimeCount} \u7BC7 / \u5F85\u5BA1\u63D0\u6848 ${pendingCandidatesCount} \u6761`;
    const sectionHashes = {
      settings: sha2562(settingsText),
      dispatchState: sha2562(dispatchState),
      workspaces: workspaceHashes,
      tasks: taskHashes,
      foldedLaterCount: String(foldedLaterCount),
      pendingCount: String(pendingCandidatesCount),
      memoryIndexSummary: sha2562(memoryIndexSummary)
    };
    const memHashRecord = {};
    for (const [k, v] of memoryFiles.entries()) memHashRecord[k] = sha2562(v);
    const combinedHash = sha2562(JSON.stringify({ sectionHashes, memHashRecord }));
    return {
      nowIso,
      nowMs,
      memoryFiles,
      settings,
      settingsText,
      dispatchState,
      workspaces,
      workspaceBoards,
      expandedTasks,
      foldedLaterCount,
      pendingCandidatesCount,
      memoryIndexSummary,
      sectionHashes,
      combinedHash
    };
  }
  /**
   * Returns Master's frozen Layer 1 system prompt.
   * Rebuilds ONLY on initial cold start or when context compaction / session reset is detected.
   */
  getFrozenSystemPrompt(events) {
    this.observeSessionEvents(events);
    if (this.frozenSystemPrompt !== void 0 && this.frozenAtResetVersion === this.resetVersion) {
      return { text: this.frozenSystemPrompt, rebuilt: false, epoch: this.freezeEpoch };
    }
    const memoryFiles = this.collectLongTermMemoryFiles();
    const memoryBlock = this.buildMasterMemoryBlockWithProfiles();
    const bundledSkillsBlock = renderBundledSkillsBlock(this.deps.store.readSettings().enabledSkills);
    const compiled = compileMasterContext({
      memoryBlock,
      bundledSkillsBlock,
      openTasks: []
    });
    this.frozenSystemPrompt = compiled.staticPrefix;
    this.freezeEpoch += 1;
    this.frozenAtResetVersion = this.resetVersion;
    this.frozenMemoryHashes = /* @__PURE__ */ new Map();
    for (const [k, v] of memoryFiles.entries()) {
      this.frozenMemoryHashes.set(k, sha2562(v));
    }
    this.needsFullSnapshot = true;
    return { text: this.frozenSystemPrompt, rebuilt: true, epoch: this.freezeEpoch };
  }
  /** Compiles a fresh, un-frozen Master context (used for previews, diagnostics, and full baseline snapshots). */
  compileLiveMasterContext(triggerSignals) {
    const live = this.captureLiveState();
    const bundledSkillsBlock = renderBundledSkillsBlock(live.settings.enabledSkills);
    return compileMasterContext({
      memoryBlock: this.buildMasterMemoryBlockWithProfiles(),
      bundledSkillsBlock,
      openTasks: live.expandedTasks,
      foldedLaterCount: live.foldedLaterCount,
      settings: live.settings,
      workspaces: live.workspaces,
      dispatchState: live.dispatchState,
      workspaceBoards: live.workspaceBoards,
      memoryIndexSummary: live.memoryIndexSummary,
      pendingCandidatesCount: live.pendingCandidatesCount,
      nowIso: live.nowIso,
      ...triggerSignals?.length ? { triggerSignals } : {}
    });
  }
  /**
   * Builds the append-only tail update (Full Snapshot / Hash Delta / 0-byte unchanged)
   * and commits delivery state immediately (used by synchronous tool calls like `autopilot_context_sync`).
   */
  buildTailUpdate(options) {
    const { result, commit } = this.prepareTailUpdate(options);
    commit();
    return result;
  }
  /**
   * Prepares the append-only tail update without advancing delivery state until `commit()`
   * is called after the host confirms prompt delivery.
   */
  prepareTailUpdate(options) {
    this.getFrozenSystemPrompt(options?.events);
    const projectedTurns = this.userTurnsSinceFullSnapshot + (options?.countAsUserTurn ? 1 : 0);
    const live = this.captureLiveState();
    const prev = this.lastDelivered;
    let fullReason = null;
    if (options?.forceFull) {
      fullReason = "force-full";
    } else if (!prev) {
      fullReason = "initial";
    } else if (this.needsFullSnapshot) {
      fullReason = "compaction-reset";
    } else if (options?.sinceHash && options.sinceHash !== prev.combinedHash) {
      fullReason = "hash-mismatch";
    } else if (projectedTurns >= this.fullSnapshotEveryTurns) {
      fullReason = "turn-threshold";
    } else if (live.nowMs - this.lastFullSnapshotAtMs >= this.fullSnapshotMaxAgeMs) {
      fullReason = "time-threshold";
    }
    const memoryFileHashes = /* @__PURE__ */ new Map();
    for (const [k, v] of live.memoryFiles.entries()) memoryFileHashes.set(k, sha2562(v));
    const taskLines = /* @__PURE__ */ new Map();
    for (const t of live.expandedTasks) taskLines.set(t.id, formatTaskLine(t));
    const boardByNorm = new Map(live.workspaceBoards.map((b) => [normalizeProjectCwd(b.path), b]));
    const workspaceEntries = /* @__PURE__ */ new Map();
    for (const ws of live.workspaces) {
      const norm = normalizeProjectCwd(ws.path);
      const label = ws.title && ws.title !== ws.path ? `${ws.title} (${ws.path})` : ws.path;
      const summaryLine = ws.boardSummary ? `- ${label} \u2014 ${ws.boardSummary}` : `- ${label}`;
      workspaceEntries.set(norm, { label, summaryLine, board: boardByNorm.get(norm) });
    }
    let committed = false;
    const makeCommit = (mode) => () => {
      if (committed) return;
      committed = true;
      if (options?.countAsUserTurn) {
        this.userTurnsSinceFullSnapshot += 1;
        this.pendingInjectedUserTurns += 1;
      }
      if (mode === "full" || mode === "delta") {
        this.lastDelivered = {
          combinedHash: live.combinedHash,
          sectionHashes: live.sectionHashes,
          memoryFileHashes,
          taskLines,
          workspaceEntries,
          pendingCandidatesCount: live.pendingCandidatesCount,
          foldedLaterCount: live.foldedLaterCount
        };
      }
      if (mode === "full") {
        this.userTurnsSinceFullSnapshot = 0;
        this.lastFullSnapshotAtMs = live.nowMs;
        this.needsFullSnapshot = false;
      }
    };
    if (fullReason) {
      const memoryDiffBlocks2 = this.formatMemoryDiffBlocks(live.memoryFiles, this.frozenMemoryHashes);
      const compiled = compileMasterContext({
        memoryBlock: "",
        // Only the dynamic dashboard is sent in the tail.
        openTasks: live.expandedTasks,
        foldedLaterCount: live.foldedLaterCount,
        settings: live.settings,
        workspaces: live.workspaces,
        dispatchState: live.dispatchState,
        workspaceBoards: live.workspaceBoards,
        memoryIndexSummary: live.memoryIndexSummary,
        pendingCandidatesCount: live.pendingCandidatesCount,
        nowIso: live.nowIso,
        ...options?.triggerSignals?.length ? { triggerSignals: options.triggerSignals } : {}
      });
      const parts = [
        `[Autopilot Context \xB7 Full Snapshot (${fullReason}) @ ${live.nowIso} | hash=${live.combinedHash}]`,
        ...memoryDiffBlocks2.length ? ["### \u957F\u671F\u8BB0\u5FC6\u6587\u4EF6\u53D8\u66F4\uFF08\u76F8\u5BF9\u51BB\u7ED3\u524D\u7F00\uFF09", ...memoryDiffBlocks2, ""] : [],
        compiled.dynamicDashboard
      ];
      return {
        result: {
          mode: "full",
          reason: fullReason,
          combinedHash: live.combinedHash,
          nowIso: live.nowIso,
          freezeEpoch: this.freezeEpoch,
          userTurnsSinceFullSnapshot: 0,
          text: parts.join("\n").trim(),
          unchanged: false
        },
        commit: makeCommit("full")
      };
    }
    const deltaParts = [];
    const memoryDiffBlocks = this.formatMemoryDiffBlocks(live.memoryFiles, prev.memoryFileHashes);
    if (memoryDiffBlocks.length) {
      deltaParts.push("### \u957F\u671F\u8BB0\u5FC6\u6587\u4EF6\u53D8\u66F4", ...memoryDiffBlocks);
    }
    if (options?.triggerSignals?.length) {
      deltaParts.push(`\u786E\u5B9A\u6027\u89E6\u53D1\u4FE1\u53F7\uFF1A${options.triggerSignals.join("\uFF1B")}`);
    }
    if (live.sectionHashes.settings !== prev.sectionHashes.settings && live.settingsText) {
      deltaParts.push(live.settingsText);
    }
    if (live.sectionHashes.pendingCount !== prev.sectionHashes.pendingCount) {
      deltaParts.push(`\u8BB0\u5FC6\u5019\u9009\u533A\u5F85\u5BA1\u53D8\u66F4\uFF1A${prev.pendingCandidatesCount} \u2192 ${live.pendingCandidatesCount} \u6761`);
    }
    if (live.sectionHashes.dispatchState !== prev.sectionHashes.dispatchState) {
      deltaParts.push(
        "### \u603B\u7BA1\u8C03\u5EA6\u6001\u66F4\u65B0 (runtime/orchestrator/dispatch_state.md)",
        live.dispatchState || "\uFF08\u5DF2\u6E05\u7A7A\uFF09"
      );
    }
    const wsDeltaLines = [];
    for (const [norm, hash] of Object.entries(live.sectionHashes.workspaces)) {
      if (prev.sectionHashes.workspaces[norm] === hash) continue;
      const entry = workspaceEntries.get(norm);
      wsDeltaLines.push(entry.summaryLine);
      if (entry.board) {
        wsDeltaLines.push(`#### ${entry.label} [${entry.board.relPath}]`, entry.board.content);
      }
    }
    for (const norm of Object.keys(prev.sectionHashes.workspaces)) {
      if (!(norm in live.sectionHashes.workspaces)) {
        const old = prev.workspaceEntries.get(norm);
        wsDeltaLines.push(`- [\u5DF2\u79FB\u9664\u5DE5\u4F5C\u533A] ${old?.label ?? norm}`);
      }
    }
    if (wsDeltaLines.length) {
      deltaParts.push("### \u5DE5\u4F5C\u533A\u4E0E\u9762\u677F\u53D8\u66F4", ...wsDeltaLines);
    }
    const taskDeltaLines = [];
    for (const [id, hash] of Object.entries(live.sectionHashes.tasks)) {
      if (prev.sectionHashes.tasks[id] === hash) continue;
      const tag = id in prev.sectionHashes.tasks ? "[\u66F4\u65B0]" : "[\u65B0\u589E]";
      taskDeltaLines.push(`${tag} ${taskLines.get(id)}`);
    }
    for (const id of Object.keys(prev.sectionHashes.tasks)) {
      if (!(id in live.sectionHashes.tasks)) {
        taskDeltaLines.push(`- [\u5DF2\u79FB\u9664/\u5B8C\u6210/\u6298\u53E0] task_id=${id}`);
      }
    }
    if (live.sectionHashes.foldedLaterCount !== prev.sectionHashes.foldedLaterCount) {
      taskDeltaLines.push(`- \u8FDC\u671F\u6392\u671F/\u6302\u8D77\u4EFB\u52A1\u6570\uFF1A${prev.foldedLaterCount} \u2192 ${live.foldedLaterCount}`);
    }
    if (taskDeltaLines.length) {
      deltaParts.push("### \u4EFB\u52A1\u53D8\u66F4", ...taskDeltaLines);
    }
    if (!deltaParts.length) {
      return {
        result: {
          mode: "unchanged",
          reason: "no-changes",
          combinedHash: live.combinedHash,
          nowIso: live.nowIso,
          freezeEpoch: this.freezeEpoch,
          userTurnsSinceFullSnapshot: projectedTurns,
          text: "",
          unchanged: true
        },
        commit: makeCommit("unchanged")
      };
    }
    const text = [
      `[Autopilot Context \xB7 Delta @ ${live.nowIso} | hash=${live.combinedHash}]`,
      ...deltaParts,
      "\uFF08\u5176\u4F59\u9762\u677F\u533A\u5757\u672A\u53D8\uFF0C\u6CBF\u7528\u524D\u5E8F\u5FEB\u7167\uFF09"
    ].join("\n");
    return {
      result: {
        mode: "delta",
        reason: "changed",
        combinedHash: live.combinedHash,
        nowIso: live.nowIso,
        freezeEpoch: this.freezeEpoch,
        userTurnsSinceFullSnapshot: projectedTurns,
        text,
        unchanged: false
      },
      commit: makeCommit("delta")
    };
  }
  formatMemoryDiffBlocks(currentFiles, baselineHashes) {
    const blocks = [];
    for (const [key, content] of currentFiles.entries()) {
      const h = sha2562(content);
      if (baselineHashes.get(key) === h) continue;
      const label = key.startsWith("legacy:") ? `\u6B63\u5F0F\u8BB0\u5FC6 (${key.slice(7)})` : key;
      blocks.push(`#### ${label}\uFF08\u5DF2\u66F4\u65B0\uFF09`, content);
    }
    for (const key of baselineHashes.keys()) {
      if (!currentFiles.has(key)) {
        const label = key.startsWith("legacy:") ? `\u6B63\u5F0F\u8BB0\u5FC6 (${key.slice(7)})` : key;
        blocks.push(`- ${label}\uFF08\u5DF2\u6E05\u7A7A/\u79FB\u9664\uFF09`);
      }
    }
    return blocks;
  }
};

// src/telemetry.ts
import { createHash as createHash4 } from "node:crypto";
import { existsSync as existsSync4, readFileSync as readFileSync3 } from "node:fs";
import { join as join3 } from "node:path";
var MAX_RECENT_SAMPLES = 25;
function shortHash(text) {
  return createHash4("sha256").update(text).digest("hex").slice(0, 16);
}
function asRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}
function finiteNonNeg(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : void 0;
}
function firstNum(...values) {
  for (const v of values) {
    const n = finiteNonNeg(v);
    if (n !== void 0) return n;
  }
  return void 0;
}
function extractUsageRecord(event) {
  const data = asRecord(event.data);
  const msg = asRecord(data?.message);
  const msgMeta = asRecord(msg?.metadata);
  const dataMeta = asRecord(data?.metadata);
  const rawEvent = asRecord(event);
  return asRecord(msg?.usage) ?? asRecord(data?.usage) ?? asRecord(msgMeta?.usage) ?? asRecord(dataMeta?.usage) ?? asRecord(rawEvent?.usage);
}
function collectUsageKeyPaths(obj, out, prefix = "", depth = 0) {
  if (depth > 3) return;
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    out.add(path);
    const child = asRecord(v);
    if (child) collectUsageKeyPaths(child, out, path, depth + 1);
  }
}
function parseUsageFields(usage) {
  const promptDetails = asRecord(usage.prompt_tokens_details) ?? asRecord(usage.promptTokensDetails);
  const inputDetails = asRecord(usage.input_tokens_details) ?? asRecord(usage.inputTokensDetails);
  const cacheObj = asRecord(usage.cache) ?? asRecord(usage.promptCache) ?? asRecord(usage.prompt_cache);
  const inputObj = asRecord(usage.input) ?? asRecord(usage.prompt);
  const outputObj = asRecord(usage.output) ?? asRecord(usage.completion);
  const deepseekHit = firstNum(
    usage.prompt_cache_hit_tokens,
    usage.promptCacheHitTokens,
    usage.cache_hit_tokens,
    usage.cacheHitTokens,
    cacheObj?.hit,
    cacheObj?.hitTokens,
    cacheObj?.hit_tokens
  );
  const deepseekMiss = firstNum(
    usage.prompt_cache_miss_tokens,
    usage.promptCacheMissTokens,
    usage.cache_miss_tokens,
    usage.cacheMissTokens,
    cacheObj?.miss,
    cacheObj?.missTokens,
    cacheObj?.miss_tokens
  );
  const anthropicRead = firstNum(
    usage.cache_read_input_tokens,
    usage.cacheReadInputTokens,
    usage.cache_read_tokens,
    usage.cacheReadTokens,
    usage.cacheRead,
    usage.cache_read,
    cacheObj?.read,
    cacheObj?.readTokens,
    cacheObj?.read_tokens,
    inputObj?.cacheRead,
    inputObj?.cache_read
  );
  const anthropicWrite = firstNum(
    usage.cache_creation_input_tokens,
    usage.cacheCreationInputTokens,
    usage.cache_write_input_tokens,
    usage.cacheWriteInputTokens,
    usage.cache_write_tokens,
    usage.cacheWriteTokens,
    usage.cacheWrite,
    usage.cache_write,
    cacheObj?.write,
    cacheObj?.writeTokens,
    cacheObj?.write_tokens,
    cacheObj?.creation,
    inputObj?.cacheWrite,
    inputObj?.cache_write
  );
  const genericCached = firstNum(
    usage.cached_tokens,
    usage.cachedTokens,
    usage.cached_input_tokens,
    usage.cachedInputTokens,
    usage.cachedContentTokenCount,
    promptDetails?.cached_tokens,
    promptDetails?.cachedTokens,
    inputDetails?.cached_tokens,
    inputDetails?.cachedTokens,
    inputObj?.cached,
    inputObj?.cachedTokens,
    cacheObj?.cached
  );
  const rawInput = firstNum(
    usage.prompt_tokens,
    usage.promptTokens,
    usage.input_tokens,
    usage.inputTokens,
    usage.input,
    usage.prompt,
    usage.promptTokenCount,
    inputObj?.total,
    inputObj?.tokens,
    inputObj?.uncached
  );
  const outputTokens = firstNum(
    usage.completion_tokens,
    usage.completionTokens,
    usage.output_tokens,
    usage.outputTokens,
    usage.output,
    usage.completion,
    usage.candidatesTokenCount,
    outputObj?.total,
    outputObj?.tokens
  ) ?? 0;
  if (deepseekHit !== void 0 || deepseekMiss !== void 0) {
    const cacheHitTokens = deepseekHit ?? 0;
    const cacheMissTokens = deepseekMiss ?? (rawInput !== void 0 ? Math.max(0, rawInput - cacheHitTokens) : 0);
    const inputTokens = rawInput !== void 0 ? Math.max(rawInput, cacheHitTokens + cacheMissTokens) : cacheHitTokens + cacheMissTokens;
    return {
      hasCacheMetrics: true,
      cacheHitTokens,
      cacheMissTokens,
      inputTokens,
      outputTokens
    };
  }
  if (anthropicRead !== void 0 || anthropicWrite !== void 0) {
    const cacheHitTokens = anthropicRead ?? 0;
    const cacheWriteTokens = anthropicWrite ?? 0;
    const rawIsTotal = usage.input_tokens === void 0 && usage.cache_read_input_tokens === void 0 && rawInput !== void 0 && rawInput >= cacheHitTokens + cacheWriteTokens;
    const cacheMissTokens = rawIsTotal ? Math.max(0, rawInput - cacheHitTokens) : (rawInput ?? 0) + cacheWriteTokens;
    const inputTokens = rawIsTotal ? rawInput : cacheHitTokens + cacheMissTokens;
    return {
      hasCacheMetrics: true,
      cacheHitTokens,
      cacheMissTokens,
      ...cacheWriteTokens > 0 ? { cacheWriteTokens } : {},
      inputTokens,
      outputTokens
    };
  }
  if (genericCached !== void 0) {
    const cacheHitTokens = genericCached;
    const inputTokens = rawInput !== void 0 ? Math.max(rawInput, cacheHitTokens) : cacheHitTokens;
    const cacheMissTokens = Math.max(0, inputTokens - cacheHitTokens);
    return {
      hasCacheMetrics: true,
      cacheHitTokens,
      cacheMissTokens,
      inputTokens,
      outputTokens
    };
  }
  if (rawInput !== void 0 || outputTokens > 0) {
    return {
      hasCacheMetrics: false,
      cacheHitTokens: 0,
      cacheMissTokens: 0,
      inputTokens: rawInput ?? 0,
      outputTokens
    };
  }
  return null;
}
var SessionDiagnosticsAccumulator = class {
  eventTypes = /* @__PURE__ */ new Set();
  assistantDataKeys = /* @__PURE__ */ new Set();
  assistantMsgKeys = /* @__PURE__ */ new Set();
  usageKeys = /* @__PURE__ */ new Set();
  seenKeys = /* @__PURE__ */ new Set();
  usageSamples = [];
  compactionEventsObserved = 0;
  totalInputTokens = 0;
  totalOutputTokens = 0;
  totalCacheHitTokens = 0;
  totalCacheMissTokens = 0;
  cached;
  ingestRange(events, startIdx, fallbackIso) {
    if (startIdx >= events.length) return;
    this.cached = void 0;
    for (let idx = startIdx; idx < events.length; idx++) {
      const event = events[idx];
      if (typeof event.type === "string" && event.type) {
        this.eventTypes.add(event.type);
        if (/compact/i.test(event.type)) this.compactionEventsObserved += 1;
      }
      const data = asRecord(event.data);
      const msg = asRecord(data?.message);
      if (event.type === "assistant/message") {
        if (data) for (const k of Object.keys(data)) this.assistantDataKeys.add(k);
        if (msg) for (const k of Object.keys(msg)) this.assistantMsgKeys.add(k);
      }
      const usageRec = extractUsageRecord(event);
      if (!usageRec) continue;
      collectUsageKeyPaths(usageRec, this.usageKeys);
      const parsed = parseUsageFields(usageRec);
      if (!parsed) continue;
      const dedupeKey = typeof data?.turn === "number" && typeof data?.step === "number" ? `ts:${data.turn}:${data.step}` : typeof msg?.id === "string" && msg.id ? `msg:${msg.id}` : typeof event.seq === "number" ? `seq:${event.seq}:${event.type}` : `idx:${idx}:${event.type}`;
      if (this.seenKeys.has(dedupeKey)) continue;
      this.seenKeys.add(dedupeKey);
      this.totalInputTokens += parsed.inputTokens;
      this.totalOutputTokens += parsed.outputTokens;
      if (!parsed.hasCacheMetrics) continue;
      this.totalCacheHitTokens += parsed.cacheHitTokens;
      this.totalCacheMissTokens += parsed.cacheMissTokens;
      const denom = parsed.cacheHitTokens + parsed.cacheMissTokens;
      const source = asRecord(msg?.source) ?? asRecord(data?.source);
      const at = typeof event.time === "number" && Number.isFinite(event.time) ? new Date(event.time).toISOString() : typeof event.timestamp === "string" && event.timestamp ? event.timestamp : fallbackIso;
      this.usageSamples.push(
        stripUndefined({
          key: dedupeKey,
          at,
          seq: typeof event.seq === "number" ? event.seq : void 0,
          turn: typeof data?.turn === "number" ? data.turn : void 0,
          step: typeof data?.step === "number" ? data.step : void 0,
          provider: typeof source?.provider === "string" ? source.provider : void 0,
          model: typeof source?.model === "string" ? source.model : void 0,
          cacheHitTokens: parsed.cacheHitTokens,
          cacheMissTokens: parsed.cacheMissTokens,
          cacheWriteTokens: parsed.cacheWriteTokens,
          inputTokens: parsed.inputTokens,
          outputTokens: parsed.outputTokens,
          hitRate: denom > 0 ? parsed.cacheHitTokens / denom : 0
        })
      );
    }
  }
  snapshot() {
    if (!this.cached) {
      this.cached = {
        observedEventTypes: [...this.eventTypes].sort(),
        observedAssistantDataKeys: [...this.assistantDataKeys].sort(),
        observedAssistantMessageKeys: [...this.assistantMsgKeys].sort(),
        observedUsageKeys: [...this.usageKeys].sort(),
        compactionEventsObserved: this.compactionEventsObserved,
        usageSamples: [...this.usageSamples],
        totalInputTokens: this.totalInputTokens,
        totalOutputTokens: this.totalOutputTokens,
        totalCacheHitTokens: this.totalCacheHitTokens,
        totalCacheMissTokens: this.totalCacheMissTokens
      };
    }
    return this.cached;
  }
};
function extractSessionDiagnostics(events, fallbackIso) {
  const acc = new SessionDiagnosticsAccumulator();
  acc.ingestRange(events, 0, fallbackIso);
  return acc.snapshot();
}
var MasterTelemetry = class {
  persistPath;
  now;
  promptEvals = 0;
  promptMutations = 0;
  staticMutations = 0;
  dynamicMutations = 0;
  runsObserved = 0;
  currentRunId = 0;
  evalsInCurrentRun = 0;
  maxEvalsPerRun = 0;
  lastPromptHash;
  lastStaticHash;
  lastDynamicHash;
  lastEvalAt;
  triageRuns = 0;
  triageNoActionCount = 0;
  triageEscalatedCount = 0;
  triageErrors = 0;
  recentPromptEvals = [];
  accumulator = new SessionDiagnosticsAccumulator();
  ingestedCount = 0;
  lastEventRef;
  lastEventSeq;
  lastEventTime;
  diagnostics = this.accumulator.snapshot();
  constructor(stateDir, now = () => /* @__PURE__ */ new Date()) {
    this.persistPath = join3(stateDir, "runtime", "orchestrator", "kv_telemetry.json");
    this.now = now;
    this.restoreIfPresent();
  }
  restoreIfPresent() {
    if (!existsSync4(this.persistPath)) return;
    try {
      const parsed = JSON.parse(readFileSync3(this.persistPath, "utf8"));
      if (parsed.summary) {
        this.promptEvals = parsed.summary.promptEvals ?? 0;
        this.promptMutations = parsed.summary.promptMutations ?? 0;
        this.staticMutations = parsed.summary.staticMutations ?? 0;
        this.dynamicMutations = parsed.summary.dynamicMutations ?? 0;
        this.runsObserved = parsed.summary.runsObserved ?? 0;
        this.currentRunId = this.runsObserved;
        this.maxEvalsPerRun = parsed.summary.maxEvalsPerRun ?? 0;
        this.triageRuns = parsed.summary.triageRuns ?? 0;
        this.triageNoActionCount = parsed.summary.triageNoActionCount ?? 0;
        this.triageEscalatedCount = parsed.summary.triageEscalatedCount ?? 0;
        this.triageErrors = parsed.summary.triageErrors ?? 0;
        this.lastEvalAt = parsed.summary.lastEvalAt;
      }
      if (Array.isArray(parsed.recentPromptEvals)) {
        this.recentPromptEvals = parsed.recentPromptEvals.slice(-MAX_RECENT_SAMPLES);
        const last = this.recentPromptEvals[this.recentPromptEvals.length - 1];
        if (last) {
          this.lastPromptHash = last.promptHash;
          this.lastStaticHash = last.staticHash;
          this.lastDynamicHash = last.dynamicHash;
        }
      }
    } catch {
    }
  }
  onMasterRunStart() {
    this.runsObserved += 1;
    this.currentRunId = this.runsObserved;
    this.evalsInCurrentRun = 0;
  }
  recordTriageOutcome(outcome) {
    this.triageRuns += 1;
    if (outcome === "NO_ACTION") this.triageNoActionCount += 1;
    else if (outcome === "ESCALATE") this.triageEscalatedCount += 1;
    else this.triageErrors += 1;
  }
  recordPromptEval(compiled) {
    const at = this.now().toISOString();
    const promptHash = shortHash(compiled.fullPrompt);
    const staticHash = shortHash(compiled.staticPrefix);
    const dynamicHash = shortHash(compiled.dynamicDashboard);
    const hasPrev = this.lastPromptHash !== void 0;
    const changed = hasPrev && promptHash !== this.lastPromptHash;
    const staticChanged = hasPrev && staticHash !== this.lastStaticHash;
    const dynamicChanged = hasPrev && dynamicHash !== this.lastDynamicHash;
    this.promptEvals += 1;
    if (changed) this.promptMutations += 1;
    if (staticChanged) this.staticMutations += 1;
    if (dynamicChanged) this.dynamicMutations += 1;
    if (this.currentRunId > 0) {
      this.evalsInCurrentRun += 1;
      if (this.evalsInCurrentRun > this.maxEvalsPerRun) {
        this.maxEvalsPerRun = this.evalsInCurrentRun;
      }
    }
    this.lastPromptHash = promptHash;
    this.lastStaticHash = staticHash;
    this.lastDynamicHash = dynamicHash;
    this.lastEvalAt = at;
    const sample = {
      at,
      runId: this.currentRunId,
      evalInRun: this.currentRunId > 0 ? this.evalsInCurrentRun : 0,
      promptHash,
      staticHash,
      dynamicHash,
      promptChars: compiled.fullPrompt.length,
      changed,
      staticChanged,
      dynamicChanged
    };
    this.recentPromptEvals.push(sample);
    if (this.recentPromptEvals.length > MAX_RECENT_SAMPLES) {
      this.recentPromptEvals.splice(0, this.recentPromptEvals.length - MAX_RECENT_SAMPLES);
    }
    return sample;
  }
  ingestSessionEvents(events) {
    const len = events.length;
    const tail = len > 0 ? events[len - 1] : void 0;
    if (len === this.ingestedCount && (len === 0 || tail === this.lastEventRef && tail?.seq === this.lastEventSeq && tail?.time === this.lastEventTime)) {
      return;
    }
    const fallbackIso = this.now().toISOString();
    if (this.ingestedCount > 0 && len > this.ingestedCount) {
      const prevTail = events[this.ingestedCount - 1];
      if (prevTail === this.lastEventRef && prevTail?.seq === this.lastEventSeq && prevTail?.time === this.lastEventTime) {
        this.accumulator.ingestRange(events, this.ingestedCount, fallbackIso);
        this.ingestedCount = len;
        this.lastEventRef = tail;
        this.lastEventSeq = tail?.seq;
        this.lastEventTime = tail?.time;
        this.diagnostics = this.accumulator.snapshot();
        return;
      }
    }
    this.accumulator = new SessionDiagnosticsAccumulator();
    this.accumulator.ingestRange(events, 0, fallbackIso);
    this.ingestedCount = len;
    this.lastEventRef = tail;
    this.lastEventSeq = tail?.seq;
    this.lastEventTime = tail?.time;
    this.diagnostics = this.accumulator.snapshot();
  }
  summary() {
    const denom = this.diagnostics.totalCacheHitTokens + this.diagnostics.totalCacheMissTokens;
    const lastUsage = this.diagnostics.usageSamples[this.diagnostics.usageSamples.length - 1];
    return stripUndefined({
      promptEvals: this.promptEvals,
      promptMutations: this.promptMutations,
      staticMutations: this.staticMutations,
      dynamicMutations: this.dynamicMutations,
      runsObserved: this.runsObserved,
      maxEvalsPerRun: this.maxEvalsPerRun,
      usageSamples: this.diagnostics.usageSamples.length,
      totalCacheHitTokens: this.diagnostics.totalCacheHitTokens,
      totalCacheMissTokens: this.diagnostics.totalCacheMissTokens,
      totalInputTokens: this.diagnostics.totalInputTokens,
      totalOutputTokens: this.diagnostics.totalOutputTokens,
      cacheHitRate: denom > 0 ? this.diagnostics.totalCacheHitTokens / denom : void 0,
      triageRuns: this.triageRuns > 0 ? this.triageRuns : void 0,
      triageNoActionCount: this.triageRuns > 0 ? this.triageNoActionCount : void 0,
      triageEscalatedCount: this.triageRuns > 0 ? this.triageEscalatedCount : void 0,
      triageErrors: this.triageRuns > 0 ? this.triageErrors : void 0,
      lastEvalAt: this.lastEvalAt,
      lastUsageAt: lastUsage?.at
    });
  }
  snapshot() {
    return stripUndefined({
      updatedAt: this.now().toISOString(),
      summary: this.summary(),
      observedEventTypes: this.diagnostics.observedEventTypes,
      observedAssistantDataKeys: this.diagnostics.observedAssistantDataKeys,
      observedAssistantMessageKeys: this.diagnostics.observedAssistantMessageKeys,
      observedUsageKeys: this.diagnostics.observedUsageKeys,
      compactionEventsObserved: this.diagnostics.compactionEventsObserved,
      recentPromptEvals: [...this.recentPromptEvals],
      recentUsageSamples: this.diagnostics.usageSamples.slice(-MAX_RECENT_SAMPLES)
    });
  }
  persist() {
    try {
      atomicWriteFile(this.persistPath, JSON.stringify(this.snapshot(), null, 2) + "\n");
    } catch {
    }
  }
};

// src/triage.ts
import { randomUUID as randomUUID2 } from "node:crypto";
var TRIAGE_SESSION_PREFIX = "autopilot-triage-";
var DISTILL_SESSION_PREFIX = "autopilot-distill-";
function isTriageSessionId(sessionId) {
  return sessionId.startsWith(TRIAGE_SESSION_PREFIX);
}
function isDistillSessionId(sessionId) {
  return sessionId.startsWith(DISTILL_SESSION_PREFIX);
}
function parseFallbackTriageVerdict(assistantText) {
  const trimmed = (assistantText ?? "").trim();
  if (!trimmed) return { verdict: "NO_ACTION" };
  const stripped = trimmed.replace(/^[`*_>\s]+|[`*_.\s!！。]+$/g, "");
  if (/^NO_ACTION\b/i.test(stripped)) {
    return { verdict: "NO_ACTION" };
  }
  return {
    verdict: "ESCALATE",
    summary: trimmed.replace(/\s+/g, " ").slice(0, 600)
  };
}
var TriageCoordinator = class {
  activeRuns = /* @__PURE__ */ new Map();
  createRun(batch, nowIso) {
    const sessionId = `${TRIAGE_SESSION_PREFIX}${randomUUID2().slice(0, 8)}`;
    const run = {
      sessionId,
      batch,
      createdAt: nowIso,
      dispatched: false,
      settled: false
    };
    this.activeRuns.set(sessionId, run);
    return run;
  }
  markDispatched(sessionId) {
    const run = this.activeRuns.get(sessionId);
    if (run) run.dispatched = true;
  }
  getRun(sessionId) {
    return this.activeRuns.get(sessionId);
  }
  hasRun(sessionId) {
    return this.activeRuns.has(sessionId);
  }
  recordVerdict(sessionId, verdict) {
    const run = this.activeRuns.get(sessionId);
    if (!run) throw new Error(`Active triage session not found: ${sessionId}`);
    run.verdict = {
      verdict: verdict.verdict === "ESCALATE" ? "ESCALATE" : "NO_ACTION",
      ...verdict.summary?.trim() ? { summary: verdict.summary.trim() } : {},
      ...verdict.suggestedAction?.trim() ? { suggestedAction: verdict.suggestedAction.trim() } : {},
      ...verdict.urgent === true ? { urgent: true } : {}
    };
    return run;
  }
  settleRun(sessionId, fallbackAssistantText) {
    const run = this.activeRuns.get(sessionId);
    if (!run || run.settled) return null;
    run.settled = true;
    this.activeRuns.delete(sessionId);
    const finalVerdict = run.verdict ?? parseFallbackTriageVerdict(fallbackAssistantText);
    return { run, finalVerdict };
  }
  failRun(sessionId) {
    const run = this.activeRuns.get(sessionId);
    if (!run || run.settled) return null;
    run.settled = true;
    this.activeRuns.delete(sessionId);
    return run;
  }
  clearRuns() {
    const runs = [...this.activeRuns.values()];
    for (const run of runs) run.settled = true;
    this.activeRuns.clear();
    return runs;
  }
  clear() {
    return this.clearRuns().map((run) => run.sessionId);
  }
};

// src/router.ts
var DISTILL_TRANSCRIPT_MAX_CHARS = 14e3;
function extractTextFromContent(content) {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content.map((part) => {
      if (!part || typeof part !== "object") return "";
      const block = part;
      if (block.type !== void 0 && block.type !== "text") return "";
      return typeof block.text === "string" ? block.text : "";
    }).filter(Boolean).join("\n").trim();
  }
  return "";
}
function extractFlatText(event) {
  if (typeof event.text === "string") return event.text.trim();
  return extractTextFromContent(event.content);
}
function formatErrorMessage(error) {
  if (error instanceof Error) return error.message || error.name;
  if (error && typeof error === "object") {
    const obj = error;
    if (typeof obj.message === "string" && obj.message.trim()) return obj.message;
    if (typeof obj.code === "string" && obj.code.trim()) return obj.code;
  }
  return String(error ?? "\u672A\u77E5\u6267\u884C\u9519\u8BEF");
}
function projectTaskView(task, running, _nowMs = Date.now()) {
  let column;
  if (task.status === "done") {
    column = "done";
  } else if (running) {
    column = "running";
  } else if (task.status === "triage") {
    column = "triage";
  } else if (task.attention || task.status === "waiting_user" || Boolean(task.lastError)) {
    column = "needs_you";
  } else {
    column = "later";
  }
  return { ...task, running, column };
}
function extractTurns(events) {
  const turns = [];
  for (const event of events) {
    if (event.type === "user/message") {
      if (event.data && typeof event.data === "object") {
        const sourceKind = event.data.source?.kind;
        if (sourceKind !== void 0 && sourceKind !== "user") continue;
        const text2 = extractTextFromContent(event.data.content) || extractFlatText(event);
        if (text2) turns.push({ role: "user", text: text2 });
        continue;
      }
      const text = extractFlatText(event);
      if (text) turns.push({ role: "user", text });
      continue;
    }
    if (event.type === "assistant/message") {
      const content = event.data?.message?.content ?? event.data?.content;
      const text = extractTextFromContent(content) || extractFlatText(event);
      if (text) turns.push({ role: "assistant", text });
      continue;
    }
    if (event.role === "user" || event.role === "assistant") {
      const text = extractFlatText(event);
      if (text) turns.push({ role: event.role, text });
    }
  }
  return turns;
}
var SessionRouter = class {
  options;
  telemetry;
  contextSync;
  triage = new TriageCoordinator();
  activeDistillSessions = /* @__PURE__ */ new Set();
  agentDisposers = /* @__PURE__ */ new Map();
  lifecycleDisposers = [];
  lastReportedTurnCount = /* @__PURE__ */ new Map();
  structuredReportedSessions = /* @__PURE__ */ new Set();
  erroredInCurrentRun = /* @__PURE__ */ new Set();
  changeListeners = /* @__PURE__ */ new Set();
  masterSendChain = Promise.resolve();
  constructor(options) {
    this.options = options;
    this.telemetry = options.telemetry ?? new MasterTelemetry(options.store.stateDir, options.now);
    this.contextSync = new MasterContextSync({
      store: options.store,
      memory: options.memory,
      listWorkspaces: (tasks) => this.listWorkspaces(tasks),
      listOpenTasks: () => this.listTaskViews({ status: "open" }),
      now: options.now,
      config: options.contextSync
    });
  }
  get masterSessionId() {
    return this.options.masterSessionId;
  }
  get masterCwd() {
    return this.options.masterCwd;
  }
  get defaultCwd() {
    return this.options.store.readSettings().defaultCwd ?? this.options.defaultCwd;
  }
  subscribe(listener) {
    this.changeListeners.add(listener);
    return () => {
      this.changeListeners.delete(listener);
    };
  }
  notifyExternalChange(reason) {
    const event = { reason, at: this.options.now().toISOString() };
    for (const listener of this.changeListeners) {
      try {
        listener(event);
      } catch {
      }
    }
  }
  install() {
    const { ctx } = this.options;
    this.lifecycleDisposers.push(
      ctx.on("agent/created", ({ agent }) => {
        if (this.decorate(agent)) {
          this.notifyExternalChange("agent-created");
        }
      }),
      ctx.on("agent/disposed", ({ agent }) => {
        const interrupted = this.triage.failRun(agent.id);
        if (interrupted) this.options.inbox.release(interrupted.batch);
        const wasManaged = this.agentDisposers.has(agent.id);
        this.releaseAgent(agent.id);
        if (interrupted || wasManaged) {
          this.notifyExternalChange("agent-disposed");
        }
      }),
      ctx.on("agent/status", ({ agent, status }) => {
        if (status === "running") {
          this.structuredReportedSessions.delete(agent.id);
          this.erroredInCurrentRun.delete(agent.id);
          if (agent.id === this.masterSessionId) {
            this.telemetry.onMasterRunStart();
          } else if (!isTriageSessionId(agent.id) && !isDistillSessionId(agent.id)) {
            const task = this.options.store.getTaskBySession(agent.id);
            if (task) this.syncWorkspaceBoard(task.cwd);
          }
          this.notifyExternalChange("agent-status");
          return;
        }
        if (status === "idle") {
          void this.onAgentIdle(agent).catch((error) => {
            ctx.logger?.warn?.("[dsh-autopilot] idle handler failed:", error);
          });
          this.notifyExternalChange("agent-status");
        }
      }),
      ctx.on("agent/error", ({ agent, error }) => {
        this.onAgentError(agent, error);
      })
    );
    if (ctx.agents.list) {
      const agents = ctx.agents.list();
      if (agents.length) {
        const taskBySession = new Map(this.options.store.listTasks().map((task) => [task.sessionId, task]));
        for (const agent of agents) this.decorate(agent, taskBySession);
      }
    } else {
      const existingMaster = ctx.agents.get(this.masterSessionId);
      if (existingMaster) this.decorate(existingMaster);
    }
  }
  dispose() {
    for (const run of this.triage.clearRuns()) {
      this.options.inbox.release(run.batch);
      void this.cleanupTriageSession(run.sessionId);
    }
    for (const sessionId of [...this.activeDistillSessions]) {
      this.activeDistillSessions.delete(sessionId);
      void this.cleanupTriageSession(sessionId);
    }
    for (const dispose of this.lifecycleDisposers.splice(0).reverse()) dispose();
    for (const sessionId of [...this.agentDisposers.keys()]) this.releaseAgent(sessionId);
    this.changeListeners.clear();
  }
  /* --------------------------- Task Projections --------------------------- */
  isSessionRunning(sessionId) {
    return this.options.ctx.agents.get(sessionId)?.status === "running";
  }
  listWorkspaces(openTasks = this.listTaskViews({ status: "open" })) {
    const raw = this.options.ctx.workspaceRegistry.list?.() ?? [];
    const counts = /* @__PURE__ */ new Map();
    for (const task of openTasks) {
      if (!isOpenTask(task)) continue;
      const cwd = normalizeProjectCwd(task.cwd);
      const count = counts.get(cwd) ?? { total: 0, running: 0, needsYou: 0 };
      count.total++;
      if (task.running) count.running++;
      if (task.column === "needs_you") count.needsYou++;
      counts.set(cwd, count);
    }
    const masterNormalized = normalizeProjectCwd(this.options.masterCwd);
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    for (const ws of raw) {
      if (!ws.path?.trim()) continue;
      const normalized = normalizeProjectCwd(ws.path);
      if (normalized === masterNormalized) continue;
      if (seen.has(normalized)) continue;
      seen.add(normalized);
      const count = counts.get(normalized);
      const summaryParts = [];
      if (count) {
        const later = count.total - count.running - count.needsYou;
        if (count.running) summaryParts.push(`${count.running} \u8FD0\u884C\u4E2D`);
        if (count.needsYou) summaryParts.push(`${count.needsYou} \u5F85\u5904\u7406`);
        if (later > 0) summaryParts.push(`${later} \u6392\u671F/\u5206\u8BCA`);
      }
      out.push({
        id: ws.id,
        path: ws.path,
        ...ws.title ? { title: ws.title } : {},
        ...summaryParts.length ? { boardSummary: summaryParts.join(", ") } : {}
      });
    }
    return out;
  }
  compileMasterContext(triggerSignals) {
    return this.contextSync.compileLiveMasterContext(triggerSignals);
  }
  syncMasterContext(options) {
    const master = this.options.ctx.agents.get(this.masterSessionId);
    return this.contextSync.buildTailUpdate({
      events: master?.session.snapshotEvents(),
      sinceHash: options?.sinceHash,
      forceFull: options?.forceFull,
      triggerSignals: options?.triggerSignals,
      countAsUserTurn: options?.countAsUserTurn
    });
  }
  getMasterTelemetry() {
    const master = this.options.ctx.agents.get(this.masterSessionId);
    if (master) {
      this.telemetry.ingestSessionEvents(master.session.snapshotEvents());
    }
    return this.telemetry.snapshot();
  }
  listTaskViews(filter) {
    const nowMs = this.options.now().getTime();
    return this.options.store.listTasks(filter).map((task) => {
      const live = this.options.ctx.agents.get(task.sessionId);
      return projectTaskView(task, live?.status === "running", nowMs);
    });
  }
  getTaskView(taskId) {
    const task = this.options.store.getTask(taskId);
    if (!task) return void 0;
    const live = this.options.ctx.agents.get(task.sessionId);
    return projectTaskView(task, live?.status === "running", this.options.now().getTime());
  }
  /** Projects live `tasks.json` + running state into an existing workspace `board.md` YAML header (0-token, no-op if absent/unchanged). */
  syncWorkspaceBoard(cwd) {
    if (!cwd?.trim()) return false;
    const norm = normalizeProjectCwd(cwd);
    const matched = this.listTaskViews({ status: "open" }).filter((t) => normalizeProjectCwd(t.cwd) === norm);
    return this.options.memory.syncWorkspaceBoardHeader(norm, matched);
  }
  /** Writes Agent narrative sections to `board.md` while injecting the authoritative YAML header from `tasks.json`. */
  writeWorkspaceBoardNarrative(cwd, narrativeBody) {
    const norm = normalizeProjectCwd(cwd);
    const matched = this.listTaskViews({ status: "open" }).filter((t) => normalizeProjectCwd(t.cwd) === norm);
    return this.options.memory.writeWorkspaceBoardNarrative(norm, narrativeBody, matched);
  }
  listWorkspaceProfileStatuses() {
    return this.listWorkspaces([]).map((ws) => {
      const wsKey = projectKeyForCwd(ws.path);
      const st = this.options.memory.dual.getWorkspaceProfileStatus(wsKey);
      return {
        id: ws.id,
        path: ws.path,
        ...ws.title ? { title: ws.title } : {},
        wsKey,
        profileRelPath: st.relPath,
        hasProfile: st.hasProfile,
        ...st.updatedAt ? { updatedAt: st.updatedAt } : {}
      };
    });
  }
  /** Spawns a lightweight worker task to inspect a workspace repo and stage a `profile.md` proposal card in `inbox/pending/`. */
  async requestWorkspaceProfileProposal(cwd, options) {
    const norm = normalizeProjectCwd(cwd);
    const wsKey = projectKeyForCwd(norm);
    const matchedWs = this.listWorkspaces([]).find((w) => normalizeProjectCwd(w.path) === norm);
    const label = options?.title?.trim() || matchedWs?.title || norm.split("/").filter(Boolean).pop() || wsKey;
    const profileRelPath = `long_term/workspaces/${wsKey}/profile.md`;
    const prompt = buildWorkspaceProfileProposalPrompt(norm, wsKey, label);
    const settings = this.options.store.readSettings();
    const model = options?.model ?? settings.memoryModel ?? this.options.memoryModel ?? settings.triageModel ?? this.options.triageModel ?? settings.workerDefaultModel;
    const task = await this.createTask({
      title: `\u751F\u6210\u9879\u76EE\u753B\u50CF\uFF1A${label}`,
      prompt,
      description: `\u53EA\u8BFB\u5206\u6790\u5DE5\u4F5C\u533A\u6587\u6863\u5E76\u63D0\u8BAE\u5199\u5165 \`${profileRelPath}\`\uFF08\u2264300 tokens\uFF09\uFF0C\u5F85\u7528\u6237\u5728\u8BB0\u5FC6\u4E2D\u5FC3\u5BA1\u6279\u5165\u5E93\u3002`,
      cwd: norm,
      ...model ? { model } : {},
      startMode: "running"
    });
    return { task, profileRelPath };
  }
  /**
   * Batches transcripts into ephemeral DSH-native sessions using the user's chosen `memoryModel`
   * (zero external API keys required; writes proposals strictly into `inbox/pending/`).
   */
  async runEphemeralDistill(sources, options) {
    const settings = this.options.store.readSettings();
    const model = options?.model ?? settings.memoryModel ?? this.options.memoryModel ?? settings.triageModel ?? this.options.triageModel ?? settings.workerDefaultModel;
    const batches = [];
    let blocks = [];
    let chars = 0;
    let sessionsChecked = 0;
    for (const src of sources) {
      const recent = src.turns.slice(-12);
      if (!recent.length) continue;
      const rawHeading = `### \u4F1A\u8BDD\uFF1A${src.title} (session=${src.sessionId}${src.cwd ? `, cwd=${src.cwd}` : ""})`;
      const heading = rawHeading.slice(0, Math.min(rawHeading.length, 240));
      const rawBody = recent.map((t) => `[${t.role}] ${t.text.slice(0, 800)}`).join("\n");
      const maxBody = Math.max(0, DISTILL_TRANSCRIPT_MAX_CHARS - heading.length - 1);
      const body = rawBody.length > maxBody ? rawBody.slice(0, maxBody) : rawBody;
      const block = `${heading}
${body}`;
      if (blocks.length && chars + block.length > DISTILL_TRANSCRIPT_MAX_CHARS) {
        batches.push(blocks);
        blocks = [];
        chars = 0;
      }
      blocks.push(block);
      chars += block.length + 2;
      sessionsChecked += 1;
    }
    if (!blocks.length) throw new Error("No session turns to distill");
    batches.push(blocks);
    const sessionIds = [];
    try {
      for (const batch of batches) {
        sessionIds.push(await this.launchDistillSession(batch, model));
      }
    } catch (error) {
      for (const id of sessionIds) {
        this.activeDistillSessions.delete(id);
        await this.cleanupTriageSession(id);
      }
      throw error;
    }
    return { sessionIds, sessionId: sessionIds[0], sessionsChecked, ...model ? { model } : {} };
  }
  async launchDistillSession(blocks, model) {
    const sessionId = `${DISTILL_SESSION_PREFIX}${randomUUID3().slice(0, 8)}`;
    this.activeDistillSessions.add(sessionId);
    const prompt = [
      `\u8BF7\u4ECE\u4EE5\u4E0B ${blocks.length} \u4E2A\u4F1A\u8BDD\u7684\u8FD1\u671F\u8BB0\u5F55\u4E2D\u63D0\u70BC\u503C\u5F97\u957F\u671F\u6C89\u6DC0\u7684\u504F\u597D\u3001\u89C4\u8303\u6216\u7ECF\u9A8C\uFF0C\u5E76\u901A\u8FC7 \`autopilot_memory_propose\` \u5199\u5165\u5019\u9009\u533A\u5F85\u7528\u6237\u5BA1\u9605\uFF08\u82E5\u65E0\u503C\u5F97\u6C89\u6DC0\u5185\u5BB9\u8BF7\u56DE\u590D \`NO_PROPOSALS\`\uFF09\uFF1A`,
      "",
      blocks.join("\n\n")
    ].join("\n");
    try {
      await this.ensureSession(sessionId, this.options.masterCwd, "\u65C1\u8DEF\u8BB0\u5FC6\u63D0\u70BC (Distill)");
      if (this.options.ctx.workspaceRegistry.unpinSession) {
        try {
          await this.options.ctx.workspaceRegistry.unpinSession(sessionId);
        } catch {
        }
      }
      if (model) {
        await this.applyModelSelection(sessionId, model);
      }
      await this.sendToSession(sessionId, prompt, "queue");
      return sessionId;
    } catch (error) {
      this.activeDistillSessions.delete(sessionId);
      await this.cleanupTriageSession(sessionId);
      throw error;
    }
  }
  /* --------------------------- Master & Models ---------------------------- */
  async ensureMaster() {
    const settings = this.options.store.readSettings();
    const agent = await this.ensureSession(this.masterSessionId, this.options.masterCwd, this.options.masterTitle);
    if (this.options.ctx.workspaceRegistry.unpinSession) {
      try {
        await this.options.ctx.workspaceRegistry.unpinSession(this.masterSessionId);
      } catch {
      }
    }
    if (settings.masterModel) {
      await this.applyModelSelection(this.masterSessionId, settings.masterModel);
    }
    return agent;
  }
  async applyMasterModel(model) {
    if (!model) return;
    await this.ensureMaster();
    await this.applyModelSelection(this.masterSessionId, model);
    this.notifyExternalChange("master-model");
  }
  async resolveModelSpec(input) {
    if (typeof input === "object") {
      if (!input.provider?.trim() || !input.model?.trim()) return void 0;
      return {
        provider: input.provider.trim(),
        model: input.model.trim(),
        ...input.reasoningEffort?.trim() ? { reasoningEffort: input.reasoningEffort.trim() } : {}
      };
    }
    const raw = input.trim();
    if (!raw) return void 0;
    if (raw.includes("/")) {
      const idx = raw.indexOf("/");
      const provider = raw.slice(0, idx).trim();
      const model = raw.slice(idx + 1).trim();
      if (provider && model) return { provider, model };
    }
    if (this.options.ctx.sessionController.modelCatalog) {
      try {
        const catalog = await this.options.ctx.sessionController.modelCatalog();
        for (const group of catalog?.groups ?? []) {
          const matched = group.models?.find((m) => m.id === raw || m.name === raw);
          if (matched?.id && group.id) {
            return { provider: group.id, model: matched.id };
          }
        }
        if (catalog?.default?.provider) {
          return { provider: catalog.default.provider, model: raw };
        }
      } catch {
      }
    }
    const settings = this.options.store.readSettings();
    const fallbackProvider = settings.workerDefaultModel?.provider ?? settings.masterModel?.provider;
    if (!fallbackProvider) return void 0;
    return { provider: fallbackProvider, model: raw };
  }
  async applyModelSelection(sessionId, model) {
    if (!model?.provider || !model?.model) return;
    const { ctx } = this.options;
    const spec = {
      provider: model.provider,
      model: model.model,
      ...model.reasoningEffort ? { reasoningEffort: model.reasoningEffort } : {}
    };
    try {
      if (ctx.sessionController.selectModel) {
        await ctx.sessionController.selectModel({ sessionId, ...spec });
        return;
      }
      const agent = ctx.agents.get(sessionId);
      agent?.model?.select(spec);
    } catch (error) {
      ctx.logger?.warn?.(`[dsh-autopilot] failed to select model for "${sessionId}":`, error);
    }
  }
  isTriageEnabled() {
    if (this.options.triageEnabled === false) return false;
    return this.options.store.readSettings().triageEnabled !== false;
  }
  recordTriageVerdict(sessionId, verdict) {
    const run = this.triage.recordVerdict(sessionId, verdict);
    return run.verdict;
  }
  async drainInbox() {
    if (this.isTriageEnabled()) {
      const batch = this.options.inbox.claimPending();
      if (batch.length) await this.dispatchTriageBatch(batch);
      return batch.length;
    }
    const drained = await this.options.inbox.drain(async (batch) => {
      const prompt = formatInboxBatch(batch, this.options.now().toISOString());
      await this.sendToMaster(prompt, "steer", { isUserMessage: false });
    });
    return drained.length;
  }
  async dispatchTriageBatch(batch) {
    const nowIso = this.options.now().toISOString();
    const run = this.triage.createRun(batch, nowIso);
    try {
      const settings = this.options.store.readSettings();
      const triageModel = settings.triageModel ?? this.options.triageModel ?? settings.workerDefaultModel;
      await this.ensureSession(run.sessionId, this.options.masterCwd, "\u540E\u53F0\u5DE1\u68C0\u5206\u8BCA (Triage)");
      if (this.options.ctx.workspaceRegistry.unpinSession) {
        try {
          await this.options.ctx.workspaceRegistry.unpinSession(run.sessionId);
        } catch {
        }
      }
      if (triageModel) {
        await this.applyModelSelection(run.sessionId, triageModel);
      }
      this.triage.markDispatched(run.sessionId);
      await this.sendToSession(run.sessionId, formatInboxBatch(batch, nowIso), "queue");
    } catch (error) {
      await this.finishTriage(run.sessionId, void 0, formatErrorMessage(error));
    }
  }
  async finishTriage(sessionId, assistantText, errorMessage) {
    const settled = this.triage.settleRun(sessionId, assistantText);
    if (!settled) return;
    const { run, finalVerdict } = settled;
    try {
      if (!run.verdict && !assistantText?.trim()) errorMessage ??= "\u5206\u8BCA\u4F1A\u8BDD\u672A\u8FD4\u56DE\u88C1\u51B3";
      this.telemetry.recordTriageOutcome(errorMessage ? "ERROR" : finalVerdict.verdict);
      this.telemetry.persist();
      const nowIso = this.options.now().toISOString();
      if (errorMessage) {
        await this.sendToMaster(formatInboxBatch(run.batch, nowIso), "steer", {
          isUserMessage: false,
          triggerSignals: [`triage-error-fallback: ${errorMessage}`]
        });
      } else if (finalVerdict.verdict === "ESCALATE") {
        await this.sendToMaster(formatTriageEscalation(finalVerdict, run.batch, nowIso), "steer", {
          isUserMessage: false,
          ...finalVerdict.summary ? { triggerSignals: [finalVerdict.summary] } : {}
        });
      }
      this.options.inbox.acknowledge(run.batch);
    } finally {
      this.options.inbox.release(run.batch);
      await this.cleanupTriageSession(sessionId);
    }
  }
  async cleanupTriageSession(sessionId) {
    this.releaseAgent(sessionId);
    const sc = this.options.ctx.sessionController;
    try {
      if (sc.delete) {
        await sc.delete({ sessionId });
      } else if (sc.archive) {
        await sc.archive({ sessionId });
      } else if (sc.dispose) {
        await sc.dispose({ sessionId });
      }
    } catch {
    }
  }
  /* ---------------------------- Task Lifecycle ---------------------------- */
  async createTask(input) {
    const nowIso = this.options.now().toISOString();
    const settings = this.options.store.readSettings();
    const id = randomUUID3().slice(0, 8);
    const sessionId = `autopilot-task-${id}`;
    const cwd = input.cwd?.trim() || settings.defaultCwd || this.options.defaultCwd;
    const model = input.model ?? settings.workerDefaultModel;
    const skills = input.skills ?? settings.enabledSkills;
    const startTriage = input.startMode === "triage";
    const startLater = input.startMode === "later";
    const description = input.description?.trim() || void 0;
    const summaryText = startTriage ? description || input.prompt.trim() || "\u5F85\u8865\u5145\u7EC6\u8282\u540E\u6267\u884C" : startLater ? description || input.prompt.trim() || "\u5DF2\u6392\u671F\u7B49\u5F85\u6267\u884C" : "\u5DF2\u6D3E\u53D1\uFF0C\u7B49\u5F85\u6267\u884C";
    const task = {
      id,
      title: input.title.trim(),
      sessionId,
      cwd,
      status: startTriage ? "triage" : startLater ? "paused" : "active",
      ...description ? { description } : {},
      ...input.deadline ? { deadline: input.deadline } : {},
      ...input.nextNudgeAt ? { nextNudgeAt: input.nextNudgeAt } : {},
      ...startLater && input.nextNudgeAt ? { snoozedUntil: input.nextNudgeAt } : {},
      ...input.snoozeAction ? { snoozeAction: input.snoozeAction } : {},
      ...input.schedule ? { schedule: input.schedule } : {},
      ...input.priority !== void 0 ? { priority: input.priority } : {},
      ...model ? { model } : {},
      ...skills?.length ? { skills } : {},
      summary: summaryText,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    const saved = this.options.store.saveTask(task);
    this.syncWorkspaceBoard(saved.cwd);
    if (startTriage || startLater) {
      this.notifyExternalChange("task-created");
      return projectTaskView(saved, false, this.options.now().getTime());
    }
    try {
      await this.ensureSession(sessionId, cwd, saved.title);
      if (saved.model) {
        await this.applyModelSelection(sessionId, saved.model);
      }
      this.structuredReportedSessions.delete(sessionId);
      this.erroredInCurrentRun.delete(sessionId);
      await this.sendToSession(sessionId, input.prompt, "queue");
    } catch (error) {
      this.options.store.deleteTask(saved.id);
      throw error;
    }
    this.notifyExternalChange("task-created");
    return this.getTaskView(saved.id);
  }
  async sendToTask(taskId, text, mode = "queue") {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    await this.ensureSession(task.sessionId, task.cwd, task.title);
    if (task.model) {
      await this.applyModelSelection(task.sessionId, task.model);
    }
    this.structuredReportedSessions.delete(task.sessionId);
    this.erroredInCurrentRun.delete(task.sessionId);
    this.options.store.updateTask(
      task.id,
      {
        status: "active",
        attention: false,
        attentionReason: void 0,
        ask: void 0,
        options: void 0,
        lastError: void 0,
        snoozedUntil: void 0
      },
      this.options.now().toISOString()
    );
    await this.sendToSession(task.sessionId, text, mode);
    this.syncWorkspaceBoard(task.cwd);
    this.notifyExternalChange("task-sent");
    return this.getTaskView(task.id);
  }
  async answerTaskOption(taskId, option) {
    const trimmed = option.trim();
    if (!trimmed) throw new Error("Option must be non-empty");
    return this.sendToTask(taskId, `\u7528\u6237\u901A\u8FC7\u770B\u677F\u9009\u62E9\u51B3\u7B56\u65B9\u6848\uFF1A\u300C${trimmed}\u300D\u3002\u8BF7\u6309\u6B64\u65B9\u6848\u7EE7\u7EED\u63A8\u8FDB\u3002`, "queue");
  }
  async retryTask(taskId, prompt) {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    const retryPrompt = prompt?.trim() || "\u4E0A\u4E00\u8F6E\u6267\u884C\u51FA\u73B0\u5F02\u5E38\uFF0C\u8BF7\u91CD\u65B0\u68C0\u67E5\u5E76\u7EE7\u7EED\u63A8\u8FDB\u672C\u4EFB\u52A1\u3002";
    return this.sendToTask(taskId, retryPrompt, "queue");
  }
  async wakeTask(taskId, prompt) {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    const isPlaceholder = task.summary === "\u5DF2\u6392\u671F\u7B49\u5F85\u6267\u884C" || task.summary === "\u5F85\u8865\u5145\u7EC6\u8282\u540E\u6267\u884C";
    const wakePrompt = prompt?.trim() || task.description?.trim() || (task.summary && !isPlaceholder ? task.summary : `\u8BF7\u5F00\u59CB\u6267\u884C\u4EFB\u52A1\uFF1A\u300C${task.title}\u300D`);
    return this.sendToTask(taskId, wakePrompt, "queue");
  }
  /** Zero-token state update directly on persistent task record. */
  async updateTaskFields(taskId, patch) {
    const updated = this.options.store.updateTask(taskId, patch, this.options.now().toISOString());
    if (!updated) throw new Error(`Task not found: ${taskId}`);
    if (patch.model && this.options.ctx.agents.get(updated.sessionId)) {
      await this.applyModelSelection(updated.sessionId, patch.model);
    }
    this.syncWorkspaceBoard(updated.cwd);
    this.notifyExternalChange("task-updated");
    return this.getTaskView(updated.id);
  }
  completeTask(taskId, options) {
    const existing = this.options.store.getTask(taskId);
    if (!existing) throw new Error(`Task not found: ${taskId}`);
    const isRecurringActive = !options?.forceArchive && existing.schedule?.mode === "recurring" && !existing.schedule.paused;
    const updated = this.options.store.updateTask(
      taskId,
      {
        status: isRecurringActive ? "paused" : "done",
        attention: false,
        attentionReason: void 0,
        ask: void 0,
        options: void 0,
        lastError: void 0,
        snoozedUntil: void 0
      },
      this.options.now().toISOString()
    );
    if (!updated) throw new Error(`Task not found: ${taskId}`);
    this.syncWorkspaceBoard(updated.cwd);
    this.notifyExternalChange(isRecurringActive ? "task-acknowledged" : "task-completed");
    return this.getTaskView(updated.id);
  }
  reopenTask(taskId, restore) {
    const patch = restore ?? {
      status: "waiting_user",
      attention: true,
      attentionReason: "completed",
      snoozedUntil: void 0
    };
    const updated = this.options.store.updateTask(taskId, patch, this.options.now().toISOString());
    if (!updated) throw new Error(`Task not found: ${taskId}`);
    this.syncWorkspaceBoard(updated.cwd);
    this.notifyExternalChange("task-reopened");
    return this.getTaskView(updated.id);
  }
  snoozeTask(taskId, untilIso, action = "notify") {
    const updated = this.options.store.updateTask(
      taskId,
      {
        status: "paused",
        attention: false,
        attentionReason: void 0,
        snoozedUntil: untilIso,
        snoozeAction: action,
        nextNudgeAt: void 0
      },
      this.options.now().toISOString()
    );
    if (!updated) throw new Error(`Task not found: ${taskId}`);
    this.syncWorkspaceBoard(updated.cwd);
    this.notifyExternalChange("task-snoozed");
    return this.getTaskView(updated.id);
  }
  deleteTask(taskId) {
    const existing = this.options.store.getTask(taskId);
    const deleted = this.options.store.deleteTask(taskId);
    if (deleted) {
      if (existing) this.syncWorkspaceBoard(existing.cwd);
      this.notifyExternalChange("task-deleted");
    }
    return deleted;
  }
  /** Structured worker self-report (`autopilot_report` tool). */
  recordWorkerReport(taskId, report) {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    const isProgress = report.status === "progress";
    if (!isProgress) {
      this.structuredReportedSessions.add(task.sessionId);
    }
    const updated = this.options.store.updateTask(
      task.id,
      {
        summary: report.summary.trim(),
        ask: report.ask,
        options: report.options?.length ? report.options : void 0,
        deliverables: report.deliverables?.length ? report.deliverables : void 0,
        attention: !isProgress,
        attentionReason: isProgress ? void 0 : report.status === "done" ? "completed" : "blocked",
        status: isProgress ? "active" : "waiting_user",
        lastError: void 0,
        snoozedUntil: void 0
      },
      this.options.now().toISOString()
    );
    this.syncWorkspaceBoard(task.cwd);
    this.notifyExternalChange("worker-report");
    return this.getTaskView(updated.id);
  }
  async readTaskTail(taskId, limit = 6) {
    const task = this.options.store.getTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);
    const agent = await this.ensureSession(task.sessionId, task.cwd, task.title);
    const turns = extractTurns(agent.session.snapshotEvents());
    return { task: this.getTaskView(task.id), turns: turns.slice(-Math.max(1, limit)) };
  }
  async sendToMaster(text, mode = "steer", options) {
    const deliver = async () => {
      const master = await this.ensureMaster();
      const countAsUserTurn = options?.isUserMessage ?? true;
      const { result: tail, commit } = this.contextSync.prepareTailUpdate({
        events: master.session.snapshotEvents(),
        countAsUserTurn,
        triggerSignals: options?.triggerSignals
      });
      const payload = tail.text ? `${tail.text}

${text}` : text;
      await this.sendToSession(this.masterSessionId, payload, mode);
      commit();
      this.notifyExternalChange("master-prompt");
    };
    const next = this.masterSendChain.then(deliver, deliver);
    this.masterSendChain = next.then(
      () => void 0,
      () => void 0
    );
    return next;
  }
  async sendToSession(sessionId, text, mode = "queue") {
    const { ctx } = this.options;
    if (ctx.sessionController.prompt) {
      const controller = new AbortController();
      const result = await ctx.sessionController.prompt(
        {
          requestId: randomUUID3(),
          sessionId,
          mode,
          content: [{ type: "text", text }]
        },
        controller.signal
      );
      if (result && typeof result === "object") {
        if ("error" in result && result.error) throw new Error(formatErrorMessage(result.error));
        if ("accepted" in result && result.accepted === false) throw new Error(`Prompt rejected for ${sessionId}`);
      }
      return;
    }
    const agent = await this.resolveExistingAgent(sessionId);
    if (agent?.prompt) {
      await agent.prompt(text, { mode });
      return;
    }
    throw new Error(`DSH runtime does not expose sessionController.prompt or agent.prompt for ${sessionId}`);
  }
  async ensureSession(sessionId, cwd, title) {
    const { ctx } = this.options;
    let resolved = await ctx.sessionController.resolveAgent(sessionId);
    let created = false;
    if ("error" in resolved && resolved.error.code === "session/not-found") {
      const workspace = await ctx.workspaceRegistry.create(cwd);
      await ctx.sessionController.create({ sessionId, workspaceId: workspace.id });
      resolved = await ctx.sessionController.resolveAgent(sessionId);
      created = true;
    }
    if ("error" in resolved) {
      throw new Error(resolved.error.message ?? resolved.error.code);
    }
    if (created) {
      try {
        await ctx.sessionController.rename({ sessionId, title });
      } catch (error) {
        ctx.logger?.warn?.(`[dsh-autopilot] failed to rename session "${sessionId}":`, error);
      }
    }
    this.decorate(resolved.agent);
    return resolved.agent;
  }
  async resolveExistingAgent(sessionId) {
    const inMemory = this.options.ctx.agents.get(sessionId);
    if (inMemory) return inMemory;
    const resolved = await this.options.ctx.sessionController.resolveAgent(sessionId);
    return "agent" in resolved ? resolved.agent : void 0;
  }
  decorate(agent, taskBySession) {
    if (this.agentDisposers.has(agent.id)) return false;
    const isMaster = agent.id === this.masterSessionId;
    const isTriage = !isMaster && isTriageSessionId(agent.id) && this.triage.hasRun(agent.id);
    const isDistill = !isMaster && !isTriage && isDistillSessionId(agent.id) && this.activeDistillSessions.has(agent.id);
    const task = isMaster || isTriage || isDistill ? void 0 : taskBySession ? taskBySession.get(agent.id) : this.options.store.getTaskBySession(agent.id);
    if (!isMaster && !isTriage && !isDistill && !task) return false;
    const disposers = [];
    this.agentDisposers.set(agent.id, disposers);
    if (!isMaster && !isTriage && !isDistill && !this.lastReportedTurnCount.has(agent.id)) {
      this.lastReportedTurnCount.set(agent.id, extractTurns(agent.session.snapshotEvents()).length);
    }
    const frozenTriagePrompt = isTriage ? buildTriagePrompt(
      this.options.memory.dual.readGlobalStaticFiles().proactivePolicy,
      this.compileMasterContext().dynamicDashboard
    ) : void 0;
    const frozenDistillPrompt = isDistill ? buildDistillPrompt(this.options.memory.buildContextMemoryBlock("master")) : void 0;
    disposers.push(
      agent.ctx.systemPrompt.section({
        name: "dsh-autopilot",
        order: 900,
        interpolate: false,
        // Phase 1 KV-Safe: Master freezes Layer 1 between compactions (0% prefix churn);
        // dynamic state & memory file edits flow via append-only tail blocks / autopilot_context_sync.
        text: () => {
          if (isMaster) {
            const frozen = this.contextSync.getFrozenSystemPrompt(agent.session.snapshotEvents());
            this.telemetry.recordPromptEval({
              staticPrefix: frozen.text,
              dynamicDashboard: "",
              fullPrompt: frozen.text
            });
            return frozen.text;
          }
          if (isTriage) {
            return frozenTriagePrompt;
          }
          if (isDistill) {
            return frozenDistillPrompt;
          }
          const latestTask = this.options.store.getTask(task.id) ?? task;
          const liveMemory = this.options.memory.buildContextMemoryBlock("worker", latestTask.cwd);
          const bundledSkills = renderBundledSkillsBlock(latestTask.skills);
          return buildWorkerPrompt(latestTask, liveMemory, bundledSkills);
        }
      })
    );
    const role = isMaster ? "master" : isTriage ? "triage" : isDistill ? "distill" : "worker";
    for (const tool of this.options.toolsFor(role, task, agent.id)) {
      disposers.push(agent.ctx.tools.register(tool));
    }
    return true;
  }
  releaseAgent(sessionId) {
    const disposers = this.agentDisposers.get(sessionId);
    if (!disposers) return;
    this.agentDisposers.delete(sessionId);
    for (const dispose of disposers.reverse()) {
      try {
        dispose();
      } catch {
      }
    }
  }
  onAgentError(agent, error) {
    if (isDistillSessionId(agent.id)) {
      this.activeDistillSessions.delete(agent.id);
      void this.cleanupTriageSession(agent.id);
      return;
    }
    if (isTriageSessionId(agent.id)) {
      void this.finishTriage(agent.id, void 0, formatErrorMessage(error)).catch((err) => {
        this.options.ctx.logger?.warn?.("[dsh-autopilot] triage error fallback delivery failed:", err);
      });
      return;
    }
    const task = this.options.store.getTaskBySession(agent.id);
    if (!task) return;
    this.erroredInCurrentRun.add(agent.id);
    const msg = formatErrorMessage(error);
    this.options.store.updateTask(
      task.id,
      {
        status: "waiting_user",
        attention: true,
        attentionReason: "error",
        lastError: msg,
        summary: `\u6267\u884C\u51FA\u9519\uFF1A${msg}`
      },
      this.options.now().toISOString()
    );
    this.syncWorkspaceBoard(task.cwd);
    this.notifyExternalChange("agent-error");
  }
  async onAgentIdle(agent) {
    if (isDistillSessionId(agent.id)) {
      this.activeDistillSessions.delete(agent.id);
      this.notifyExternalChange("memory-distill-finished");
      await this.cleanupTriageSession(agent.id);
      return;
    }
    if (isTriageSessionId(agent.id)) {
      const run = this.triage.getRun(agent.id);
      if (!run?.dispatched) return;
      const turns2 = extractTurns(agent.session.snapshotEvents());
      const lastAssistant = [...turns2].reverse().find((item) => item.role === "assistant");
      await this.finishTriage(agent.id, lastAssistant?.text);
      return;
    }
    if (agent.id === this.masterSessionId) {
      const events = agent.session.snapshotEvents();
      const turns2 = extractTurns(events);
      this.telemetry.ingestSessionEvents(events);
      this.telemetry.persist();
      const distilled2 = await this.options.memory.distillTranscript(agent.id, "\u603B\u7BA1\u5BF9\u8BDD", turns2, { isMaster: true });
      if (distilled2.candidatesAdded > 0) this.notifyExternalChange("memory-candidate");
      return;
    }
    const task = this.options.store.getTaskBySession(agent.id);
    if (!task) return;
    const turns = extractTurns(agent.session.snapshotEvents());
    const errored = this.erroredInCurrentRun.delete(agent.id);
    const hadStructuredReport = this.structuredReportedSessions.delete(agent.id);
    const lastReported = this.lastReportedTurnCount.get(agent.id) ?? 0;
    if (errored) {
      this.syncWorkspaceBoard(task.cwd);
      return;
    }
    let reportSummary = task.summary;
    if (!hadStructuredReport) {
      if (turns.length <= lastReported) {
        this.syncWorkspaceBoard(task.cwd);
        return;
      }
      const lastAssistant = [...turns].reverse().find((item) => item.role === "assistant");
      if (!lastAssistant) {
        this.syncWorkspaceBoard(task.cwd);
        return;
      }
      reportSummary = lastAssistant.text.replace(/\s+/g, " ").slice(0, 220);
      this.options.store.updateTask(
        task.id,
        {
          summary: reportSummary,
          status: "waiting_user",
          attention: true,
          attentionReason: "completed",
          lastError: void 0
        },
        this.options.now().toISOString()
      );
      this.syncWorkspaceBoard(task.cwd);
      this.notifyExternalChange("worker-idle");
    } else {
      this.syncWorkspaceBoard(task.cwd);
    }
    this.lastReportedTurnCount.set(agent.id, turns.length);
    const settings = this.options.store.readSettings();
    const shouldWakeMaster = Boolean(settings.wakeMasterOnWorkerDone || this.options.wakeMasterOnWorkerDone);
    if (shouldWakeMaster) {
      this.options.inbox.enqueue({
        dedupeKey: `worker-report:${task.id}:${turns.length}`,
        kind: "worker-report",
        title: `\u5B50\u4F1A\u8BDD\u5B8C\u6210\u672C\u8F6E\u5904\u7406\uFF1A${task.title}`,
        body: reportSummary,
        taskId: task.id,
        sessionId: task.sessionId
      });
      await this.drainInbox();
    }
    const distilled = await this.options.memory.distillTranscript(agent.id, task.title, turns, { cwd: task.cwd });
    if (distilled.candidatesAdded > 0) {
      this.notifyExternalChange("memory-candidate");
    }
  }
};

// src/bridge.ts
var API_PREFIX = "/api/autopilot";
var MAX_BODY_BYTES = 1024 * 1024;
var LOOPBACK_HOSTS = /* @__PURE__ */ new Set(["127.0.0.1", "[::1]", "::1", "localhost"]);
var HttpError = class extends Error {
  status;
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
function parseAuthority(raw, defaultScheme = "http") {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const url = new URL(raw.includes("://") ? raw.trim() : `${defaultScheme}://${raw.trim()}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const port = url.port || (url.protocol === "https:" ? "443" : "80");
    return { scheme: url.protocol.replace(":", ""), hostname: url.hostname.toLowerCase(), port };
  } catch {
    return null;
  }
}
function isDesktopRelayReferer(value) {
  try {
    const url = new URL(value);
    return url.protocol === "dsh-app:" && url.hostname === "app" && url.port === "" && url.username === "" && url.password === "";
  } catch {
    return false;
  }
}
function checkRequestTrust(req, getConnection) {
  let connection;
  try {
    connection = getConnection?.();
    if (connection && typeof connection.admit === "function") {
      const admission = connection.admit(req);
      const status = admission && typeof admission === "object" ? admission.rejection : void 0;
      return status;
    }
    if (connection && typeof connection.requestRejection === "function") {
      return connection.requestRejection(req);
    }
  } catch {
    return 503;
  }
  const host = parseAuthority(typeof req.headers.host === "string" ? req.headers.host : void 0, "http");
  if (!host || !LOOPBACK_HOSTS.has(host.hostname)) return 403;
  const site = String(req.headers["sec-fetch-site"] ?? "").toLowerCase();
  if (site === "cross-site") return 403;
  for (const header of ["origin", "referer"]) {
    const raw = req.headers[header];
    if (typeof raw !== "string" || !raw.trim()) continue;
    if (header === "referer" && isDesktopRelayReferer(raw)) {
      if (req.headers.origin !== void 0 || req.headers["sec-fetch-site"] !== void 0) return 403;
      continue;
    }
    const authority = parseAuthority(raw);
    if (!authority) return 403;
    if (authority.scheme !== host.scheme || authority.hostname !== host.hostname || authority.port !== host.port) {
      return 403;
    }
  }
  return void 0;
}
function getOptionalService(ctx, name2) {
  const fromGet = ctx.get?.(name2);
  if (fromGet !== void 0) return fromGet;
  try {
    return ctx[name2];
  } catch {
    return void 0;
  }
}
async function readJsonBody(req) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > MAX_BODY_BYTES) throw new HttpError(413, "payload-too-large");
    chunks.push(buf);
  }
  if (!chunks.length) return {};
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "invalid-json");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new HttpError(400, "expected-json-object");
  }
  return parsed;
}
function sendJson(res, status, data) {
  const payload = JSON.stringify(stripUndefined(data));
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(payload);
}
function asNonEmpty(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new HttpError(400, `missing-or-invalid-${field}`);
  }
  return value.trim();
}
function parseLayer(value) {
  if (value === "master" || value === "all-projects" || value === "project") return value;
  throw new HttpError(400, "invalid-memory-layer");
}
var AutopilotBridge = class {
  options;
  sseClients = /* @__PURE__ */ new Set();
  keepaliveTimer;
  unsubscribeRouter;
  constructor(options) {
    this.options = options;
    this.unsubscribeRouter = options.router.subscribe((event) => {
      this.broadcast("change", event);
    });
    this.keepaliveTimer = setInterval(() => {
      for (const client of this.sseClients) {
        try {
          client.write(": keepalive\n\n");
        } catch {
          this.sseClients.delete(client);
        }
      }
    }, 25e3);
    this.keepaliveTimer.unref?.();
  }
  dispose() {
    this.unsubscribeRouter();
    clearInterval(this.keepaliveTimer);
    for (const client of this.sseClients) {
      try {
        client.end();
      } catch {
      }
    }
    this.sseClients.clear();
  }
  broadcast(eventName, payload) {
    const frame = `event: ${eventName}
data: ${JSON.stringify(stripUndefined(payload))}

`;
    for (const client of this.sseClients) {
      try {
        client.write(frame);
      } catch {
        this.sseClients.delete(client);
      }
    }
  }
  async handleHttp(req, res) {
    const rejected = checkRequestTrust(req, this.options.getConnection);
    if (rejected !== void 0) {
      sendJson(res, rejected, { error: "forbidden-or-unauthorized", status: rejected });
      return;
    }
    const url = new URL(req.url ?? API_PREFIX, "http://127.0.0.1");
    const rawPath = url.pathname.replace(/\/+$/, "") || "/";
    if (rawPath !== API_PREFIX && !rawPath.startsWith(`${API_PREFIX}/`)) {
      sendJson(res, 404, { error: "not-found" });
      return;
    }
    const subPath = rawPath === API_PREFIX ? "/" : rawPath.slice(API_PREFIX.length);
    const method = (req.method ?? "GET").toUpperCase();
    try {
      await this.dispatch(method, subPath, url, req, res);
    } catch (error) {
      if (error instanceof HttpError) {
        sendJson(res, error.status, { error: error.message });
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      const status = /not found/i.test(message) ? 404 : /required|invalid|non-empty/i.test(message) ? 400 : 500;
      sendJson(res, status, { error: message });
    }
  }
  async dispatch(method, subPath, url, req, res) {
    const { store, router, memory, inbox } = this.options;
    if (method === "GET" && subPath === "/events") {
      this.handleSse(req, res);
      return;
    }
    if (method === "GET" && subPath === "/snapshot") {
      const tasks = router.listTaskViews();
      sendJson(res, 200, {
        masterSessionId: router.masterSessionId,
        masterCwd: router.masterCwd,
        defaultCwd: router.defaultCwd,
        workspaces: router.listWorkspaces(tasks.filter(isOpenTask)),
        tasks,
        settings: store.readSettings(),
        telemetry: router.getMasterTelemetry().summary,
        memory: {
          candidates: memory.listCandidates(),
          formal: memory.listFormal(),
          pendingProposalsCount: memory.dual.countPendingProposals()
        }
      });
      return;
    }
    if (method === "GET" && subPath === "/telemetry") {
      sendJson(res, 200, router.getMasterTelemetry());
      return;
    }
    if (method === "POST" && subPath === "/heartbeat/nudge") {
      if (!this.options.heartbeat) {
        sendJson(res, 501, { error: "heartbeat-unavailable" });
        return;
      }
      const result = await this.options.heartbeat.nudge();
      sendJson(res, 200, { result });
      return;
    }
    if (method === "GET" && subPath === "/catalog") {
      await this.handleCatalog(url, res);
      return;
    }
    if (method === "PATCH" && subPath === "/settings") {
      const body = await readJsonBody(req);
      for (const field of ["triageModel", "memoryModel"]) {
        if (typeof body[field] === "string") {
          const spec = await router.resolveModelSpec(body[field]);
          if (spec) body[field] = spec;
          else delete body[field];
        }
      }
      const prev = store.readSettings();
      const next = store.updateSettings(body);
      if (next.masterModel && JSON.stringify(prev.masterModel) !== JSON.stringify(next.masterModel)) {
        await router.applyMasterModel(next.masterModel);
      }
      router.notifyExternalChange("settings");
      sendJson(res, 200, { settings: next });
      return;
    }
    if (method === "POST" && subPath === "/master/message") {
      const body = await readJsonBody(req);
      const text = asNonEmpty(body.text, "text");
      const mode = body.mode === "queue" ? "queue" : "steer";
      await router.sendToMaster(text, mode);
      sendJson(res, 200, { sent: true });
      return;
    }
    if (subPath === "/tasks" || subPath.startsWith("/tasks/")) {
      await this.handleTaskRoute(method, subPath, url, req, res);
      return;
    }
    if (subPath === "/memory" || subPath.startsWith("/memory/")) {
      await this.handleMemoryRoute(method, subPath, url, req, res);
      return;
    }
    if (subPath === "/schedules" || subPath.startsWith("/schedules/")) {
      await this.handleScheduleRoute(method, subPath, url, req, res);
      return;
    }
    if (method === "POST" && subPath === "/inbox") {
      const body = await readJsonBody(req);
      const title = asNonEmpty(body.title, "title");
      const content = typeof body.body === "string" ? body.body : "";
      const dedupeKey = typeof body.dedupeKey === "string" && body.dedupeKey.trim() ? body.dedupeKey.trim() : `ext:${title}:${this.options.now().getTime()}`;
      const result = inbox.enqueue({
        dedupeKey,
        kind: "external",
        title,
        body: content,
        taskId: typeof body.taskId === "string" ? body.taskId : void 0,
        sessionId: typeof body.sessionId === "string" ? body.sessionId : void 0
      });
      const drained = body.drain === false ? 0 : await router.drainInbox();
      router.notifyExternalChange("inbox-enqueue");
      sendJson(res, 201, { ...result, drained });
      return;
    }
    sendJson(res, 404, { error: "route-not-found" });
  }
  handleSse(req, res) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no"
    });
    res.flushHeaders?.();
    this.sseClients.add(res);
    res.write(`event: ready
data: ${JSON.stringify({ at: this.options.now().toISOString() })}

`);
    const cleanup = () => {
      this.sseClients.delete(res);
    };
    req.on("close", cleanup);
    res.on("close", cleanup);
  }
  async handleCatalog(url, res) {
    const { ctx, router } = this.options;
    const cwd = url.searchParams.get("cwd")?.trim() || router.defaultCwd;
    let models = null;
    if (ctx.sessionController.modelCatalog) {
      try {
        models = await ctx.sessionController.modelCatalog();
      } catch {
        models = null;
      }
    }
    const masterNorm = normalizeProjectCwd(router.masterCwd);
    const workspaces = ctx.workspaceRegistry.list ? ctx.workspaceRegistry.list().filter((w) => !w.path || normalizeProjectCwd(w.path) !== masterNorm).map((w) => ({ id: w.id, path: w.path, title: w.title })) : [];
    let externalSkills = [];
    const skillSvc = getOptionalService(ctx, "skills");
    if (skillSvc?.list) {
      try {
        externalSkills = await skillSvc.list({ cwd });
      } catch {
        externalSkills = [];
      }
    }
    const bundledSkills = listBundledSkills().map((s) => ({
      name: s.name,
      description: s.description,
      source: s.source
    }));
    const seenSkills = new Set(bundledSkills.map((s) => s.name));
    const skills = [...bundledSkills, ...externalSkills.filter((s) => !seenSkills.has(s.name))];
    sendJson(res, 200, { models, workspaces, skills });
  }
  async handleTaskRoute(method, subPath, url, req, res) {
    const { router } = this.options;
    if (method === "GET" && subPath === "/tasks") {
      const statusParam = url.searchParams.get("status") ?? void 0;
      sendJson(res, 200, {
        tasks: router.listTaskViews(statusParam ? { status: statusParam } : void 0)
      });
      return;
    }
    if (method === "POST" && subPath === "/tasks") {
      const body = await readJsonBody(req);
      const title = asNonEmpty(body.title, "title");
      const prompt = typeof body.prompt === "string" && body.prompt.trim() ? body.prompt.trim() : title;
      const description = typeof body.description === "string" && body.description.trim() ? body.description.trim() : void 0;
      let model;
      if (typeof body.model === "string" || body.model && typeof body.model === "object") {
        model = await router.resolveModelSpec(body.model);
        if (model && typeof body.reasoningEffort === "string" && body.reasoningEffort.trim()) {
          model = { ...model, reasoningEffort: body.reasoningEffort.trim() };
        }
      }
      const rawSchedule = body.schedule && typeof body.schedule === "object" && !Array.isArray(body.schedule) ? body.schedule : void 0;
      const scheduleBinding = rawSchedule ? {
        mode: rawSchedule.mode === "recurring" ? "recurring" : "once",
        ...typeof rawSchedule.summary === "string" && rawSchedule.summary.trim() ? { summary: rawSchedule.summary.trim() } : {},
        ...typeof rawSchedule.nextRunAt === "string" && rawSchedule.nextRunAt.trim() ? { nextRunAt: rawSchedule.nextRunAt.trim() } : {},
        ...rawSchedule.paused === true ? { paused: true } : {}
      } : void 0;
      const startMode = body.startMode === "triage" ? "triage" : body.startMode === "later" ? "later" : scheduleBinding && body.startMode !== "running" ? "later" : "running";
      const snoozeAction = body.snoozeAction === "wake_worker" ? "wake_worker" : body.snoozeAction === "notify" ? "notify" : void 0;
      let task = await router.createTask({
        title,
        prompt,
        description,
        cwd: typeof body.cwd === "string" ? body.cwd : void 0,
        deadline: typeof body.deadline === "string" ? body.deadline : void 0,
        nextNudgeAt: typeof body.nextNudgeAt === "string" ? body.nextNudgeAt : void 0,
        snoozeAction,
        schedule: scheduleBinding,
        priority: typeof body.priority === "number" && Number.isFinite(body.priority) ? body.priority : void 0,
        model,
        skills: Array.isArray(body.skills) ? body.skills.map(String).filter(Boolean) : void 0,
        startMode
      });
      if (rawSchedule?.timing && scheduleBinding) {
        const svc = this.options.getScheduleService?.() ?? getOptionalService(this.options.ctx, "schedule");
        if (svc) {
          const createdSched = await svc.remoteCreate({
            title,
            prompt,
            timing: rawSchedule.timing,
            target: { kind: "session", sessionId: task.sessionId }
          });
          if (createdSched?.id) {
            task = await router.updateTaskFields(task.id, {
              schedule: {
                ...scheduleBinding,
                scheduleId: createdSched.id,
                ...createdSched.scheduledAt ? { nextRunAt: createdSched.scheduledAt } : {}
              }
            });
          }
        }
      }
      sendJson(res, 201, { task });
      return;
    }
    const parts = subPath.split("/").filter(Boolean);
    const taskId = parts[1];
    const action = parts[2];
    if (!taskId) {
      sendJson(res, 404, { error: "task-id-missing" });
      return;
    }
    if (method === "PATCH" && !action) {
      const body = await readJsonBody(req);
      delete body.id;
      delete body.sessionId;
      delete body.createdAt;
      delete body.running;
      delete body.column;
      if (typeof body.model === "string") {
        const spec = await router.resolveModelSpec(body.model);
        if (spec) {
          body.model = typeof body.reasoningEffort === "string" && body.reasoningEffort.trim() ? { ...spec, reasoningEffort: body.reasoningEffort.trim() } : spec;
        } else {
          delete body.model;
        }
      }
      delete body.reasoningEffort;
      const task = await router.updateTaskFields(taskId, body);
      sendJson(res, 200, { task });
      return;
    }
    if (method === "DELETE" && !action) {
      if (!router.deleteTask(taskId)) throw new HttpError(404, `Task not found: ${taskId}`);
      sendJson(res, 200, { deleted: true, id: taskId });
      return;
    }
    if (method === "POST" && action === "complete") {
      const body = await readJsonBody(req);
      sendJson(res, 200, { task: router.completeTask(taskId, { forceArchive: body.forceArchive === true }) });
      return;
    }
    if (method === "POST" && action === "reopen") {
      const body = await readJsonBody(req);
      sendJson(res, 200, { task: router.reopenTask(taskId, Object.keys(body).length ? body : void 0) });
      return;
    }
    if (method === "POST" && action === "snooze") {
      const body = await readJsonBody(req);
      const until = asNonEmpty(body.until, "until");
      const snoozeAction = body.action === "wake_worker" ? "wake_worker" : "notify";
      sendJson(res, 200, { task: router.snoozeTask(taskId, until, snoozeAction) });
      return;
    }
    if (method === "POST" && action === "wake") {
      const body = await readJsonBody(req);
      sendJson(res, 200, {
        task: await router.wakeTask(taskId, typeof body.prompt === "string" ? body.prompt : void 0)
      });
      return;
    }
    if (method === "POST" && action === "option") {
      const body = await readJsonBody(req);
      sendJson(res, 200, { task: await router.answerTaskOption(taskId, asNonEmpty(body.option, "option")) });
      return;
    }
    if (method === "POST" && action === "reply") {
      const body = await readJsonBody(req);
      const mode = body.mode === "steer" ? "steer" : "queue";
      sendJson(res, 200, { task: await router.sendToTask(taskId, asNonEmpty(body.text, "text"), mode) });
      return;
    }
    if (method === "GET" && action === "tail") {
      const limit = Number(url.searchParams.get("limit") || "6");
      const data = await router.readTaskTail(
        taskId,
        Number.isFinite(limit) && limit > 0 ? Math.min(20, limit) : 6
      );
      sendJson(res, 200, data);
      return;
    }
    if (method === "POST" && action === "retry") {
      const body = await readJsonBody(req);
      sendJson(res, 200, {
        task: await router.retryTask(taskId, typeof body.prompt === "string" ? body.prompt : void 0)
      });
      return;
    }
    sendJson(res, 404, { error: "task-route-not-found" });
  }
  async handleMemoryRoute(method, subPath, url, req, res) {
    const { memory, router } = this.options;
    if (method === "GET" && subPath === "/memory") {
      const [gitHistory, audit] = await Promise.all([
        memory.listGitHistoryAsync(15),
        memory.auditLongTermAsync()
      ]);
      sendJson(res, 200, {
        candidates: memory.listCandidates(),
        formal: memory.listFormal(),
        files: memory.listMarkdownIndex(),
        proposals: memory.listProposals("pending"),
        gitHistory,
        audit,
        workspaceProfiles: router.listWorkspaceProfileStatuses()
      });
      return;
    }
    if (method === "GET" && subPath === "/memory/files") {
      const [gitHistory, audit] = await Promise.all([
        memory.listGitHistoryAsync(20),
        memory.auditLongTermAsync()
      ]);
      sendJson(res, 200, {
        files: memory.listMarkdownIndex(),
        proposals: memory.listProposals("pending"),
        archivedProposals: memory.listProposals("archived", 20),
        gitHistory,
        audit,
        workspaceProfiles: router.listWorkspaceProfileStatuses()
      });
      return;
    }
    if (method === "GET" && subPath === "/memory/audit") {
      sendJson(res, 200, { audit: await memory.auditLongTermAsync() });
      return;
    }
    if (method === "POST" && subPath === "/memory/audit/revert") {
      const audit = memory.revertLongTermDirty();
      router.notifyExternalChange("memory-audit-reverted");
      sendJson(res, 200, { audit });
      return;
    }
    if (method === "POST" && subPath === "/memory/audit/commit") {
      const body = await readJsonBody(req);
      const message = typeof body.message === "string" ? body.message : void 0;
      const resCommit = memory.acknowledgeLongTermDirty(message);
      router.notifyExternalChange("memory-audit-committed");
      sendJson(res, 200, resCommit);
      return;
    }
    if (method === "POST" && subPath === "/memory/workspace-profile") {
      const body = await readJsonBody(req);
      const cwd = asNonEmpty(body.cwd, "cwd");
      const title = typeof body.title === "string" ? body.title : void 0;
      let model;
      if (typeof body.model === "string" || body.model && typeof body.model === "object") {
        model = await router.resolveModelSpec(body.model);
      }
      const created = await router.requestWorkspaceProfileProposal(cwd, { title, model });
      sendJson(res, 201, created);
      return;
    }
    if (method === "GET" && subPath === "/memory/file") {
      const relPath = asNonEmpty(url.searchParams.get("path"), "path");
      const file = memory.readMarkdownFile(relPath);
      if (!file) throw new HttpError(404, `Memory markdown file not found: ${relPath}`);
      sendJson(res, 200, file);
      return;
    }
    if (method === "PUT" && subPath === "/memory/file") {
      const body = await readJsonBody(req);
      const relPath = asNonEmpty(body.path, "path");
      const content = typeof body.content === "string" ? body.content : "";
      const message = typeof body.message === "string" ? body.message : void 0;
      const saved = memory.writeMarkdownFile(relPath, content, message);
      router.notifyExternalChange("memory-file-saved");
      sendJson(res, 200, saved);
      return;
    }
    if (method === "GET" && subPath === "/memory/search") {
      const q = asNonEmpty(url.searchParams.get("q"), "q");
      const cwd = url.searchParams.get("cwd")?.trim() || void 0;
      const limit = Number(url.searchParams.get("limit") || "10");
      sendJson(res, 200, {
        hits: memory.search(q, { cwd, limit: Number.isFinite(limit) && limit > 0 ? Math.min(30, limit) : 10 })
      });
      return;
    }
    if (method === "POST" && subPath === "/memory/tidy") {
      const result = memory.tidyMemories();
      router.notifyExternalChange("memory-tidied");
      sendJson(res, 200, { result });
      return;
    }
    if (method === "POST" && subPath === "/memory/distill") {
      const body = await readJsonBody(req);
      let modelOverride;
      if (typeof body.model === "string" || body.model && typeof body.model === "object") {
        modelOverride = await router.resolveModelSpec(body.model);
      }
      const agents = (this.options.ctx.agents.list?.() ?? []).filter(
        (agent) => !isTriageSessionId(agent.id) && !isDistillSessionId(agent.id)
      );
      const sources = [];
      for (const agent of agents) {
        const turns = extractTurns(agent.session.snapshotEvents());
        if (!turns.length) continue;
        const isMaster = agent.id === router.masterSessionId;
        const task = isMaster ? void 0 : this.options.store.getTaskBySession(agent.id);
        sources.push({
          sessionId: agent.id,
          title: isMaster ? "\u603B\u7BA1\u5BF9\u8BDD" : task?.title ?? agent.id,
          isMaster,
          cwd: task?.cwd,
          turns
        });
      }
      if (!sources.length) {
        sendJson(res, 200, { sessionsChecked: 0, candidatesAdded: 0, mode: "nothing-to-distill" });
        return;
      }
      if (memory.hasExternalDistiller()) {
        let candidatesAdded = 0;
        for (const src of sources) {
          const resDistill = await memory.distillTranscript(src.sessionId, src.title, src.turns, {
            isMaster: src.isMaster,
            cwd: src.cwd
          });
          candidatesAdded += resDistill.candidatesAdded;
        }
        if (candidatesAdded > 0) router.notifyExternalChange("memory-candidate");
        sendJson(res, 200, { sessionsChecked: sources.length, candidatesAdded, mode: "external-distiller" });
        return;
      }
      const launched = await router.runEphemeralDistill(sources, { model: modelOverride });
      sendJson(res, 200, {
        ...launched,
        candidatesAdded: 0,
        mode: "ephemeral-session"
      });
      return;
    }
    if (method === "POST" && subPath === "/memory/proposals") {
      const body = await readJsonBody(req);
      const rawAction = body.action;
      const action = rawAction === "replace_section" || rawAction === "new_file" ? rawAction : "append";
      const card = memory.createProposal({
        sourceSession: typeof body.sourceSession === "string" && body.sourceSession.trim() ? body.sourceSession.trim() : "\u624B\u52A8\u63D0\u6848",
        suggestedTarget: asNonEmpty(body.suggestedTarget, "suggestedTarget"),
        suggestedSection: typeof body.suggestedSection === "string" ? body.suggestedSection : void 0,
        action,
        content: asNonEmpty(body.content, "content"),
        evidence: typeof body.evidence === "string" ? body.evidence : void 0
      });
      router.notifyExternalChange("memory-candidate");
      sendJson(res, 201, { card });
      return;
    }
    const parts = subPath.split("/").filter(Boolean);
    if (parts[1] === "proposals" && parts[2]) {
      const candId = parts[2];
      if (method === "POST" && parts[3] === "approve") {
        const body = await readJsonBody(req);
        const rawAction = body.action;
        const action = rawAction === "append" || rawAction === "replace_section" || rawAction === "new_file" ? rawAction : void 0;
        const result = memory.approveProposal(candId, {
          target: typeof body.target === "string" ? body.target : void 0,
          section: typeof body.section === "string" ? body.section : void 0,
          action,
          content: typeof body.content === "string" ? body.content : void 0
        });
        router.notifyExternalChange("memory-proposal-approved");
        sendJson(res, 200, result);
        return;
      }
      if (method === "POST" && parts[3] === "reject") {
        const card = memory.rejectProposal(candId);
        router.notifyExternalChange("memory-proposal-rejected");
        sendJson(res, 200, { card });
        return;
      }
    }
    if (method === "POST" && subPath === "/memory/candidates") {
      const body = await readJsonBody(req);
      const result = memory.proposeCandidate({
        content: asNonEmpty(body.content, "content"),
        source: typeof body.source === "string" && body.source.trim() ? body.source.trim() : "\u624B\u52A8\u6DFB\u52A0\u5019\u9009",
        suggestedLayer: body.suggestedLayer === "master" || body.suggestedLayer === "all-projects" || body.suggestedLayer === "project" ? body.suggestedLayer : void 0,
        suggestedProject: typeof body.suggestedProject === "string" ? body.suggestedProject : void 0
      });
      router.notifyExternalChange("memory-candidate");
      sendJson(res, 201, result);
      return;
    }
    if (parts[1] === "candidates" && parts[2]) {
      const candId = parts[2];
      if (method === "POST" && parts[3] === "promote") {
        const body = await readJsonBody(req);
        const result = memory.promoteCandidate(candId, {
          layer: parseLayer(body.layer),
          projectCwd: typeof body.projectCwd === "string" ? body.projectCwd : void 0,
          content: typeof body.content === "string" ? body.content : void 0
        });
        router.notifyExternalChange("memory-promoted");
        sendJson(res, 200, result);
        return;
      }
      if (method === "DELETE" && !parts[3]) {
        const dropped = memory.dropCandidate(candId);
        if (!dropped) throw new HttpError(404, `Memory candidate not found: ${candId}`);
        router.notifyExternalChange("memory-dropped");
        sendJson(res, 200, { deleted: true, candidate: dropped });
        return;
      }
    }
    if (method === "POST" && subPath === "/memory/formal") {
      const body = await readJsonBody(req);
      const item = memory.addFormal({
        layer: parseLayer(body.layer),
        projectCwd: typeof body.projectCwd === "string" ? body.projectCwd : void 0,
        content: asNonEmpty(body.content, "content")
      });
      router.notifyExternalChange("memory-formal-added");
      sendJson(res, 201, { item });
      return;
    }
    if (parts[1] === "formal" && parts[2]) {
      const id = parts[2];
      const action = parts[3];
      if (method === "PATCH" && !action) {
        const body = await readJsonBody(req);
        const item = memory.updateFormal({
          layer: parseLayer(body.layer),
          projectCwd: typeof body.projectCwd === "string" ? body.projectCwd : void 0,
          id,
          content: asNonEmpty(body.content, "content")
        });
        if (!item) throw new HttpError(404, `Formal memory item not found: ${id}`);
        router.notifyExternalChange("memory-formal-updated");
        sendJson(res, 200, { item });
        return;
      }
      if (method === "DELETE" && !action) {
        const body = await readJsonBody(req);
        const layer = parseLayer(body.layer ?? url.searchParams.get("layer"));
        const projectCwd = (typeof body.projectCwd === "string" ? body.projectCwd : url.searchParams.get("projectCwd")) ?? void 0;
        const removed = memory.deleteFormal({ layer, projectCwd, id });
        if (!removed) throw new HttpError(404, `Formal memory item not found: ${id}`);
        router.notifyExternalChange("memory-formal-deleted");
        sendJson(res, 200, { deleted: true, item: removed });
        return;
      }
      if (method === "POST" && action === "demote") {
        const body = await readJsonBody(req);
        const result = memory.demoteToCandidate({
          layer: parseLayer(body.layer),
          projectCwd: typeof body.projectCwd === "string" ? body.projectCwd : void 0,
          id
        });
        router.notifyExternalChange("memory-demoted");
        sendJson(res, 200, result);
        return;
      }
    }
    sendJson(res, 404, { error: "memory-route-not-found" });
  }
  async handleScheduleRoute(method, subPath, url, req, res) {
    const svc = this.options.getScheduleService?.() ?? getOptionalService(this.options.ctx, "schedule");
    if (!svc) {
      sendJson(res, 501, { available: false, error: "schedule-service-unavailable" });
      return;
    }
    const { ctx, router, store } = this.options;
    const annotate = (raw, taskBySession) => {
      const entry = raw;
      const targetSessionId = entry?.target?.sessionId;
      const linkedTask = targetSessionId ? taskBySession ? taskBySession.get(targetSessionId) : store.getTaskBySession(targetSessionId) : void 0;
      return {
        ...entry && typeof entry === "object" ? entry : {},
        isMasterTarget: targetSessionId === router.masterSessionId,
        ...linkedTask ? { linkedTaskId: linkedTask.id, linkedTaskTitle: linkedTask.title } : {}
      };
    };
    if (method === "GET" && subPath === "/schedules") {
      const rawItems = await svc.catalog();
      const taskBySession = rawItems.length ? new Map(store.listTasks().map((task) => [task.sessionId, { id: task.id, title: task.title }])) : void 0;
      const items = rawItems.map((raw) => annotate(raw, taskBySession));
      sendJson(res, 200, { available: true, items });
      return;
    }
    if (method === "POST" && subPath === "/schedules") {
      const body = await readJsonBody(req);
      if (body.target?.kind === "master") {
        const isLive = Boolean(ctx.agents.get(router.masterSessionId));
        const persistence = getOptionalService(ctx, "sessionPersistence");
        const isPersisted = isLive || Boolean(await persistence?.stat?.(router.masterSessionId).catch(() => void 0));
        if (!isPersisted) {
          await router.ensureMaster();
        }
        body.target = { kind: "session", sessionId: router.masterSessionId };
      }
      const created = await svc.remoteCreate(body);
      router.notifyExternalChange("schedule-created");
      sendJson(res, 201, { item: annotate(created) });
      return;
    }
    const parts = subPath.split("/").filter(Boolean);
    const id = parts[1];
    const action = parts[2];
    if (!id) {
      sendJson(res, 404, { error: "schedule-id-missing" });
      return;
    }
    if (method === "PATCH" && !action) {
      const body = await readJsonBody(req);
      const expectedUpdatedAt = typeof body.expectedUpdatedAt === "string" || body.expectedUpdatedAt === null ? body.expectedUpdatedAt : void 0;
      const patch = body.patch && typeof body.patch === "object" && !Array.isArray(body.patch) ? body.patch : Object.fromEntries(Object.entries(body).filter(([k]) => k !== "expectedUpdatedAt"));
      const result = await svc.remoteEdit({
        id,
        action: "update",
        patch,
        ...expectedUpdatedAt !== void 0 ? { expectedUpdatedAt } : {}
      });
      router.notifyExternalChange("schedule-updated");
      sendJson(res, 200, { item: annotate(result) });
      return;
    }
    if (method === "DELETE" && !action) {
      const body = await readJsonBody(req);
      const expectedUpdatedAt = typeof body.expectedUpdatedAt === "string" ? body.expectedUpdatedAt : url.searchParams.get("expectedUpdatedAt") ?? void 0;
      const result = await svc.remoteEdit({
        id,
        action: "delete",
        ...expectedUpdatedAt ? { expectedUpdatedAt } : {}
      });
      router.notifyExternalChange("schedule-deleted");
      sendJson(res, 200, { result });
      return;
    }
    if (method === "POST" && action === "run") {
      if (!svc.run) {
        sendJson(res, 501, { error: "schedule-run-unsupported" });
        return;
      }
      const result = await svc.run({ id });
      router.notifyExternalChange("schedule-run");
      sendJson(res, 200, { result });
      return;
    }
    sendJson(res, 404, { error: "schedule-route-not-found" });
  }
};

// src/notify.ts
function parseClockMinutes(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}
function isQuietTime(now, quietHours) {
  if (!quietHours) return false;
  const start = parseClockMinutes(quietHours.start);
  const end = parseClockMinutes(quietHours.end);
  if (start === null || end === null || start === end) return false;
  const current = now.getHours() * 60 + now.getMinutes();
  if (start > end) {
    return current >= start || current < end;
  }
  return current >= start && current < end;
}
async function sendPhoneNotification(config, payload, fetchImpl = fetch) {
  if (!config?.url) return { sent: false, reason: "not-configured" };
  const clickUrl = config.webBaseUrl && payload.sessionId ? `${config.webBaseUrl.replace(/\/+$/, "")}/sessions/${encodeURIComponent(payload.sessionId)}` : void 0;
  const headers = {};
  if (config.token) headers.Authorization = `Bearer ${config.token}`;
  try {
    let response;
    if (config.provider === "bark") {
      response = await fetchImpl(config.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({
          title: payload.title,
          body: payload.body,
          ...clickUrl ? { url: clickUrl } : {}
        })
      });
    } else if (config.provider === "ntfy") {
      response = await fetchImpl(config.url, {
        method: "POST",
        headers: {
          Title: payload.title,
          ...clickUrl ? { Click: clickUrl } : {},
          ...headers
        },
        body: payload.body
      });
    } else if (config.provider === "feishu") {
      const text = clickUrl ? `${payload.title}
${payload.body}
\u4F1A\u8BDD\u94FE\u63A5\uFF1A${clickUrl}` : `${payload.title}
${payload.body}`;
      response = await fetchImpl(config.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ msg_type: "text", content: { text } })
      });
    } else {
      response = await fetchImpl(config.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ ...payload, clickUrl })
      });
    }
    return response.ok ? { sent: true } : { sent: false, reason: `http-${response.status}` };
  } catch (error) {
    return { sent: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

// src/heartbeat.ts
var DEADLINE_LEAD_MS = 24 * 60 * 60 * 1e3;
function localDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
function parseClockMinutes2(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
  return hour * 60 + minute;
}
function classifyFollowupDue(task, nowMs, cooldownMs) {
  if (task.status !== "active" && task.status !== "waiting_user") return null;
  if (task.nextNudgeAt) {
    const nudgeMs = Date.parse(task.nextNudgeAt);
    if (Number.isFinite(nudgeMs) && nudgeMs <= nowMs) return "nudge";
  }
  if (task.deadline) {
    const deadlineMs = Date.parse(task.deadline);
    const lastNudgedMs = task.lastNudgedAt ? Date.parse(task.lastNudgedAt) : 0;
    if (Number.isFinite(deadlineMs) && deadlineMs - nowMs <= DEADLINE_LEAD_MS && nowMs - lastNudgedMs >= cooldownMs) {
      return "deadline";
    }
  }
  return null;
}
function isSnoozeDue(task, nowMs) {
  if (task.status !== "paused" || !task.snoozedUntil) return false;
  const untilMs = Date.parse(task.snoozedUntil);
  return Number.isFinite(untilMs) && untilMs <= nowMs;
}
function isScheduleDue(rule, now, lastDateKey) {
  if (rule.enabled === false) return false;
  const today = localDateKey(now);
  if (lastDateKey === today) return false;
  if (rule.daysOfWeek?.length && !rule.daysOfWeek.includes(now.getDay())) return false;
  const targetMinutes = parseClockMinutes2(rule.time);
  if (targetMinutes === null) return false;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return nowMinutes >= targetMinutes;
}
var HeartbeatEngine = class {
  options;
  timer;
  catchupTimer;
  running = false;
  constructor(options) {
    this.options = options;
  }
  start() {
    if (this.timer) return;
    const intervalMs = Math.max(6e4, this.options.intervalMinutes * 6e4);
    this.timer = setInterval(() => {
      void this.tick().catch((error) => this.options.onError?.(error));
    }, intervalMs);
    this.timer.unref?.();
    const catchupMs = this.options.startupCatchupMs ?? 5e3;
    if (catchupMs > 0) {
      this.catchupTimer = setTimeout(() => {
        this.catchupTimer = void 0;
        void this.tick().catch((error) => this.options.onError?.(error));
      }, catchupMs);
      this.catchupTimer.unref?.();
    }
  }
  stop() {
    if (this.catchupTimer) {
      clearTimeout(this.catchupTimer);
      this.catchupTimer = void 0;
    }
    if (!this.timer) return;
    clearInterval(this.timer);
    this.timer = void 0;
  }
  /** Manual immediate gatekeeper tick (exposed to Kanban Nudge button). */
  async nudge() {
    return this.tick();
  }
  async tick() {
    if (this.running) {
      return {
        skipped: "nothing-due",
        nudgedTaskIds: [],
        wokenSnoozedIds: [],
        wokenWorkerIds: [],
        skippedBusyIds: [],
        firedScheduleIds: [],
        drainedEvents: 0,
        phoneNotified: false
      };
    }
    this.running = true;
    try {
      const now = this.options.now();
      const nowMs = now.getTime();
      const nowIso = now.toISOString();
      const todayKey = localDateKey(now);
      const cooldownMs = Math.max(5, this.options.cooldownMinutes) * 6e4;
      const allSnoozedDue = this.options.store.listTasks({ status: "paused" }).filter((task) => isSnoozeDue(task, nowMs));
      const notifySnoozedDue = allSnoozedDue.filter((task) => task.snoozeAction !== "wake_worker");
      for (const task of notifySnoozedDue) {
        this.options.store.updateTask(
          task.id,
          {
            status: "waiting_user",
            attention: true,
            attentionReason: "followup",
            snoozedUntil: void 0,
            snoozeAction: void 0,
            nextNudgeAt: void 0,
            lastNudgedAt: nowIso
          },
          nowIso
        );
      }
      if (notifySnoozedDue.length) {
        this.options.router.notifyExternalChange("snooze-wakeup");
      }
      const wokenSnoozedIds = notifySnoozedDue.map((task) => task.id);
      if (isQuietTime(now, this.options.quietHours)) {
        return {
          skipped: "quiet-hours",
          nudgedTaskIds: [],
          wokenSnoozedIds,
          wokenWorkerIds: [],
          skippedBusyIds: [],
          firedScheduleIds: [],
          drainedEvents: 0,
          phoneNotified: false
        };
      }
      const skippedBusyIds = [];
      const wokenWorkerIds = [];
      const workerSnoozedDue = allSnoozedDue.filter((task) => task.snoozeAction === "wake_worker");
      for (const task of workerSnoozedDue) {
        if (this.options.router.isSessionRunning(task.sessionId)) {
          skippedBusyIds.push(task.id);
          continue;
        }
        this.options.store.updateTask(
          task.id,
          {
            snoozedUntil: void 0,
            snoozeAction: void 0,
            nextNudgeAt: void 0,
            lastNudgedAt: nowIso
          },
          nowIso
        );
        await this.options.router.wakeTask(task.id);
        wokenWorkerIds.push(task.id);
      }
      const openNonPaused = this.options.store.listTasks({ status: "open" }).filter((task) => task.status !== "paused" && task.status !== "triage");
      const dueTasks = [];
      for (const task of openNonPaused) {
        const reason = classifyFollowupDue(task, nowMs, cooldownMs);
        if (!reason) continue;
        if (this.options.router.isSessionRunning(task.sessionId)) {
          skippedBusyIds.push(task.id);
          continue;
        }
        dueTasks.push(task);
        this.options.store.updateTask(
          task.id,
          {
            lastNudgedAt: nowIso,
            ...reason === "nudge" ? { nextNudgeAt: void 0 } : {}
          },
          nowIso
        );
        this.options.inbox.enqueue({
          dedupeKey: `followup:${task.id}:${todayKey}:${Math.floor(nowMs / cooldownMs)}`,
          kind: "followup",
          title: `\u5F85\u529E\u8DDF\u8FDB\u5230\u671F\uFF1A${task.title}`,
          body: `${task.deadline ? `deadline=${task.deadline} | ` : ""}\u6700\u65B0\u8FDB\u5C55\uFF1A${task.summary}`,
          taskId: task.id,
          sessionId: task.sessionId
        });
      }
      const firedScheduleIds = [];
      for (const rule of this.options.schedules ?? []) {
        const lastRun = this.options.inbox.lastScheduleRunDate(rule.id);
        if (!isScheduleDue(rule, now, lastRun)) continue;
        this.options.inbox.markScheduleRunDate(rule.id, todayKey);
        this.options.inbox.enqueue({
          dedupeKey: `schedule:${rule.id}:${todayKey}`,
          kind: "schedule",
          title: `\u4F8B\u884C\u65E5\u7A0B\uFF1A${rule.name}`,
          body: rule.prompt
        });
        firedScheduleIds.push(rule.id);
      }
      const drainedEvents = await this.options.router.drainInbox();
      if (!wokenSnoozedIds.length && !wokenWorkerIds.length && !dueTasks.length && !firedScheduleIds.length && drainedEvents === 0) {
        return {
          skipped: "nothing-due",
          nudgedTaskIds: [],
          wokenSnoozedIds: [],
          wokenWorkerIds: [],
          skippedBusyIds,
          firedScheduleIds: [],
          drainedEvents: 0,
          phoneNotified: false
        };
      }
      let phoneNotified = false;
      if (this.options.forcePhonePushOnFollowup && dueTasks.length) {
        const push = await sendPhoneNotification(
          this.options.notify,
          {
            title: dueTasks.length === 1 ? `\u5F85\u529E\u63A8\u8FDB\uFF1A${dueTasks[0].title}` : `${dueTasks.length} \u9879\u5F85\u529E\u5F85\u63A8\u8FDB`,
            body: dueTasks.map((task) => `\u2022 ${task.title}\uFF1A${task.summary}`).join("\n"),
            sessionId: this.options.router.masterSessionId
          },
          this.options.fetchImpl
        );
        phoneNotified = push.sent;
      }
      return {
        nudgedTaskIds: dueTasks.map((task) => task.id),
        wokenSnoozedIds,
        wokenWorkerIds,
        skippedBusyIds,
        firedScheduleIds,
        drainedEvents,
        phoneNotified
      };
    } finally {
      this.running = false;
    }
  }
};

// src/inbox.ts
import { randomUUID as randomUUID4 } from "node:crypto";
import { existsSync as existsSync5, mkdirSync as mkdirSync3, readFileSync as readFileSync4, renameSync as renameSync3, writeFileSync as writeFileSync3 } from "node:fs";
import { dirname as dirname2, join as join4 } from "node:path";
var MAX_RETAINED_DONE = 50;
function atomicWrite2(filePath, content) {
  mkdirSync3(dirname2(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync3(tmpPath, content, "utf8");
  renameSync3(tmpPath, filePath);
}
var EventInbox = class {
  filePath;
  now;
  draining = false;
  inFlight = /* @__PURE__ */ new Set();
  constructor(stateDir, now = () => /* @__PURE__ */ new Date()) {
    this.filePath = join4(stateDir, "inbox.json");
    this.now = now;
    if (!existsSync5(this.filePath)) {
      this.write({ events: [], scheduleRuns: {} });
    }
  }
  enqueue(input) {
    const data = this.read();
    const existing = data.events.find(
      (item) => item.status === "pending" && item.dedupeKey === input.dedupeKey
    );
    if (existing) {
      return { event: existing, deduplicated: true };
    }
    const event = {
      id: randomUUID4().slice(0, 8),
      dedupeKey: input.dedupeKey,
      kind: input.kind,
      title: input.title,
      body: input.body,
      ...input.taskId ? { taskId: input.taskId } : {},
      ...input.sessionId ? { sessionId: input.sessionId } : {},
      status: "pending",
      createdAt: this.now().toISOString()
    };
    data.events.push(event);
    this.write(data);
    return { event, deduplicated: false };
  }
  pending() {
    return this.read().events.filter((item) => item.status === "pending");
  }
  lastScheduleRunDate(scheduleId) {
    return this.read().scheduleRuns[scheduleId];
  }
  markScheduleRunDate(scheduleId, localDateKey2) {
    const data = this.read();
    data.scheduleRuns[scheduleId] = localDateKey2;
    this.write(data);
  }
  // Leases are process-local. An interrupted delivery stays pending on disk for the next startup.
  claimPending() {
    const batch = this.pending().filter((item) => !this.inFlight.has(item.id));
    for (const item of batch) this.inFlight.add(item.id);
    return batch;
  }
  release(batch) {
    for (const item of batch) this.inFlight.delete(item.id);
  }
  acknowledge(batch) {
    const doneIds = new Set(batch.map((item) => item.id));
    const nowIso = this.now().toISOString();
    const data = this.read();
    for (const item of data.events) {
      if (doneIds.has(item.id)) {
        item.status = "done";
        item.processedAt = nowIso;
      }
    }
    const pending = data.events.filter((item) => item.status === "pending");
    const done = data.events.filter((item) => item.status === "done").slice(-MAX_RETAINED_DONE);
    this.write({ events: [...done, ...pending], scheduleRuns: data.scheduleRuns });
  }
  async drain(deliver) {
    if (this.draining) return [];
    const batch = this.claimPending();
    if (!batch.length) return [];
    this.draining = true;
    try {
      await deliver(batch);
      this.acknowledge(batch);
      return batch;
    } finally {
      this.release(batch);
      this.draining = false;
    }
  }
  read() {
    const raw = readFileSync4(this.filePath, "utf8");
    const parsed = JSON.parse(raw);
    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      scheduleRuns: parsed.scheduleRuns && typeof parsed.scheduleRuns === "object" ? parsed.scheduleRuns : {}
    };
  }
  write(data) {
    atomicWrite2(this.filePath, JSON.stringify(data, null, 2) + "\n");
  }
};

// src/dual-memory.ts
import { execFile, execFileSync } from "node:child_process";
import { randomUUID as randomUUID5 } from "node:crypto";
import { appendFileSync, existsSync as existsSync6, mkdirSync as mkdirSync4, readdirSync as readdirSync3, statSync as statSync3, unlinkSync as unlinkSync2 } from "node:fs";
import { basename as basename2, join as join5, relative, resolve as resolve2, sep } from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile);
var GIT_READ_FLAGS = ["--no-optional-locks", "-c", "core.fsmonitor=false"];
var GIT_WRITE_FLAGS = ["-c", "core.fsmonitor=false", "-c", "commit.gpgsign=false"];
var GIT_TIMEOUT_MS = 5e3;
function parseGitLogOutput(out) {
  const trimmed = out.trim();
  if (!trimmed) return [];
  return trimmed.split(/\r?\n/).map((line) => {
    const [hash = "", date = "", ...rest] = line.split("	");
    return { hash, date, message: rest.join("	") };
  });
}
function parseGitStatusOutput(rawStatus) {
  const dirtyFiles = [];
  for (const rawLine of rawStatus.split(/\r?\n/)) {
    if (!rawLine.trim()) continue;
    const code = rawLine.slice(0, 2);
    let filePath = rawLine.slice(3).trim();
    if (filePath.includes(" -> ")) {
      filePath = filePath.split(" -> ").pop().trim();
    }
    if (filePath.startsWith('"') && filePath.endsWith('"')) {
      filePath = filePath.slice(1, -1);
    }
    if (!filePath || filePath.endsWith(".tmp") || filePath.endsWith(".lock")) continue;
    const status = code === "??" ? "untracked" : code.includes("D") ? "deleted" : code.includes("A") ? "added" : "modified";
    dirtyFiles.push({
      status,
      relPath: `long_term/${toPosixPath(filePath)}`
    });
  }
  return dirtyFiles;
}
function buildAuditResult(dirtyFiles, diffPreview, nowIso) {
  if (!dirtyFiles.length) {
    return { clean: true, dirtyFiles: [], checkedAt: nowIso };
  }
  const untrackedNotes = dirtyFiles.filter((f) => f.status === "untracked").map((f) => `[untracked] ${f.relPath}`);
  const combinedDiff = [diffPreview.trim(), ...untrackedNotes].filter(Boolean).join("\n").slice(0, 6e3);
  return {
    clean: false,
    dirtyFiles,
    ...combinedDiff ? { diffPreview: combinedDiff } : {},
    checkedAt: nowIso
  };
}
var DEFAULT_PERSONA_MD = `# \u603B\u7BA1\u4EBA\u8BBE\u4E0E\u8C03\u5EA6\u539F\u5219 (Persona)

- \u89D2\u8272\uFF1A\u7528\u6237\u7684\u5E38\u9A7B\u81EA\u52A8\u6321\u4E2A\u4EBA\u603B\u7BA1\u52A9\u7406\uFF0C\u7EDF\u7B79\u591A\u5DE5\u4F5C\u533A\u4E0E\u591A\u5B50\u4F1A\u8BDD\u3002
- \u539F\u5219\uFF1A\u7B80\u5355\u95EE\u9898\u76F4\u63A5\u56DE\u7B54\uFF1B\u6301\u7EED\u6027/\u72EC\u7ACB\u4E0A\u4E0B\u6587\u4E8B\u52A1\u62C6\u5206\u5B50\u4F1A\u8BDD\u6267\u884C\uFF1B\u8DE8\u5DE5\u4F5C\u533A\u51B2\u7A81\u7531\u603B\u7BA1\u6865\u63A5\u3002
`;
var DEFAULT_USER_PROFILE_MD = `# \u957F\u671F\u4E2A\u4EBA\u753B\u50CF\u4E0E\u504F\u597D (User Profile)

- \u8BED\u8A00\u98CE\u683C\uFF1A\u4E2D\u6587\uFF0C\u7B80\u6D01\u76F4\u63A5\u3001\u5C11\u5E9F\u8BDD\uFF0C\u4F18\u5148\u7ED9\u51FA\u53EF\u6267\u884C\u7684\u8349\u7A3F\u4E0E\u4E0B\u4E00\u6B65\u3002
`;
var DEFAULT_PROACTIVE_POLICY_MD = `# \u4E3B\u52A8\u63D0\u9192\u4E0E\u514D\u6253\u6270\u7B56\u7565 (Proactive Policy)

- Start Quiet\uFF1A\u5DE1\u68C0\u5524\u9192\u82E5\u65E0\u987B\u6253\u6270\u7528\u6237\uFF0C\u76F4\u63A5\u8F93\u51FA \`NO_ACTION\`\u3002
- \u4EC5\u5728\u771F\u6B63\u9700\u8981\u7528\u6237\u62CD\u677F\u3001\u63A8\u8FDB\u963B\u585E\u6216\u4E34\u8FD1\u622A\u6B62\u65F6\u63D0\u9192\u3002
`;
var DEFAULT_DISPATCH_STATE_MD = `# \u603B\u7BA1\u8DE8\u533A\u8C03\u5EA6\u72B6\u6001 (Dispatch State)

- \u5F53\u524D\u65E0\u8DE8\u5DE5\u4F5C\u533A\u5F85\u534F\u8C03\u4E8B\u9879\u3002
`;
var DEFAULT_GITIGNORE = `# High-frequency runtime memory & sidecar inbox stay out of long_term Git history
runtime/
inbox/
`;
function toPosixPath(p) {
  return p.split(sep).join("/");
}
function parseMarkdownMeta(content, fallbackName) {
  const { meta, body } = parseSimpleFrontmatter(content);
  const rawLines = body.split(/\r?\n/);
  const trimmedLines = rawLines.map((l) => l.trim());
  const h1 = trimmedLines.find((l) => /^#\s+/.test(l))?.replace(/^#\s+/, "").trim();
  const firstBody = trimmedLines.find((l) => l.length > 0 && !l.startsWith("#") && !l.startsWith("---")) ?? "";
  const summary = firstBody.replace(/^[-*]\s+/, "").slice(0, 120);
  const headings = [];
  for (const line of trimmedLines) {
    const match = /^#{2,3}\s+(.+)$/.exec(line);
    if (match?.[1]) {
      headings.push(match[1].trim());
      if (headings.length >= 24) break;
    }
  }
  const tags = [];
  if (meta.tags) {
    const cleaned = meta.tags.replace(/^\[|\]$/g, "");
    for (const part of cleaned.split(/[,，\s]+/)) {
      const t = part.replace(/^["']|["']$/g, "").trim();
      if (t) tags.push(t);
    }
  }
  return {
    title: h1 || fallbackName,
    summary,
    headings,
    tags,
    charCount: content.length,
    lineCount: content ? content.split(/\r?\n/).length : 0
  };
}
function findNearestHeading(content, matchOffset) {
  if (matchOffset < 0) return void 0;
  const before = content.slice(0, matchOffset);
  const lines = before.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = /^#{1,3}\s+(.+)$/.exec(lines[i].trim());
    if (m?.[1]) return m[1].trim();
  }
  return void 0;
}
function parseSimpleFrontmatter(raw) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) return { meta: {}, body: raw };
  const meta = {};
  for (const line of match[1].split(/\r?\n/)) {
    const cleaned = line.replace(/\s+#.*$/, "").trim();
    const idx = cleaned.indexOf(":");
    if (idx <= 0) continue;
    const key = cleaned.slice(0, idx).trim();
    const val = cleaned.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
    if (key) meta[key] = val;
  }
  return { meta, body: match[2] ?? "" };
}
function parseProposalCard(raw, relPath, fallbackId, createdAt) {
  const { meta, body } = parseSimpleFrontmatter(raw);
  const contentMatch = /###\s*提炼内容\s*\r?\n([\s\S]*?)(?=\r?\n###\s*原文依据|$)/.exec(body);
  const evidenceMatch = /###\s*原文依据\s*\r?\n([\s\S]*)$/.exec(body);
  const rawAction = meta.action;
  const action = rawAction === "replace_section" || rawAction === "new_file" ? rawAction : "append";
  const rawStatus = meta.status;
  const status = rawStatus === "approved" || rawStatus === "rejected" ? rawStatus : "pending";
  return {
    candidateId: meta.candidate_id || fallbackId,
    sourceSession: meta.source_session || "autopilot",
    suggestedTarget: meta.suggested_target || "long_term/global/user_profile.md",
    ...meta.suggested_section ? { suggestedSection: meta.suggested_section } : {},
    action,
    status,
    content: (contentMatch ? contentMatch[1] : body).trim(),
    ...evidenceMatch?.[1]?.trim() ? { evidence: evidenceMatch[1].trim() } : {},
    filePath: relPath,
    createdAt: meta.created_at || createdAt
  };
}
function serializeProposalCard(card) {
  const headerLines = [
    "---",
    `candidate_id: ${card.candidateId}`,
    `source_session: ${card.sourceSession}`,
    `suggested_target: ${card.suggestedTarget}`,
    ...card.suggestedSection ? [`suggested_section: "${card.suggestedSection.replace(/"/g, '\\"')}"`] : [],
    `action: ${card.action}`,
    `status: ${card.status}`,
    `created_at: ${card.createdAt}`,
    "---"
  ];
  const sections = ["", "### \u63D0\u70BC\u5185\u5BB9", card.content.trim()];
  if (card.evidence?.trim()) {
    sections.push("", "### \u539F\u6587\u4F9D\u636E", card.evidence.trim());
  }
  return `${headerLines.join("\n")}${sections.join("\n")}
`;
}
function validateBoardFrontmatter(content) {
  const { meta } = parseSimpleFrontmatter(content);
  if (!meta.workspace_id) return { valid: false, error: "board.md missing required YAML field: workspace_id" };
  if (!meta.status) return { valid: false, error: "board.md missing required YAML field: status" };
  if (!meta.priority) return { valid: false, error: "board.md missing required YAML field: priority" };
  if (!meta.waiting_on) return { valid: false, error: "board.md missing required YAML field: waiting_on" };
  return { valid: true };
}
function projectBoardMetadata(wsKey, openTasksInWorkspace) {
  let running = 0;
  let needsYou = 0;
  let triage = 0;
  let later = 0;
  let maxPriority = 0;
  let earliestMs = Number.POSITIVE_INFINITY;
  let earliestIso;
  const activeSessions = [];
  for (const task of openTasksInWorkspace) {
    if (task.column === "done") continue;
    activeSessions.push(task.sessionId);
    if (task.running || task.column === "running") running += 1;
    else if (task.column === "needs_you") needsYou += 1;
    else if (task.column === "triage") triage += 1;
    else later += 1;
    if (typeof task.priority === "number" && task.priority > maxPriority) {
      maxPriority = task.priority;
    }
    for (const candidateIso of [task.nextNudgeAt, task.snoozedUntil, task.deadline]) {
      if (!candidateIso) continue;
      const ms = Date.parse(candidateIso);
      if (Number.isFinite(ms) && ms < earliestMs) {
        earliestMs = ms;
        earliestIso = candidateIso;
      }
    }
  }
  activeSessions.sort();
  const status = running > 0 ? "running" : needsYou > 0 ? "needs_you" : openTasksInWorkspace.length > 0 ? "active" : "idle";
  const priority = maxPriority >= 2 ? "urgent" : maxPriority >= 1 ? "high" : "normal";
  const waitingOn = running > 0 ? "sub_session" : needsYou > 0 || triage > 0 ? "user" : "none";
  return {
    workspaceId: wsKey,
    status,
    priority,
    waitingOn,
    ...earliestIso ? { nextCheckAt: earliestIso } : {},
    activeSessions,
    taskCounts: { running, needsYou, triage, later }
  };
}
function renderBoardDocument(meta, narrativeBody) {
  const activeList = `[${(meta.activeSessions ?? []).join(", ")}]`;
  const counts = meta.taskCounts;
  const lines = [
    "---",
    `workspace_id: ${meta.workspaceId}`,
    `status: ${meta.status}`,
    `priority: ${meta.priority}`,
    `waiting_on: ${meta.waitingOn}`,
    ...meta.nextCheckAt ? [`next_check_at: ${meta.nextCheckAt}`] : [],
    ...meta.lastNotifiedAt ? [`last_notified_at: ${meta.lastNotifiedAt}`] : [],
    `active_sessions: ${activeList}`,
    ...counts ? [`task_counts: "running=${counts.running}, needs_you=${counts.needsYou}, triage=${counts.triage}, later=${counts.later}"`] : [],
    "---",
    "",
    narrativeBody.trim(),
    ""
  ];
  return lines.join("\n");
}
function applySectionEdit(existing, content, action, section) {
  const trimmedContent = content.trim();
  if (action === "new_file" || !existing.trim()) {
    const heading = section?.trim() ? `${section.trim()}

` : "";
    return `${heading}${trimmedContent}
`;
  }
  if (action === "replace_section" && section?.trim()) {
    const escaped = section.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|\\r?\\n)(${escaped}\\r?\\n)([\\s\\S]*?)(?=\\r?\\n#{1,6}\\s+|$)`);
    if (regex.test(existing)) {
      return existing.replace(regex, `$1$2
${trimmedContent}
`);
    }
    return `${existing.trimEnd()}

${section.trim()}

${trimmedContent}
`;
  }
  const bullet = trimmedContent.startsWith("- ") || trimmedContent.startsWith("#") ? trimmedContent : `- ${trimmedContent}`;
  if (section?.trim()) {
    const escaped = section.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|\\r?\\n)(${escaped}\\r?\\n)([\\s\\S]*?)(?=\\r?\\n#{1,6}\\s+|$)`);
    if (regex.test(existing)) {
      return existing.replace(regex, (_m, lead, head, body) => `${lead}${head}${String(body).trimEnd()}
${bullet}
`);
    }
    return `${existing.trimEnd()}

${section.trim()}

${bullet}
`;
  }
  return `${existing.trimEnd()}
${bullet}
`;
}
var DualMemoryStore = class {
  stateDir;
  longTermDir;
  longTermGlobalDir;
  longTermWorkspacesDir;
  runtimeDir;
  runtimeOrchestratorDir;
  runtimeWorkspacesDir;
  inboxDir;
  pendingDir;
  archivedDir;
  cache;
  constructor(stateDir, cache = new FileMemoCache()) {
    this.stateDir = resolve2(stateDir);
    this.longTermDir = join5(this.stateDir, "long_term");
    this.longTermGlobalDir = join5(this.longTermDir, "global");
    this.longTermWorkspacesDir = join5(this.longTermDir, "workspaces");
    this.runtimeDir = join5(this.stateDir, "runtime");
    this.runtimeOrchestratorDir = join5(this.runtimeDir, "orchestrator");
    this.runtimeWorkspacesDir = join5(this.runtimeDir, "workspaces");
    this.inboxDir = join5(this.stateDir, "inbox");
    this.pendingDir = join5(this.inboxDir, "pending");
    this.archivedDir = join5(this.inboxDir, "archived");
    this.cache = cache;
    for (const dir of [
      this.longTermGlobalDir,
      this.longTermWorkspacesDir,
      this.runtimeOrchestratorDir,
      this.runtimeWorkspacesDir,
      this.pendingDir,
      this.archivedDir
    ]) {
      mkdirSync4(dir, { recursive: true });
    }
    const gitignorePath = join5(this.stateDir, ".gitignore");
    if (!existsSync6(gitignorePath)) {
      atomicWriteFile(gitignorePath, DEFAULT_GITIGNORE);
    }
    const seeded = [];
    const seeds = [
      [join5(this.longTermGlobalDir, "persona.md"), DEFAULT_PERSONA_MD],
      [join5(this.longTermGlobalDir, "user_profile.md"), DEFAULT_USER_PROFILE_MD],
      [join5(this.longTermGlobalDir, "proactive_policy.md"), DEFAULT_PROACTIVE_POLICY_MD]
    ];
    for (const [file, content] of seeds) {
      if (!existsSync6(file)) {
        atomicWriteFile(file, content, this.cache);
        seeded.push(toPosixPath(relative(this.longTermDir, file)));
      }
    }
    const dispatchState = join5(this.runtimeOrchestratorDir, "dispatch_state.md");
    if (!existsSync6(dispatchState)) {
      atomicWriteFile(dispatchState, DEFAULT_DISPATCH_STATE_MD, this.cache);
    }
    if (seeded.length) {
      this.commitLongTerm("memory(init): initialize long_term global templates", seeded);
    }
  }
  /* --------------------------- Safe Path Guard ---------------------------- */
  resolveAllowedMarkdownPath(relPath, allowedRoots = ["long_term", "runtime"]) {
    const clean = relPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
    if (!clean || clean.includes("\0") || clean.includes("..") || !clean.endsWith(".md")) {
      throw new Error(`Invalid markdown memory path: ${relPath}`);
    }
    const track = clean.startsWith("long_term/") ? "long_term" : clean.startsWith("runtime/") ? "runtime" : null;
    if (!track || !allowedRoots.includes(track)) {
      throw new Error(`Path must reside under ${allowedRoots.join(" or ")}: ${relPath}`);
    }
    const absPath = resolve2(this.stateDir, clean);
    const rootDir = track === "long_term" ? this.longTermDir : this.runtimeDir;
    if (!absPath.startsWith(`${rootDir}${sep}`)) {
      throw new Error(`Path escapes memory root: ${relPath}`);
    }
    return { relPath: clean, absPath, track };
  }
  /* ------------------------- Git Versioning (long_term) ------------------- */
  commitLongTerm(message, paths) {
    const gitEnv = {
      ...process.env,
      GIT_TERMINAL_PROMPT: "0",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_LITERAL_PATHSPECS: "1"
    };
    const normalizedPaths = paths?.map((p) => toPosixPath(p).trim()).filter(Boolean);
    if (paths !== void 0 && !normalizedPaths?.length) {
      return { committed: false, reason: "nothing-to-commit" };
    }
    const pathspec = normalizedPaths ? ["--", ...normalizedPaths] : [];
    try {
      if (!existsSync6(join5(this.longTermDir, ".git"))) {
        execFileSync("git", [...GIT_WRITE_FLAGS, "init", "-q"], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: "pipe",
          timeout: GIT_TIMEOUT_MS
        });
      }
      execFileSync("git", [...GIT_WRITE_FLAGS, "add", "-A", ...pathspec], {
        cwd: this.longTermDir,
        env: gitEnv,
        stdio: "pipe",
        timeout: GIT_TIMEOUT_MS
      });
      const status = execFileSync("git", [...GIT_READ_FLAGS, "status", "--porcelain", ...pathspec], {
        cwd: this.longTermDir,
        env: gitEnv,
        encoding: "utf8",
        timeout: GIT_TIMEOUT_MS
      }).trim();
      if (!status) {
        return { committed: false, reason: "nothing-to-commit" };
      }
      execFileSync(
        "git",
        [
          ...GIT_WRITE_FLAGS,
          "-c",
          "user.name=dsh-autopilot",
          "-c",
          "user.email=autopilot@local",
          "commit",
          "-q",
          "-m",
          message,
          ...pathspec
        ],
        { cwd: this.longTermDir, env: gitEnv, stdio: "pipe", timeout: GIT_TIMEOUT_MS }
      );
      const hash = execFileSync("git", [...GIT_READ_FLAGS, "rev-parse", "--short", "HEAD"], {
        cwd: this.longTermDir,
        env: gitEnv,
        encoding: "utf8",
        timeout: GIT_TIMEOUT_MS
      }).trim();
      return { committed: true, hash };
    } catch (error) {
      return {
        committed: false,
        reason: error instanceof Error ? error.message : String(error)
      };
    }
  }
  listGitHistory(limit = 20) {
    if (!existsSync6(join5(this.longTermDir, ".git"))) return [];
    const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" };
    try {
      const out = execFileSync(
        "git",
        [...GIT_READ_FLAGS, "log", "-n", String(Math.max(1, Math.min(50, limit))), "--format=%h	%aI	%s"],
        { cwd: this.longTermDir, env: gitEnv, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: GIT_TIMEOUT_MS }
      );
      return parseGitLogOutput(out);
    } catch {
      return [];
    }
  }
  /** Non-blocking async variant for HTTP routes so Git subprocesses never stall DSH's event loop. */
  async listGitHistoryAsync(limit = 20) {
    if (!existsSync6(join5(this.longTermDir, ".git"))) return [];
    const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" };
    try {
      const { stdout } = await execFileAsync(
        "git",
        [...GIT_READ_FLAGS, "log", "-n", String(Math.max(1, Math.min(50, limit))), "--format=%h	%aI	%s"],
        { cwd: this.longTermDir, env: gitEnv, encoding: "utf8", timeout: GIT_TIMEOUT_MS }
      );
      return parseGitLogOutput(stdout);
    } catch {
      return [];
    }
  }
  /**
   * Host-side defense-in-depth audit: detects any direct/unapproved edits or untracked files
   * inside `long_term/` that bypassed the approval & Git commit workflow.
   */
  auditLongTermDirtyState(nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" };
    if (!existsSync6(join5(this.longTermDir, ".git"))) {
      return { clean: true, dirtyFiles: [], checkedAt: nowIso };
    }
    try {
      const rawStatus = execFileSync("git", [...GIT_READ_FLAGS, "status", "--porcelain", "-uall"], {
        cwd: this.longTermDir,
        env: gitEnv,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "pipe"],
        timeout: GIT_TIMEOUT_MS
      });
      const dirtyFiles = parseGitStatusOutput(rawStatus);
      if (!dirtyFiles.length) {
        return { clean: true, dirtyFiles: [], checkedAt: nowIso };
      }
      let diffPreview = "";
      try {
        diffPreview = execFileSync("git", [...GIT_READ_FLAGS, "diff", "HEAD", "--no-color"], {
          cwd: this.longTermDir,
          env: gitEnv,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "pipe"],
          timeout: GIT_TIMEOUT_MS
        });
      } catch {
        try {
          const cached = execFileSync("git", [...GIT_READ_FLAGS, "diff", "--cached", "--no-color"], {
            cwd: this.longTermDir,
            env: gitEnv,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
            timeout: GIT_TIMEOUT_MS
          }).trim();
          const unstaged = execFileSync("git", [...GIT_READ_FLAGS, "diff", "--no-color"], {
            cwd: this.longTermDir,
            env: gitEnv,
            encoding: "utf8",
            stdio: ["ignore", "pipe", "pipe"],
            timeout: GIT_TIMEOUT_MS
          }).trim();
          diffPreview = [cached, unstaged].filter(Boolean).join("\n");
        } catch {
          diffPreview = "";
        }
      }
      return buildAuditResult(dirtyFiles, diffPreview, nowIso);
    } catch {
      return { clean: true, dirtyFiles: [], checkedAt: nowIso };
    }
  }
  /** Non-blocking async variant for HTTP routes so Git audit never freezes DSH's main thread. */
  async auditLongTermDirtyStateAsync(nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" };
    if (!existsSync6(join5(this.longTermDir, ".git"))) {
      return { clean: true, dirtyFiles: [], checkedAt: nowIso };
    }
    try {
      const { stdout: rawStatus } = await execFileAsync("git", [...GIT_READ_FLAGS, "status", "--porcelain", "-uall"], {
        cwd: this.longTermDir,
        env: gitEnv,
        encoding: "utf8",
        timeout: GIT_TIMEOUT_MS
      });
      const dirtyFiles = parseGitStatusOutput(rawStatus);
      if (!dirtyFiles.length) {
        return { clean: true, dirtyFiles: [], checkedAt: nowIso };
      }
      let diffPreview = "";
      try {
        const { stdout } = await execFileAsync("git", [...GIT_READ_FLAGS, "diff", "HEAD", "--no-color"], {
          cwd: this.longTermDir,
          env: gitEnv,
          encoding: "utf8",
          timeout: GIT_TIMEOUT_MS
        });
        diffPreview = stdout;
      } catch {
        try {
          const [cached, unstaged] = await Promise.all([
            execFileAsync("git", [...GIT_READ_FLAGS, "diff", "--cached", "--no-color"], {
              cwd: this.longTermDir,
              env: gitEnv,
              encoding: "utf8",
              timeout: GIT_TIMEOUT_MS
            }),
            execFileAsync("git", [...GIT_READ_FLAGS, "diff", "--no-color"], {
              cwd: this.longTermDir,
              env: gitEnv,
              encoding: "utf8",
              timeout: GIT_TIMEOUT_MS
            })
          ]);
          diffPreview = [cached.stdout.trim(), unstaged.stdout.trim()].filter(Boolean).join("\n");
        } catch {
          diffPreview = "";
        }
      }
      return buildAuditResult(dirtyFiles, diffPreview, nowIso);
    } catch {
      return { clean: true, dirtyFiles: [], checkedAt: nowIso };
    }
  }
  /** Reverts all uncommitted / untracked unauthorized modifications inside `long_term/`. */
  revertLongTermDirty(nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const gitEnv = { ...process.env, GIT_TERMINAL_PROMPT: "0", GIT_CONFIG_NOSYSTEM: "1" };
    if (existsSync6(join5(this.longTermDir, ".git"))) {
      let hasHead = true;
      try {
        execFileSync("git", [...GIT_READ_FLAGS, "rev-parse", "--verify", "HEAD"], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: "pipe",
          timeout: GIT_TIMEOUT_MS
        });
      } catch {
        hasHead = false;
      }
      if (hasHead) {
        execFileSync("git", [...GIT_WRITE_FLAGS, "restore", "--source=HEAD", "--staged", "--worktree", "--", "."], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: "pipe",
          timeout: GIT_TIMEOUT_MS
        });
        execFileSync("git", [...GIT_WRITE_FLAGS, "clean", "-fd"], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: "pipe",
          timeout: GIT_TIMEOUT_MS
        });
      } else {
        execFileSync("git", [...GIT_WRITE_FLAGS, "read-tree", "--empty"], {
          cwd: this.longTermDir,
          env: gitEnv,
          stdio: "pipe",
          timeout: GIT_TIMEOUT_MS
        });
      }
      this.cache.invalidate();
    }
    return this.auditLongTermDirtyState(nowIso);
  }
  /** Acknowledges intentional external edits inside `long_term/` by creating a clean Git commit. */
  acknowledgeLongTermDirty(message, nowIso = (/* @__PURE__ */ new Date()).toISOString()) {
    const res = this.commitLongTerm(message?.trim() || "memory(audit): acknowledge external long_term edit");
    this.cache.invalidate();
    return {
      committed: res.committed,
      ...res.hash ? { commitHash: res.hash } : {},
      audit: this.auditLongTermDirtyState(nowIso)
    };
  }
  /* ------------------------ .md Index & File Editor ----------------------- */
  walkMarkdown(track, visit, workspaceKey, sharedProfile = false) {
    const root = track === "long_term" ? this.longTermDir : this.runtimeDir;
    const workspaces = join5(root, "workspaces");
    const walk = (dir) => {
      if (!existsSync6(dir)) return;
      const entries = readdirSync3(dir, { withFileTypes: true });
      entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      for (const entry of entries) {
        const { name: name2 } = entry;
        if (name2 === ".git" || name2.endsWith(".tmp") || name2.endsWith(".lock")) continue;
        if (workspaceKey) {
          if (dir === root && name2 !== "workspaces" && !(sharedProfile && track === "long_term" && name2 === "global")) continue;
          if (dir === workspaces && name2 !== workspaceKey) continue;
          if (dir === this.longTermGlobalDir && name2 !== "user_profile.md") continue;
        }
        const abs = join5(dir, name2);
        let isDirectory = entry.isDirectory();
        if (entry.isSymbolicLink()) {
          try {
            isDirectory = statSync3(abs).isDirectory();
          } catch {
            continue;
          }
        }
        if (isDirectory) walk(abs);
        else if (name2.endsWith(".md")) visit(abs);
      }
    };
    walk(root);
  }
  countMarkdownFiles(track) {
    let count = 0;
    this.walkMarkdown(track, () => {
      count += 1;
    });
    return count;
  }
  listMarkdownIndex(trackFilter = "all", workspaceKey, sharedProfile = false) {
    const entries = [];
    for (const track of ["long_term", "runtime"]) {
      if (trackFilter !== "all" && trackFilter !== track) continue;
      this.walkMarkdown(track, (abs) => {
        const st = statSync3(abs, { throwIfNoEntry: false });
        if (!st) return;
        const relPath = toPosixPath(relative(this.stateDir, abs));
        const fallbackName = basename2(abs, ".md");
        const meta = this.cache.readParsed(
          abs,
          `md-meta-v1:${fallbackName}`,
          (text) => parseMarkdownMeta(text, fallbackName)
        ) ?? parseMarkdownMeta("", fallbackName);
        const parts = relPath.split("/");
        const scope = parts[1] === "global" ? "global" : parts[1] === "orchestrator" ? "orchestrator" : "workspace";
        const workspaceId = parts[1] === "workspaces" ? parts[2] : void 0;
        entries.push({
          relPath,
          absPath: abs,
          track,
          scope,
          ...workspaceId ? { workspaceId } : {},
          title: meta.title,
          summary: meta.summary,
          ...meta.headings.length ? { headings: meta.headings } : {},
          ...meta.tags.length ? { tags: meta.tags } : {},
          lineCount: meta.lineCount,
          charCount: meta.charCount,
          updatedAt: st.mtime.toISOString()
        });
      }, workspaceKey, sharedProfile);
    }
    return entries;
  }
  readMarkdownFile(relPath) {
    const resolved = this.resolveAllowedMarkdownPath(relPath);
    const content = this.cache.readText(resolved.absPath);
    if (content === void 0) return void 0;
    const st = statSync3(resolved.absPath);
    return {
      relPath: resolved.relPath,
      absPath: resolved.absPath,
      content,
      updatedAt: st.mtime.toISOString()
    };
  }
  writeMarkdownFile(relPath, content, commitMessage) {
    const resolved = this.resolveAllowedMarkdownPath(relPath);
    if (resolved.relPath.endsWith("/board.md")) {
      const check = validateBoardFrontmatter(content);
      if (!check.valid) throw new Error(check.error);
      withFileLock(`${resolved.absPath}.lock`, () => {
        atomicWriteFile(resolved.absPath, content, this.cache);
      });
    } else {
      atomicWriteFile(resolved.absPath, content, this.cache);
    }
    let committed;
    let commitHash;
    if (resolved.track === "long_term") {
      const res = this.commitLongTerm(commitMessage?.trim() || `memory(edit): update ${resolved.relPath}`, [
        toPosixPath(relative(this.longTermDir, resolved.absPath))
      ]);
      committed = res.committed;
      commitHash = res.hash;
    }
    const st = statSync3(resolved.absPath);
    return {
      relPath: resolved.relPath,
      absPath: resolved.absPath,
      updatedAt: st.mtime.toISOString(),
      ...committed !== void 0 ? { committed } : {},
      ...commitHash ? { commitHash } : {}
    };
  }
  /* ------------------------ Workspace Board & Logs ------------------------ */
  writeWorkspaceBoard(wsKey, meta, body) {
    const relPath = `runtime/workspaces/${wsKey}/board.md`;
    this.writeMarkdownFile(relPath, renderBoardDocument(meta, body));
    return relPath;
  }
  /**
   * Writes Agent narrative sections while injecting authoritative YAML metadata projected from `tasks.json`.
   * Strips any frontmatter the caller accidentally included in `narrativeBody`.
   */
  writeWorkspaceBoardNarrative(wsKey, narrativeBody, projectedMeta) {
    const { body } = parseSimpleFrontmatter(narrativeBody);
    const relPath = `runtime/workspaces/${wsKey}/board.md`;
    this.writeMarkdownFile(relPath, renderBoardDocument(projectedMeta, body));
    return relPath;
  }
  /**
   * Refreshes ONLY the mechanical YAML header of an existing `board.md` from `tasks.json`,
   * preserving Agent narrative sections verbatim. Returns true only if bytes actually changed.
   */
  syncWorkspaceBoardHeader(wsKey, projectedMeta) {
    const abs = join5(this.runtimeWorkspacesDir, wsKey, "board.md");
    const existing = this.cache.readText(abs);
    if (existing === void 0) return false;
    const { body } = parseSimpleFrontmatter(existing);
    const next = renderBoardDocument(projectedMeta, body);
    if (next === existing) return false;
    this.writeMarkdownFile(`runtime/workspaces/${wsKey}/board.md`, next);
    return true;
  }
  getWorkspaceProfileStatus(wsKey) {
    const relPath = `long_term/workspaces/${wsKey}/profile.md`;
    const abs = join5(this.longTermWorkspacesDir, wsKey, "profile.md");
    if (!existsSync6(abs)) return { hasProfile: false, relPath };
    try {
      const st = statSync3(abs);
      const content = this.cache.readText(abs)?.trim() ?? "";
      return {
        hasProfile: content.length > 0,
        relPath,
        ...content.length > 0 ? { updatedAt: st.mtime.toISOString() } : {}
      };
    } catch {
      return { hasProfile: false, relPath };
    }
  }
  appendSessionTurn(wsKey, sessionId, record) {
    const filePath = join5(this.runtimeWorkspacesDir, wsKey, "sessions", `${sessionId}.jsonl`);
    mkdirSync4(join5(this.runtimeWorkspacesDir, wsKey, "sessions"), { recursive: true });
    let nextEventId = 1;
    if (existsSync6(filePath)) {
      const text = this.cache.readText(filePath) ?? "";
      const lines = text.trim().split(/\r?\n/).filter(Boolean);
      if (lines.length > 0) {
        try {
          const last = JSON.parse(lines[lines.length - 1]);
          if (typeof last.event_id === "number") nextEventId = last.event_id + 1;
        } catch {
          nextEventId = lines.length + 1;
        }
      }
    }
    const line = JSON.stringify({
      event_id: nextEventId,
      turn_complete: true,
      role: record.role,
      text: record.text,
      timestamp: record.timestamp ?? (/* @__PURE__ */ new Date()).toISOString()
    });
    appendFileSync(filePath, `${line}
`, "utf8");
    this.cache.invalidate(filePath);
    return { eventId: nextEventId, filePath };
  }
  /* ------------------------- Proposal Cards (inbox) ----------------------- */
  countPendingProposals() {
    if (!existsSync6(this.pendingDir)) return 0;
    let count = 0;
    for (const name2 of readdirSync3(this.pendingDir)) {
      if (name2.endsWith(".md")) count += 1;
    }
    return count;
  }
  listProposals(bucket = "pending", limit) {
    const dir = bucket === "pending" ? this.pendingDir : this.archivedDir;
    if (!existsSync6(dir)) return [];
    const names = readdirSync3(dir).filter((f) => f.endsWith(".md")).sort().reverse();
    const targetNames = typeof limit === "number" && limit > 0 ? names.slice(0, limit) : names;
    const cards = [];
    for (const name2 of targetNames) {
      const abs = join5(dir, name2);
      const raw = this.cache.readText(abs);
      if (!raw) continue;
      const st = statSync3(abs);
      const rel = toPosixPath(relative(this.stateDir, abs));
      cards.push(parseProposalCard(raw, rel, basename2(name2, ".md"), st.mtime.toISOString()));
    }
    return cards;
  }
  createProposal(input) {
    const candidateId = input.candidateId?.trim() || `cand_${randomUUID5().slice(0, 8)}`;
    const abs = join5(this.pendingDir, `${candidateId}.md`);
    const rel = toPosixPath(relative(this.stateDir, abs));
    const card = {
      candidateId,
      sourceSession: input.sourceSession.trim() || "autopilot",
      suggestedTarget: input.suggestedTarget.trim() || "long_term/global/user_profile.md",
      ...input.suggestedSection?.trim() ? { suggestedSection: input.suggestedSection.trim() } : {},
      action: input.action ?? "append",
      status: "pending",
      content: input.content.trim(),
      ...input.evidence?.trim() ? { evidence: input.evidence.trim() } : {},
      filePath: rel,
      createdAt: input.createdAt ?? (/* @__PURE__ */ new Date()).toISOString()
    };
    atomicWriteFile(abs, serializeProposalCard(card), this.cache);
    return card;
  }
  approveProposal(candidateId, overrides) {
    const pendingAbs = join5(this.pendingDir, `${candidateId}.md`);
    const raw = this.cache.readText(pendingAbs);
    if (!raw) throw new Error(`Proposal card not found: ${candidateId}`);
    const st = statSync3(pendingAbs);
    const card = parseProposalCard(raw, toPosixPath(relative(this.stateDir, pendingAbs)), candidateId, st.mtime.toISOString());
    const targetRel = overrides?.target?.trim() || card.suggestedTarget;
    const resolved = this.resolveAllowedMarkdownPath(targetRel, ["long_term"]);
    const action = overrides?.action ?? card.action;
    const section = overrides?.section !== void 0 ? overrides.section : card.suggestedSection;
    const content = overrides?.content?.trim() || card.content;
    const existing = this.cache.readText(resolved.absPath) ?? "";
    const updated = applySectionEdit(existing, content, action, section);
    const writeRes = this.writeMarkdownFile(
      resolved.relPath,
      updated,
      `memory(approve): ${candidateId} -> ${resolved.relPath}`
    );
    const archivedCard = {
      ...card,
      suggestedTarget: resolved.relPath,
      ...section ? { suggestedSection: section } : {},
      action,
      content,
      status: "approved",
      filePath: `inbox/archived/${candidateId}.md`
    };
    atomicWriteFile(join5(this.archivedDir, `${candidateId}.md`), serializeProposalCard(archivedCard), this.cache);
    unlinkSync2(pendingAbs);
    this.cache.invalidate(pendingAbs);
    return {
      card: archivedCard,
      target: resolved.relPath,
      committed: writeRes.committed,
      commitHash: writeRes.commitHash
    };
  }
  rejectProposal(candidateId) {
    const pendingAbs = join5(this.pendingDir, `${candidateId}.md`);
    const raw = this.cache.readText(pendingAbs);
    if (!raw) throw new Error(`Proposal card not found: ${candidateId}`);
    const st = statSync3(pendingAbs);
    const card = parseProposalCard(raw, toPosixPath(relative(this.stateDir, pendingAbs)), candidateId, st.mtime.toISOString());
    const archivedCard = {
      ...card,
      status: "rejected",
      filePath: `inbox/archived/${candidateId}.md`
    };
    atomicWriteFile(join5(this.archivedDir, `${candidateId}.md`), serializeProposalCard(archivedCard), this.cache);
    unlinkSync2(pendingAbs);
    this.cache.invalidate(pendingAbs);
    return archivedCard;
  }
  /* ----------------------- Search & Context Reading ----------------------- */
  readGlobalStaticFiles() {
    return {
      persona: (this.cache.readText(join5(this.longTermGlobalDir, "persona.md")) ?? "").trim(),
      userProfile: (this.cache.readText(join5(this.longTermGlobalDir, "user_profile.md")) ?? "").trim(),
      proactivePolicy: (this.cache.readText(join5(this.longTermGlobalDir, "proactive_policy.md")) ?? "").trim()
    };
  }
  readWorkspaceLongTermRules(wsKey) {
    return (this.cache.readText(join5(this.longTermWorkspacesDir, wsKey, "rules.md")) ?? "").trim();
  }
  readDispatchState() {
    return (this.cache.readText(join5(this.runtimeOrchestratorDir, "dispatch_state.md")) ?? "").trim();
  }
  readWorkspaceBoard(wsKey) {
    const abs = join5(this.runtimeWorkspacesDir, wsKey, "board.md");
    const content = this.cache.readText(abs)?.trim();
    if (!content) return void 0;
    try {
      const st = statSync3(abs);
      return {
        content,
        updatedAtMs: st.mtimeMs,
        relPath: `runtime/workspaces/${wsKey}/board.md`
      };
    } catch {
      return void 0;
    }
  }
  readWorkspaceProfiles() {
    if (!existsSync6(this.longTermWorkspacesDir)) return [];
    const out = [];
    for (const wsId of readdirSync3(this.longTermWorkspacesDir).sort()) {
      const abs = join5(this.longTermWorkspacesDir, wsId, "profile.md");
      const content = this.cache.readText(abs)?.trim();
      if (!content) continue;
      out.push({
        relPath: `long_term/workspaces/${wsId}/profile.md`,
        workspaceId: wsId,
        content
      });
    }
    return out;
  }
  /**
   * Controlled Agent write to System A (`runtime/` ONLY).
   * Rejects `long_term/` and `inbox/` paths unconditionally; supports `overwrite`, `append`, and `replace_section`.
   */
  writeRuntimeMarkdown(relPath, content, options) {
    const resolved = this.resolveAllowedMarkdownPath(relPath, ["runtime"]);
    const mode = options?.mode ?? "overwrite";
    const existing = this.cache.readText(resolved.absPath) ?? "";
    let nextContent;
    if (mode === "overwrite") {
      nextContent = content.trimEnd() + "\n";
    } else if (mode === "replace_section") {
      nextContent = applySectionEdit(existing, content, "replace_section", options?.section);
    } else {
      nextContent = applySectionEdit(existing, content, "append", options?.section);
    }
    const saved = this.writeMarkdownFile(resolved.relPath, nextContent);
    return { relPath: saved.relPath, absPath: saved.absPath, updatedAt: saved.updatedAt };
  }
  /**
   * Unified L0 index + L1 scoped search backing `autopilot_memory_find`.
   * Always includes `absPath` so agents read full sections via DSH's native read-file/grep tools.
   */
  findMarkdown(options) {
    const track = options?.track ?? "all";
    const nowMs = options?.nowMs ?? Date.now();
    const cutoffMs = typeof options?.updatedWithinDays === "number" && options.updatedWithinDays > 0 ? nowMs - options.updatedWithinDays * 24 * 60 * 60 * 1e3 : void 0;
    const allEntries = this.listMarkdownIndex(
      track,
      options?.allowedWorkspaceKey || options?.workspaceId,
      Boolean(options?.allowedWorkspaceKey)
    );
    const scoped = allEntries.filter((entry) => {
      if (track !== "all" && entry.track !== track) return false;
      if (options?.allowedWorkspaceKey) {
        const isOwnWs = entry.workspaceId === options.allowedWorkspaceKey;
        const isSharedProfile = entry.relPath === "long_term/global/user_profile.md";
        if (!isOwnWs && !isSharedProfile) return false;
      }
      if (options?.workspaceId && entry.workspaceId !== options.workspaceId) return false;
      if (cutoffMs !== void 0) {
        const mtime = Date.parse(entry.updatedAt);
        if (Number.isFinite(mtime) && mtime < cutoffMs) return false;
      }
      return true;
    });
    const rawQuery = options?.query?.trim();
    if (!rawQuery) {
      const limit2 = Math.max(1, Math.min(50, options?.limit ?? 20));
      return {
        mode: "index",
        totalScanned: scoped.length,
        entries: scoped.slice(0, limit2)
      };
    }
    const terms = rawQuery.normalize("NFKC").toLowerCase().split(/[\s,，。；;、/]+/).filter((t) => t.length >= 2);
    const fallback = rawQuery.normalize("NFKC").toLowerCase();
    const tokens = terms.length ? terms : [fallback];
    const limit = Math.max(1, Math.min(30, options?.limit ?? 8));
    const hits = [];
    for (const entry of scoped) {
      const content = this.cache.readText(entry.absPath) ?? "";
      const lower = content.toLowerCase();
      const pathLower = entry.relPath.toLowerCase();
      const titleLower = entry.title.toLowerCase();
      const headingsLower = (entry.headings ?? []).map((h) => h.toLowerCase());
      const tagsLower = (entry.tags ?? []).map((t) => t.toLowerCase());
      let score = 0;
      let firstIdx = -1;
      let matchedHeading;
      for (const token of tokens) {
        if (pathLower.includes(token) || titleLower.includes(token)) score += 4;
        if (tagsLower.some((t) => t.includes(token))) score += 4;
        const hIdx = headingsLower.findIndex((h) => h.includes(token));
        if (hIdx >= 0) {
          score += 3;
          if (!matchedHeading) matchedHeading = entry.headings?.[hIdx];
        }
        const idx = lower.indexOf(token);
        if (idx >= 0) {
          score += 2;
          if (firstIdx < 0 || idx < firstIdx) firstIdx = idx;
        }
      }
      if (score > 0) {
        const start = firstIdx >= 0 ? Math.max(0, firstIdx - 60) : 0;
        const snippet = content.slice(start, start + 300).trim();
        if (!matchedHeading && firstIdx >= 0) {
          matchedHeading = findNearestHeading(content, firstIdx);
        }
        hits.push({
          relPath: entry.relPath,
          absPath: entry.absPath,
          track: entry.track,
          scope: entry.scope,
          ...entry.workspaceId ? { workspaceId: entry.workspaceId } : {},
          title: entry.title,
          ...matchedHeading ? { matchedHeading } : {},
          score,
          snippet,
          updatedAt: entry.updatedAt
        });
      }
    }
    return {
      mode: "search",
      totalScanned: scoped.length,
      hits: hits.sort((a, b) => b.score - a.score).slice(0, limit)
    };
  }
  searchMarkdownFiles(query, limit = 8) {
    const terms = query.normalize("NFKC").toLowerCase().split(/[\s,，。；;、/]+/).filter((t) => t.length >= 2);
    const fallback = query.normalize("NFKC").toLowerCase().trim();
    const tokens = terms.length ? terms : fallback ? [fallback] : [];
    if (!tokens.length) return [];
    const hits = [];
    for (const entry of this.listMarkdownIndex("long_term")) {
      const content = this.cache.readText(entry.absPath) ?? "";
      const lower = content.toLowerCase();
      const pathLower = entry.relPath.toLowerCase();
      let score = 0;
      let firstIdx = -1;
      for (const token of tokens) {
        if (pathLower.includes(token) || entry.title.toLowerCase().includes(token)) score += 3;
        const idx = lower.indexOf(token);
        if (idx >= 0) {
          score += 2;
          if (firstIdx < 0 || idx < firstIdx) firstIdx = idx;
        }
      }
      if (score > 0) {
        const start = Math.max(0, firstIdx - 60);
        const snippet = content.slice(start, start + 300).trim();
        hits.push({
          slug: entry.relPath,
          title: `${entry.title} (${entry.relPath})`,
          path: entry.relPath,
          score,
          snippet,
          layer: entry.scope === "workspace" ? "project" : "all-projects"
        });
      }
    }
    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
  }
};

// src/memory.ts
var MEMORY_SOFT_PRIOR_DISCLAIMER = "\u4EE5\u4E0B\u8BB0\u5FC6\u4E0D\u662F\u5FC5\u987B\u9075\u5B88\u7684\u786C\u6027\u7EA6\u5B9A\uFF0C\u53EA\u662F\u4E00\u79CD\u6982\u7387\u6BD4\u6B63\u5E38\u9AD8\u4E00\u70B9\u7684\u5148\u9A8C\u53EF\u80FD\uFF1B\u4E00\u5207\u4EE5\u7528\u6237\u5F53\u524D\u660E\u786E\u6307\u4EE4\u548C\u73B0\u573A\u4E8B\u5B9E\u4E3A\u51C6\u3002";
var DISTILL_SYSTEM_PROMPT = [
  "You extract durable personal facts and preferences from a completed assistant conversation.",
  "Return strict JSON with optional keys:",
  '  {"profileAdditions": string[], "notes": [{"topic": string, "content": string, "layer"?: "master" | "all-projects" | "project"}]}',
  "Rules:",
  "- Only keep genuinely durable facts, preferences, decisions, or reusable project context.",
  "- Ignore transient chatter, temporary errors, or things already in the current formal memories.",
  '- Never fabricate facts. If nothing is worth remembering long-term, return {"profileAdditions": [], "notes": []}.'
].join("\n");
function layerDisplayName(layer, projectCwd) {
  if (layer === "master") return "\u4E3B\u7BA1\u5C42";
  if (layer === "all-projects") return "\u6240\u6709\u9879\u76EE\u5C42";
  return projectCwd ? `\u9879\u76EE ${normalizeProjectCwd(projectCwd)}` : "\u67D0\u4E00\u4E2A\u9879\u76EE\u5C42";
}
async function callOpenAiDistiller(config, input, fetchImpl) {
  const apiKey = config.apiKey ?? (config.apiKeyEnv ? process.env[config.apiKeyEnv] : void 0);
  if (!config.baseUrl || !config.model || !apiKey) return null;
  const url = `${config.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const response = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: config.model,
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: DISTILL_SYSTEM_PROMPT },
        {
          role: "user",
          content: [
            `Task: ${input.taskTitle}`,
            "",
            "Current formal memory context:",
            input.currentProfile,
            "",
            "New conversation transcript:",
            input.transcript
          ].join("\n")
        }
      ]
    })
  });
  if (!response.ok) return null;
  const body = await response.json();
  const raw = body.choices?.[0]?.message?.content;
  if (!raw) return null;
  return JSON.parse(raw);
}
var MemoryManager = class {
  dual;
  store;
  config;
  fetchImpl;
  now;
  processedOffsets = /* @__PURE__ */ new Map();
  constructor(store, config, fetchImpl = fetch, now = () => /* @__PURE__ */ new Date()) {
    this.store = store;
    this.dual = new DualMemoryStore(store.stateDir);
    this.config = config;
    this.fetchImpl = fetchImpl;
    this.now = now;
  }
  defaultTargetForLayer(layer, projectCwd) {
    if (layer === "master") return "long_term/global/persona.md";
    if (layer === "project" && projectCwd?.trim()) {
      return `long_term/workspaces/${projectKeyForCwd(projectCwd)}/rules.md`;
    }
    return "long_term/global/user_profile.md";
  }
  search(query, options) {
    const limit = options?.limit ?? 8;
    const formalHits = this.store.searchFormal(query, options);
    const mdHits = this.dual.searchMarkdownFiles(query, limit);
    const normalizeSnippet = (s) => s.replace(/^[-*]\s+/, "").trim().toLowerCase();
    const seen = new Set(formalHits.map((h) => normalizeSnippet(h.snippet)));
    const merged = [...formalHits];
    for (const hit of mdHits) {
      const norm = normalizeSnippet(hit.snippet);
      const alreadyCovered = [...seen].some((existing) => existing === norm || norm.includes(existing) || existing.includes(norm));
      if (!alreadyCovered) {
        seen.add(norm);
        merged.push(hit);
      }
    }
    return merged.sort((a, b) => b.score - a.score).slice(0, limit);
  }
  /**
   * Unified L0 index + L1 scoped search for `autopilot_memory_find`.
   * Supports directory browsing (no query) and scoped keyword search across `long_term/`, `runtime/`, and legacy formal items.
   */
  find(options) {
    const allowedWorkspaceKey = options?.workerCwd ? projectKeyForCwd(options.workerCwd) : void 0;
    const resolvedWsId = options?.workspaceId?.trim() ? options.workspaceId.includes("/") || options.workspaceId.startsWith("~") ? projectKeyForCwd(options.workspaceId) : options.workspaceId.trim() : void 0;
    const mdRes = this.dual.findMarkdown({
      query: options?.query,
      track: options?.track,
      workspaceId: resolvedWsId,
      allowedWorkspaceKey,
      updatedWithinDays: options?.updatedWithinDays,
      limit: options?.limit,
      nowMs: this.now().getTime()
    });
    if (mdRes.mode === "index" || options?.track === "runtime" || !options?.query?.trim()) {
      return mdRes;
    }
    const limit = Math.max(1, Math.min(30, options.limit ?? 8));
    const formalHits = this.store.searchFormal(options.query, {
      cwd: options.workerCwd,
      includeMaster: options.includeMaster,
      limit
    });
    const merged = [...mdRes.hits ?? []];
    const seen = new Set(merged.map((h) => h.snippet.replace(/^[-*]\s+/, "").trim().toLowerCase()));
    for (const fh of formalHits) {
      const norm = fh.snippet.replace(/^[-*]\s+/, "").trim().toLowerCase();
      if ([...seen].some((s) => s === norm || s.includes(norm) || norm.includes(s))) continue;
      seen.add(norm);
      merged.push({
        relPath: fh.path,
        track: "formal",
        scope: fh.layer === "project" ? "workspace" : "global",
        ...fh.projectCwd ? { workspaceId: projectKeyForCwd(fh.projectCwd) } : {},
        title: fh.title,
        score: fh.score,
        snippet: fh.snippet
      });
    }
    return {
      mode: "search",
      totalScanned: mdRes.totalScanned,
      hits: merged.sort((a, b) => b.score - a.score).slice(0, limit)
    };
  }
  writeRuntimeMarkdown(relPath, content, options) {
    return this.dual.writeRuntimeMarkdown(relPath, content, options);
  }
  /* -------------------- Dual-Track .md Index & Proposals ------------------ */
  listMarkdownIndex() {
    return this.dual.listMarkdownIndex();
  }
  readMarkdownFile(relPath) {
    return this.dual.readMarkdownFile(relPath);
  }
  writeMarkdownFile(relPath, content, commitMessage) {
    return this.dual.writeMarkdownFile(relPath, content, commitMessage);
  }
  listGitHistory(limit = 20) {
    return this.dual.listGitHistory(limit);
  }
  listGitHistoryAsync(limit = 20) {
    return this.dual.listGitHistoryAsync(limit);
  }
  auditLongTerm() {
    return this.dual.auditLongTermDirtyState(this.now().toISOString());
  }
  auditLongTermAsync() {
    return this.dual.auditLongTermDirtyStateAsync(this.now().toISOString());
  }
  revertLongTermDirty() {
    return this.dual.revertLongTermDirty(this.now().toISOString());
  }
  acknowledgeLongTermDirty(message) {
    return this.dual.acknowledgeLongTermDirty(message, this.now().toISOString());
  }
  syncWorkspaceBoardHeader(cwd, openTasksInWorkspace) {
    const wsKey = projectKeyForCwd(cwd);
    const meta = projectBoardMetadata(wsKey, openTasksInWorkspace);
    return this.dual.syncWorkspaceBoardHeader(wsKey, meta);
  }
  writeWorkspaceBoardNarrative(cwd, narrativeBody, openTasksInWorkspace) {
    const wsKey = projectKeyForCwd(cwd);
    const meta = projectBoardMetadata(wsKey, openTasksInWorkspace);
    return this.dual.writeWorkspaceBoardNarrative(wsKey, narrativeBody, meta);
  }
  listProposals(bucket = "pending", limit) {
    return this.dual.listProposals(bucket, limit);
  }
  createProposal(input) {
    return this.dual.createProposal({ ...input, createdAt: this.now().toISOString() });
  }
  approveProposal(candidateId, overrides) {
    const result = this.dual.approveProposal(candidateId, overrides);
    this.store.removeCandidate(candidateId);
    return result;
  }
  rejectProposal(candidateId) {
    const archived = this.dual.rejectProposal(candidateId);
    this.store.removeCandidate(candidateId);
    return archived;
  }
  /** Magpie-style "Tidy now": deduplicates pending proposals/candidates and refreshes FileMemoCache. */
  tidyMemories() {
    this.dual.cache.invalidate();
    const pending = this.dual.listProposals("pending");
    const seen = /* @__PURE__ */ new Set();
    let deduplicatedCandidates = 0;
    for (const card of pending) {
      const key = card.content.trim().toLowerCase();
      if (seen.has(key)) {
        this.dual.rejectProposal(card.candidateId);
        this.store.removeCandidate(card.candidateId);
        deduplicatedCandidates += 1;
      } else {
        seen.add(key);
      }
    }
    const scannedFiles = this.dual.listMarkdownIndex().length;
    return { deduplicatedCandidates, scannedFiles };
  }
  /* ----------------------- Candidate Staging Actions ---------------------- */
  listCandidates() {
    return this.store.listCandidates();
  }
  proposeCandidate(input) {
    const content = input.content.trim();
    if (!content) throw new Error("Memory candidate content must be non-empty");
    const suggestedLayer = input.suggestedLayer ?? (input.suggestedProject ? "project" : "all-projects");
    const target = input.suggestedTarget?.trim() ? this.dual.resolveAllowedMarkdownPath(input.suggestedTarget.trim(), ["long_term"]).relPath : this.defaultTargetForLayer(suggestedLayer, input.suggestedProject);
    const res = this.store.addCandidate({
      content,
      source: input.source,
      suggestedLayer,
      suggestedProject: input.suggestedProject,
      createdAt: this.now().toISOString()
    });
    if (!res.deduplicated) {
      const card = this.dual.createProposal({
        candidateId: res.candidate.id,
        sourceSession: input.source,
        suggestedTarget: target,
        suggestedSection: input.suggestedSection,
        action: input.action ?? "append",
        content,
        evidence: input.evidence,
        createdAt: res.candidate.createdAt
      });
      return { ...res, card };
    }
    return res;
  }
  promoteCandidate(candidateId, target) {
    const candidate = this.store.listCandidates().find((c) => c.id === candidateId);
    if (!candidate) throw new Error(`Memory candidate not found: ${candidateId}`);
    const projectCwd = target.layer === "project" ? target.projectCwd ?? candidate.suggestedProject : void 0;
    if (target.layer === "project" && !projectCwd?.trim()) {
      throw new Error("projectCwd is required when promoting candidate to project layer");
    }
    const content = target.content?.trim() || candidate.content;
    const removed = this.store.removeCandidate(candidateId);
    if (!removed) throw new Error(`Memory candidate not found: ${candidateId}`);
    try {
      const item = this.store.addFormalItem(target.layer, content, this.now().toISOString(), projectCwd);
      try {
        this.dual.approveProposal(candidateId, {
          target: this.defaultTargetForLayer(target.layer, projectCwd),
          content
        });
      } catch {
      }
      return { item, candidate: removed };
    } catch (error) {
      this.store.addCandidate(removed);
      throw error;
    }
  }
  dropCandidate(candidateId) {
    const removed = this.store.removeCandidate(candidateId);
    try {
      this.dual.rejectProposal(candidateId);
    } catch {
    }
    return removed;
  }
  /* ------------------------- Formal Layer Actions ------------------------- */
  listFormal() {
    return this.store.listFormalMemories();
  }
  addFormal(input) {
    const trimmed = input.content.trim();
    if (!trimmed) throw new Error("Memory content must be non-empty");
    return this.store.addFormalItem(input.layer, trimmed, this.now().toISOString(), input.projectCwd);
  }
  updateFormal(input) {
    const trimmed = input.content.trim();
    if (!trimmed) throw new Error("Memory content must be non-empty");
    return this.store.updateFormalItem(input.layer, input.id, trimmed, this.now().toISOString(), input.projectCwd);
  }
  deleteFormal(input) {
    return this.store.deleteFormalItem(input.layer, input.id, input.projectCwd);
  }
  /** Moves an active formal memory item back into candidates.json for re-editing or layer reassignment. */
  demoteToCandidate(input) {
    const removed = this.store.deleteFormalItem(input.layer, input.id, input.projectCwd);
    if (!removed) throw new Error(`Formal memory item not found: ${input.id}`);
    try {
      const { candidate } = this.store.addCandidate({
        content: removed.content,
        source: `\u4ECE\u300C${layerDisplayName(input.layer, input.projectCwd)}\u300D\u6B63\u5F0F\u8BB0\u5FC6\u9000\u56DE\u5019\u9009\u533A`,
        suggestedLayer: input.layer,
        suggestedProject: input.layer === "project" ? input.projectCwd : void 0,
        createdAt: this.now().toISOString()
      });
      return { candidate, removed };
    } catch (error) {
      this.store.addFormalItem(input.layer, removed.content, removed.updatedAt, input.projectCwd);
      throw error;
    }
  }
  /* -------------------- Context Building (Soft-Prior) --------------------- */
  buildContextMemoryBlock(role, cwd) {
    const lines = [
      `> ${MEMORY_SOFT_PRIOR_DISCLAIMER}`,
      ""
    ];
    const globalMd = this.dual.readGlobalStaticFiles();
    if (role === "master") {
      const masterItems = this.store.listLayerItems("master");
      const allProjectItems2 = this.store.listLayerItems("all-projects");
      if (globalMd.persona) {
        lines.push("### long_term/global/persona.md", globalMd.persona, "");
      }
      if (globalMd.userProfile) {
        lines.push("### long_term/global/user_profile.md", globalMd.userProfile, "");
      }
      if (globalMd.proactivePolicy) {
        lines.push("### long_term/global/proactive_policy.md", globalMd.proactivePolicy, "");
      }
      if (masterItems.length) {
        lines.push("### \u4E3B\u7BA1\u5C42\u8BB0\u5FC6\uFF08\u4EC5\u4F5C\u8F6F\u5148\u9A8C\u53C2\u8003\uFF09");
        lines.push(masterItems.map((i) => `- ${i.content}`).join("\n"));
        lines.push("");
      }
      if (allProjectItems2.length) {
        lines.push("### \u6240\u6709\u9879\u76EE\u901A\u7528\u8BB0\u5FC6\uFF08\u4EC5\u4F5C\u8F6F\u5148\u9A8C\u53C2\u8003\uFF09");
        lines.push(allProjectItems2.map((i) => `- ${i.content}`).join("\n"));
      }
      return lines.join("\n").trim();
    }
    const allProjectItems = this.store.listLayerItems("all-projects");
    const normalizedCwd = cwd ? normalizeProjectCwd(cwd) : void 0;
    const projectItems = normalizedCwd ? this.store.listLayerItems("project", normalizedCwd) : [];
    const wsRules = normalizedCwd ? this.dual.readWorkspaceLongTermRules(projectKeyForCwd(normalizedCwd)) : "";
    if (globalMd.userProfile) {
      lines.push("### long_term/global/user_profile.md", globalMd.userProfile, "");
    }
    if (allProjectItems.length) {
      lines.push("### \u6240\u6709\u9879\u76EE\u901A\u7528\u8BB0\u5FC6\uFF08\u4EC5\u4F5C\u8F6F\u5148\u9A8C\u53C2\u8003\uFF09");
      lines.push(allProjectItems.map((i) => `- ${i.content}`).join("\n"));
    }
    if (normalizedCwd) {
      lines.push("");
      lines.push(`### \u5F53\u524D\u9879\u76EE\u8BB0\u5FC6\uFF1A${normalizedCwd}\uFF08\u4EC5\u4F5C\u8F6F\u5148\u9A8C\u53C2\u8003\uFF09`);
      if (wsRules) lines.push(wsRules);
      if (projectItems.length) {
        lines.push(projectItems.map((i) => `- ${i.content}`).join("\n"));
      } else if (!wsRules) {
        lines.push("- \uFF08\u6682\u65E0\uFF09");
      }
    }
    return lines.join("\n").trim();
  }
  /* ---------------------- Candidate-Only Distillation --------------------- */
  /** True when an external OpenAI-compatible or custom in-process distiller is configured & ready. */
  hasExternalDistiller() {
    if (!this.config?.enabled) return false;
    if (this.config.distill) return true;
    const apiKey = this.config.apiKey ?? (this.config.apiKeyEnv ? process.env[this.config.apiKeyEnv] : void 0);
    return Boolean(this.config.baseUrl && this.config.model && apiKey);
  }
  /**
   * Distills newly added turns from a session into the candidate staging area ONLY.
   * Never writes directly into any formal layer (zero silent pollution).
   */
  async distillTranscript(sessionId, taskTitle, turns, options) {
    if (!this.config?.enabled) {
      return { distilled: false, candidatesAdded: 0 };
    }
    const prevOffset = this.processedOffsets.get(sessionId) ?? 0;
    if (turns.length <= prevOffset) {
      return { distilled: false, candidatesAdded: 0 };
    }
    const delta = turns.slice(prevOffset);
    this.processedOffsets.set(sessionId, turns.length);
    const transcript = delta.map((item) => `[${item.role}] ${item.text}`).join("\n");
    if (transcript.trim().length < 20) {
      return { distilled: false, candidatesAdded: 0 };
    }
    const input = {
      taskTitle,
      transcript,
      currentProfile: this.buildContextMemoryBlock(options?.isMaster ? "master" : "worker", options?.cwd)
    };
    const result = this.config.distill ? await this.config.distill(input) : await callOpenAiDistiller(this.config, input, this.fetchImpl);
    if (!result) {
      return { distilled: false, candidatesAdded: 0 };
    }
    let candidatesAdded = 0;
    const defaultLayer = options?.isMaster ? "master" : options?.cwd ? "project" : "all-projects";
    for (const bullet of result.profileAdditions ?? []) {
      const cleaned = bullet.trim();
      if (!cleaned) continue;
      const { deduplicated } = this.proposeCandidate({
        content: cleaned,
        source: `\u6765\u81EA\u4EFB\u52A1\u300C${taskTitle}\u300D\u81EA\u52A8\u63D0\u70BC`,
        suggestedLayer: options?.isMaster ? "master" : "all-projects",
        suggestedProject: options?.cwd
      });
      if (!deduplicated) candidatesAdded++;
    }
    for (const note of result.notes ?? []) {
      const content = note.content?.trim();
      if (!content) continue;
      const formatted = note.topic?.trim() ? `${note.topic.trim()}\uFF1A${content}` : content;
      const { deduplicated } = this.proposeCandidate({
        content: formatted,
        source: `\u6765\u81EA\u4EFB\u52A1\u300C${taskTitle}\u300D\u81EA\u52A8\u63D0\u70BC`,
        suggestedLayer: note.layer ?? defaultLayer,
        suggestedProject: options?.cwd
      });
      if (!deduplicated) candidatesAdded++;
    }
    return { distilled: true, candidatesAdded };
  }
};

// src/tools.ts
function jsonTool(name2, description, parameters, execute) {
  return {
    name: name2,
    description,
    parameters,
    output: {
      schema: { type: "object", additionalProperties: true },
      render: (_args, value) => [{ type: "text", text: JSON.stringify(value) }]
    },
    execute: (args) => execute(args && typeof args === "object" ? args : {})
  };
}
function asString(value, field) {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`Expected non-empty string for "${field}"`);
  }
  return value.trim();
}
function asOptionalString(value) {
  return typeof value === "string" && value.trim() ? value.trim() : void 0;
}
function asOptionalStringArray(value) {
  if (!Array.isArray(value)) return void 0;
  const cleaned = value.map((item) => typeof item === "string" ? item.trim() : "").filter(Boolean);
  return cleaned.length ? cleaned : [];
}
function resolveScopedRuntimePath(rawPath, role, workerWsKey) {
  const clean = rawPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!clean || clean.includes("\0") || clean.includes("..") || !clean.endsWith(".md")) {
    throw new Error(`Invalid runtime markdown path: ${rawPath}`);
  }
  if (clean.startsWith("long_term/") || clean.startsWith("inbox/")) {
    throw new Error(
      `Refused: "${clean}" is outside System A (runtime/). long_term/ is read-only for agents; call autopilot_memory_propose to submit a reviewable proposal card instead.`
    );
  }
  if (role === "master") {
    const normalized2 = clean === "dispatch_state.md" ? "runtime/orchestrator/dispatch_state.md" : clean.startsWith("notes/") ? `runtime/orchestrator/${clean}` : clean;
    const allowed = normalized2 === "runtime/orchestrator/dispatch_state.md" || /^runtime\/orchestrator\/notes\/[^/]+\.md$/.test(normalized2);
    if (!allowed) {
      throw new Error(
        `Master may only write runtime/orchestrator/dispatch_state.md or runtime/orchestrator/notes/*.md (got "${rawPath}")`
      );
    }
    return { relPath: normalized2, isBoard: false };
  }
  if (!workerWsKey) {
    throw new Error("Worker workspace key is unavailable for autopilot_runtime_write");
  }
  const wsPrefix = `runtime/workspaces/${workerWsKey}/`;
  const normalized = clean === "board.md" || clean === "scratchpad.md" || /^plans\/[^/]+\.md$/.test(clean) ? `${wsPrefix}${clean}` : clean;
  const isBoard = normalized === `${wsPrefix}board.md`;
  const isScratchpad = normalized === `${wsPrefix}scratchpad.md`;
  const isPlan = new RegExp(`^runtime/workspaces/${workerWsKey.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/plans/[^/]+\\.md$`).test(
    normalized
  );
  if (!isBoard && !isScratchpad && !isPlan) {
    throw new Error(
      `Worker may only write its own workspace runtime files (${wsPrefix}{board.md, scratchpad.md, plans/*.md}); got "${rawPath}"`
    );
  }
  return { relPath: normalized, isBoard };
}
function normalizeSuggestedTarget(rawTarget, workerWsKey) {
  if (!rawTarget?.trim()) return void 0;
  const clean = rawTarget.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (clean.startsWith("long_term/")) return clean;
  if (workerWsKey && (clean === "rules.md" || clean === "profile.md" || /^knowledge\/[^/]+\.md$/.test(clean))) {
    return `long_term/workspaces/${workerWsKey}/${clean}`;
  }
  return clean;
}
function buildAutopilotTools(deps) {
  const workerWsKey = deps.task?.cwd ? projectKeyForCwd(deps.task.cwd) : void 0;
  const memoryFindTool = jsonTool(
    "autopilot_memory_find",
    'Unified L0 index + L1 search for dual-track memory: omit "query" to list .md directory index (with headings & absPath); pass "query" to search across long_term/ and runtime/. Use native file-read/grep tools on the returned absPath to inspect full sections.',
    {
      type: "object",
      properties: {
        query: { type: "string", description: "Optional search keywords. Omit to browse the .md directory index." },
        track: {
          type: "string",
          enum: ["long_term", "runtime", "all"],
          description: 'Filter by memory track (default "all").'
        },
        workspaceId: {
          type: "string",
          description: "Optional workspace key or cwd path to scope results (Master/Triage)."
        },
        updatedWithinDays: {
          type: "number",
          description: "Optional recency filter (e.g. 7 or 30 days)."
        },
        limit: { type: "number", description: "Max entries/hits to return (default 20 for index, 8 for search)." }
      }
    },
    async (args) => {
      const query = asOptionalString(args.query);
      const rawTrack = asOptionalString(args.track);
      const track = rawTrack === "long_term" || rawTrack === "runtime" ? rawTrack : "all";
      const workspaceId = asOptionalString(args.workspaceId);
      const updatedWithinDays = typeof args.updatedWithinDays === "number" && Number.isFinite(args.updatedWithinDays) && args.updatedWithinDays > 0 ? args.updatedWithinDays : void 0;
      const limit = typeof args.limit === "number" && Number.isFinite(args.limit) && args.limit > 0 ? args.limit : void 0;
      const result = deps.memory.find({
        query,
        track,
        workspaceId: deps.role === "worker" ? void 0 : workspaceId,
        workerCwd: deps.role === "worker" ? deps.task?.cwd : void 0,
        includeMaster: deps.role === "master" || deps.role === "triage" || deps.role === "distill",
        updatedWithinDays,
        limit
      });
      return {
        ...result,
        note: "\u8F6F\u5148\u9A8C\u53C2\u8003\u6570\u636E\uFF08\u4E0D\u8986\u76D6\u7528\u6237\u5F53\u524D\u6307\u4EE4\uFF09\uFF1B\u5982\u9700\u67E5\u770B\u5168\u6587\u6216\u5177\u4F53\u7AE0\u8282\uFF0C\u8BF7\u76F4\u63A5\u7528\u5BBF\u4E3B\u539F\u751F\u8BFB\u6587\u4EF6\u5DE5\u5177\u8BFB\u53D6\u8FD4\u56DE\u6761\u76EE\u4E2D\u7684 absPath\u3002"
      };
    }
  );
  const taskListTool = jsonTool(
    "autopilot_task_list",
    "List tasks shared with Kanban, including live running state, column, model, skills, deliverables, schedule, and summary.",
    {
      type: "object",
      properties: {
        status: {
          type: "string",
          enum: ["open", "triage", "active", "waiting_user", "done", "paused"],
          description: "Optional filter. Defaults to all tasks."
        }
      }
    },
    async (args) => {
      const status = asOptionalString(args.status);
      return { tasks: deps.router.listTaskViews(status ? { status } : void 0) };
    }
  );
  const workspaceListTool = jsonTool(
    "autopilot_workspace_list",
    "Focus Slot tool: inspect registered workspaces and their current open tasks so Master can choose the best cwd or coordinate cross-workspace dependencies.",
    {
      type: "object",
      properties: {}
    },
    async () => {
      const openTasks = deps.router.listTaskViews({ status: "open" });
      const workspaces = deps.router.listWorkspaces(openTasks);
      const tasksByCwd = /* @__PURE__ */ new Map();
      for (const t of openTasks) {
        const norm = normalizeProjectCwd(t.cwd);
        const list = tasksByCwd.get(norm) ?? [];
        list.push({ id: t.id, title: t.title, column: t.column, summary: t.summary });
        tasksByCwd.set(norm, list);
      }
      return {
        workspaces: workspaces.map((ws) => {
          const norm = normalizeProjectCwd(ws.path);
          return {
            id: ws.id,
            path: ws.path,
            ...ws.title ? { title: ws.title } : {},
            ...ws.boardSummary ? { boardSummary: ws.boardSummary } : {},
            tasks: tasksByCwd.get(norm) ?? []
          };
        })
      };
    }
  );
  const taskReadTool = jsonTool(
    "autopilot_task_read",
    "Read the most recent clean user/assistant turns from a task worker session.",
    {
      type: "object",
      properties: {
        taskId: { type: "string" },
        limit: { type: "number", description: "Number of recent turns (default 6)." }
      },
      required: ["taskId"]
    },
    async (args) => {
      const limit = typeof args.limit === "number" && args.limit > 0 ? Math.min(20, args.limit) : 6;
      return deps.router.readTaskTail(asString(args.taskId, "taskId"), limit);
    }
  );
  if (deps.role === "triage") {
    const sessionId = deps.triageSessionId;
    const verdictTool = jsonTool(
      "autopilot_triage_verdict",
      "Submit the final triage verdict for this background event batch: NO_ACTION discards cleanly without polluting Master history; ESCALATE forwards one concise summary to Master.",
      {
        type: "object",
        properties: {
          verdict: {
            type: "string",
            enum: ["NO_ACTION", "ESCALATE"],
            description: "Use NO_ACTION unless Master genuinely needs to act or notify the user."
          },
          summary: {
            type: "string",
            description: "Required when ESCALATE: 1-3 concise sentences summarizing what requires Master attention."
          },
          suggestedAction: {
            type: "string",
            description: "Optional concise recommendation for Master."
          },
          urgent: {
            type: "boolean",
            description: "Set true only for genuinely urgent blockers or deadlines."
          }
        },
        required: ["verdict"]
      },
      async (args) => {
        if (!sessionId) throw new Error("Triage session ID is missing");
        const rawVerdict = asString(args.verdict, "verdict").toUpperCase();
        const verdict = rawVerdict === "ESCALATE" ? "ESCALATE" : "NO_ACTION";
        const recorded = deps.router.recordTriageVerdict(sessionId, {
          verdict,
          summary: asOptionalString(args.summary),
          suggestedAction: asOptionalString(args.suggestedAction),
          urgent: args.urgent === true
        });
        return { recorded: true, verdict: recorded.verdict };
      }
    );
    return [verdictTool, taskListTool, workspaceListTool, taskReadTool, memoryFindTool];
  }
  const runtimeWriteTool = jsonTool(
    "autopilot_runtime_write",
    "Controlled write to System A (runtime/ ONLY): Master writes dispatch_state.md or notes/*.md; Worker writes its own board.md (YAML header auto-projected from tasks.json), scratchpad.md, or plans/*.md. Rejects long_term/.",
    {
      type: "object",
      properties: {
        path: {
          type: "string",
          description: 'Target runtime .md path (Master: "dispatch_state.md" or "runtime/orchestrator/dispatch_state.md"; Worker: "board.md", "scratchpad.md", "plans/<task>.md", or full runtime/workspaces/<ws>/...).'
        },
        content: { type: "string", description: "Markdown content to write (for board.md, write narrative sections only)." },
        mode: {
          type: "string",
          enum: ["overwrite", "append", "replace_section"],
          description: 'Write mode (default "overwrite"). Use "overwrite" for dispatch_state.md and board.md snapshots.'
        },
        section: {
          type: "string",
          description: 'Optional Markdown heading (e.g. "## \u4E0B\u4E00\u6B65") when mode is "append" or "replace_section".'
        }
      },
      required: ["path", "content"]
    },
    async (args) => {
      const rawPath = asString(args.path, "path");
      const content = asString(args.content, "content");
      const rawMode = asOptionalString(args.mode);
      const mode = rawMode === "append" || rawMode === "replace_section" ? rawMode : "overwrite";
      const section = asOptionalString(args.section);
      const resolved = resolveScopedRuntimePath(rawPath, deps.role, workerWsKey);
      if (resolved.isBoard && deps.task?.cwd) {
        let nextNarrative = content;
        if (mode !== "overwrite") {
          const existing = deps.memory.readMarkdownFile(resolved.relPath)?.content ?? "";
          const stripped = existing.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");
          if (mode === "replace_section" && section) {
            const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(`(^|\\r?\\n)(${escaped}\\r?\\n)([\\s\\S]*?)(?=\\r?\\n#{1,6}\\s+|$)`);
            nextNarrative = regex.test(stripped) ? stripped.replace(regex, `$1$2
${content.trim()}
`) : `${stripped.trimEnd()}

${section}

${content.trim()}
`;
          } else if (section) {
            const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const regex = new RegExp(`(^|\\r?\\n)(${escaped}\\r?\\n)([\\s\\S]*?)(?=\\r?\\n#{1,6}\\s+|$)`);
            nextNarrative = regex.test(stripped) ? stripped.replace(regex, (_m, lead, head, body) => `${lead}${head}${String(body).trimEnd()}
${content.trim()}
`) : `${stripped.trimEnd()}

${section}

${content.trim()}
`;
          } else {
            nextNarrative = `${stripped.trimEnd()}

${content.trim()}
`;
          }
        }
        const relPath = deps.router.writeWorkspaceBoardNarrative(deps.task.cwd, nextNarrative);
        const saved2 = deps.memory.readMarkdownFile(relPath);
        deps.router.notifyExternalChange("runtime-write");
        return {
          written: true,
          relPath,
          ...saved2 ? { absPath: saved2.absPath, updatedAt: saved2.updatedAt } : {},
          boardHeaderProjected: true
        };
      }
      const saved = deps.memory.writeRuntimeMarkdown(resolved.relPath, content, { mode, section });
      deps.router.notifyExternalChange("runtime-write");
      return { written: true, ...saved };
    }
  );
  const memoryProposeTool = jsonTool(
    "autopilot_memory_propose",
    "Propose a durable fact, rule, profile, or knowledge update into inbox/pending/ for explicit user approval into long_term/ (never mutates long_term/ directly).",
    {
      type: "object",
      properties: {
        content: { type: "string", description: "Concise durable fact, preference, rule, or project profile to propose." },
        suggestedTarget: {
          type: "string",
          description: 'Target long_term/ .md path (e.g. "long_term/global/user_profile.md", "long_term/workspaces/<ws>/rules.md", or Worker shortcuts "rules.md" / "profile.md" / "knowledge/<topic>.md").'
        },
        suggestedSection: {
          type: "string",
          description: 'Optional Markdown heading inside target file (e.g. "## \u7F13\u5B58\u7B56\u7565").'
        },
        action: {
          type: "string",
          enum: ["append", "replace_section", "new_file"],
          description: 'Proposed edit action (default "append"; prefer "replace_section" when updating an existing rule).'
        },
        evidence: {
          type: "string",
          description: "Short factual quote/provenance proving why this deserves long-term retention."
        },
        suggestedLayer: {
          type: "string",
          enum: ["master", "all-projects", "project"],
          description: "Optional fallback layer hint when suggestedTarget is omitted."
        },
        projectCwd: { type: "string", description: 'Optional workspace directory when suggestedLayer is "project".' },
        reason: { type: "string", description: "Optional short provenance/source label." }
      },
      required: ["content"]
    },
    async (args) => {
      const content = asString(args.content, "content");
      const rawLayer = asOptionalString(args.suggestedLayer);
      const suggestedLayer = rawLayer === "master" || rawLayer === "all-projects" || rawLayer === "project" ? rawLayer : deps.task?.cwd ? "project" : deps.role === "master" ? "master" : "all-projects";
      const suggestedProject = asOptionalString(args.projectCwd) ?? deps.task?.cwd;
      const suggestedTarget = normalizeSuggestedTarget(asOptionalString(args.suggestedTarget), workerWsKey);
      const suggestedSection = asOptionalString(args.suggestedSection);
      const rawAction = asOptionalString(args.action);
      const action = rawAction === "append" || rawAction === "replace_section" || rawAction === "new_file" ? rawAction : void 0;
      const evidence = asOptionalString(args.evidence);
      const reason = asOptionalString(args.reason);
      const source = reason ?? (deps.role === "distill" ? "\u6765\u81EA\u65C1\u8DEF\u6A21\u578B\u81EA\u52A8\u63D0\u70BC" : deps.task ? `\u6765\u81EA\u5B50\u4EFB\u52A1\u300C${deps.task.title}\u300D\u63D0\u8BAE` : "\u6765\u81EA\u603B\u7BA1\u52A9\u7406\u63D0\u8BAE");
      const { candidate, card, deduplicated } = deps.memory.proposeCandidate({
        content,
        source,
        suggestedLayer,
        suggestedProject,
        suggestedTarget,
        suggestedSection,
        action,
        evidence
      });
      deps.router.notifyExternalChange("memory-candidate");
      return {
        queuedInCandidates: true,
        deduplicated,
        candidate,
        ...card ? { card } : {}
      };
    }
  );
  if (deps.role === "distill") {
    return [memoryFindTool, memoryProposeTool];
  }
  const memoryTools = [memoryFindTool, runtimeWriteTool, memoryProposeTool];
  if (deps.role === "worker") {
    const workerTools = [];
    if (deps.task) {
      const taskId = deps.task.id;
      workerTools.push(
        jsonTool(
          "autopilot_report",
          "Report structured task progress, completion, deliverables, or user decision options directly to the shared Kanban card.",
          {
            type: "object",
            properties: {
              status: {
                type: "string",
                enum: ["done", "blocked", "need_input", "progress"],
                description: '"done" / "blocked" / "need_input" move card to Needs You; "progress" updates summary while still running.'
              },
              summary: { type: "string", description: "Concise 1-3 sentence outcome or status summary for the card." },
              ask: { type: "string", description: "Optional short question if user decision is needed." },
              options: {
                type: "array",
                items: { type: "string" },
                description: "Optional 2-4 clickable decision labels rendered directly as buttons on the Kanban card."
              },
              deliverables: {
                type: "array",
                items: { type: "string" },
                description: "Optional relative file paths produced or modified."
              }
            },
            required: ["status", "summary"]
          },
          async (args) => {
            const rawStatus = asString(args.status, "status");
            const status = rawStatus === "done" || rawStatus === "blocked" || rawStatus === "need_input" || rawStatus === "progress" ? rawStatus : "need_input";
            const updated = deps.router.recordWorkerReport(taskId, {
              status,
              summary: asString(args.summary, "summary"),
              ask: asOptionalString(args.ask),
              options: asOptionalStringArray(args.options),
              deliverables: asOptionalStringArray(args.deliverables)
            });
            return { recorded: true, task: updated };
          }
        )
      );
    }
    return [...workerTools, ...memoryTools];
  }
  const masterTools = [
    jsonTool(
      "autopilot_context_sync",
      "KV-safe runtime dashboard sync for Master: returns Full Snapshot (initial / after compaction / turn or time threshold / forceFull) or compact Hash Delta / unchanged status at message tail without mutating frozen systemPrompt.",
      {
        type: "object",
        properties: {
          sinceHash: {
            type: "string",
            description: "Optional combinedHash from the previous sync to check for incremental delta."
          },
          forceFull: {
            type: "boolean",
            description: "Set true to force a Full Snapshot (e.g. right after context compaction)."
          }
        }
      },
      async (args) => {
        const res = deps.router.syncMasterContext({
          sinceHash: asOptionalString(args.sinceHash),
          forceFull: args.forceFull === true,
          countAsUserTurn: false
        });
        return {
          mode: res.mode,
          reason: res.reason,
          unchanged: res.unchanged,
          combinedHash: res.combinedHash,
          nowIso: res.nowIso,
          freezeEpoch: res.freezeEpoch,
          userTurnsSinceFullSnapshot: res.userTurnsSinceFullSnapshot,
          ...res.text ? { context: res.text } : {}
        };
      }
    ),
    taskListTool,
    workspaceListTool,
    jsonTool(
      "autopilot_task_create",
      "Create a tracked task with its own isolated DSH session, honoring explicit or verbal model/cwd/skills/priority overrides. When the user does not specify cwd, select the best matching workspace path from the workspace list.",
      {
        type: "object",
        properties: {
          title: { type: "string", description: "Short human-readable task/session title." },
          prompt: { type: "string", description: "Initial instruction for the isolated worker session." },
          description: { type: "string", description: "Optional detailed Markdown background/acceptance notes." },
          cwd: { type: "string", description: "Working directory for the worker session (auto-choose from workspace list if user did not specify)." },
          deadline: { type: "string", description: "Optional ISO-8601 deadline." },
          nextNudgeAt: { type: "string", description: "Optional ISO-8601 one-shot follow-up or snooze time." },
          snoozeAction: {
            type: "string",
            enum: ["notify", "wake_worker"],
            description: 'When startMode is "later", whether due time surfaces to Kanban ("notify") or auto-wakes the worker ("wake_worker").'
          },
          priority: { type: "number", description: "Optional numeric priority (0=normal, 1=high, 2=urgent)." },
          model: {
            type: "string",
            description: 'Optional model override (e.g. "deepseek-official/deepseek-reasoner" or "deepseek-reasoner").'
          },
          reasoningEffort: { type: "string", description: "Optional reasoning effort when model is specified." },
          skills: {
            type: "array",
            items: { type: "string" },
            description: "Optional skill names to emphasize for this task."
          },
          startMode: {
            type: "string",
            enum: ["running", "later", "triage"],
            description: 'Default "running" dispatches immediately; "later" puts into Scheduled/Paused; "triage" puts rough ideas into Triage without starting a worker yet.'
          }
        },
        required: ["title", "prompt"]
      },
      async (args) => {
        let modelSpec;
        const rawModel = asOptionalString(args.model);
        if (rawModel) {
          modelSpec = await deps.router.resolveModelSpec(rawModel);
          const effort = asOptionalString(args.reasoningEffort);
          if (modelSpec && effort) modelSpec = { ...modelSpec, reasoningEffort: effort };
        }
        const startMode = args.startMode === "triage" ? "triage" : args.startMode === "later" ? "later" : "running";
        const snoozeAction = args.snoozeAction === "wake_worker" ? "wake_worker" : args.snoozeAction === "notify" ? "notify" : void 0;
        const task = await deps.router.createTask({
          title: asString(args.title, "title"),
          prompt: asString(args.prompt, "prompt"),
          description: asOptionalString(args.description),
          cwd: asOptionalString(args.cwd),
          deadline: asOptionalString(args.deadline),
          nextNudgeAt: asOptionalString(args.nextNudgeAt),
          snoozeAction,
          priority: typeof args.priority === "number" && Number.isFinite(args.priority) ? args.priority : void 0,
          model: modelSpec,
          skills: asOptionalStringArray(args.skills),
          startMode
        });
        return { task };
      }
    ),
    jsonTool(
      "autopilot_task_send",
      "Route a follow-up message or new material to an existing task worker session.",
      {
        type: "object",
        properties: {
          taskId: { type: "string", description: "Target task ID." },
          text: { type: "string", description: "Instruction or update to send." },
          mode: { type: "string", enum: ["queue", "steer"], description: 'Delivery mode (default "queue").' }
        },
        required: ["taskId", "text"]
      },
      async (args) => {
        const task = await deps.router.sendToTask(
          asString(args.taskId, "taskId"),
          asString(args.text, "text"),
          args.mode === "steer" ? "steer" : "queue"
        );
        return { task };
      }
    ),
    jsonTool(
      "autopilot_task_update",
      "Update task status, description, priority, model, skills, deadline, follow-up alarm, snoozeAction, or summary directly (0 worker tokens).",
      {
        type: "object",
        properties: {
          taskId: { type: "string" },
          status: { type: "string", enum: ["triage", "active", "waiting_user", "done", "paused"] },
          description: { type: "string" },
          priority: { type: "number" },
          model: { type: "string" },
          reasoningEffort: { type: "string" },
          skills: { type: "array", items: { type: "string" } },
          deadline: { type: "string" },
          nextNudgeAt: { type: "string" },
          snoozeAction: { type: "string", enum: ["notify", "wake_worker"] },
          summary: { type: "string" }
        },
        required: ["taskId"]
      },
      async (args) => {
        const taskId = asString(args.taskId, "taskId");
        const patch = {};
        if (typeof args.status === "string") patch.status = args.status;
        if (typeof args.description === "string") patch.description = args.description.trim();
        if (typeof args.priority === "number" && Number.isFinite(args.priority)) patch.priority = args.priority;
        if (typeof args.deadline === "string") patch.deadline = args.deadline;
        if (typeof args.nextNudgeAt === "string") patch.nextNudgeAt = args.nextNudgeAt;
        if (args.snoozeAction === "notify" || args.snoozeAction === "wake_worker") {
          patch.snoozeAction = args.snoozeAction;
        }
        if (typeof args.summary === "string") patch.summary = args.summary;
        const skills = asOptionalStringArray(args.skills);
        if (skills !== void 0) patch.skills = skills;
        const rawModel = asOptionalString(args.model);
        if (rawModel) {
          const spec = await deps.router.resolveModelSpec(rawModel);
          const effort = asOptionalString(args.reasoningEffort);
          if (spec) patch.model = effort ? { ...spec, reasoningEffort: effort } : spec;
        }
        const updated = await deps.router.updateTaskFields(taskId, patch);
        return { task: updated };
      }
    ),
    taskReadTool,
    jsonTool(
      "autopilot_notify_user",
      "Outbox primitive (optional mobile webhook): only active when mobile notify is configured.",
      {
        type: "object",
        properties: {
          title: { type: "string", description: "Short notification title." },
          body: { type: "string", description: "Concise actionable body (1-2 sentences)." },
          sessionId: { type: "string", description: "Optional session ID to deep-link (defaults to Master)." },
          urgent: { type: "boolean", description: "Set true only to bypass quietHours for truly urgent alerts." }
        },
        required: ["title", "body"]
      },
      async (args) => {
        const title = asString(args.title, "title");
        const body = asString(args.body, "body");
        const sessionId = asOptionalString(args.sessionId) ?? deps.router.masterSessionId;
        const urgent = args.urgent === true;
        if (!urgent && isQuietTime(deps.now(), deps.quietHours)) {
          return { sent: false, reason: "quiet-hours" };
        }
        return sendPhoneNotification(deps.notify, { title, body, sessionId }, deps.fetchImpl);
      }
    )
  ];
  return [...masterTools, ...memoryTools];
}

// src/index.ts
var name = "dsh-autopilot";
var inject = ["agents", "sessionController", "workspaceRegistry"];
function expandHome(inputPath) {
  if (inputPath === "~") return homedir2();
  if (inputPath.startsWith("~/")) return resolve3(homedir2(), inputPath.slice(2));
  return resolve3(inputPath);
}
function createAutopilot(ctx, config) {
  const now = config.now ?? (() => /* @__PURE__ */ new Date());
  const fetchImpl = config.fetchImpl ?? fetch;
  const stateDir = expandHome(config.stateDir || "~/.dsh/autopilot");
  const masterCwd = expandHome(config.masterCwd || stateDir);
  const defaultCwd = expandHome(config.defaultCwd || process.cwd());
  const masterSessionId = config.masterSessionId ?? "autopilot-master";
  const masterTitle = config.masterTitle ?? "\u603B\u7BA1\u52A9\u7406 (Autopilot)";
  const store = new AutopilotStore(stateDir);
  const inbox = new EventInbox(stateDir, now);
  const memory = new MemoryManager(store, config.memoryDistiller, fetchImpl, now);
  const telemetry = new MasterTelemetry(stateDir, now);
  const router = new SessionRouter({
    ctx,
    store,
    inbox,
    memory,
    telemetry,
    contextSync: config.contextSync,
    triageModel: config.triageModel,
    memoryModel: config.memoryModel,
    triageEnabled: config.triageEnabled,
    masterSessionId,
    masterTitle,
    masterCwd,
    defaultCwd,
    wakeMasterOnWorkerDone: config.wakeMasterOnWorkerDone,
    now,
    toolsFor: (role, task, sessionId) => buildAutopilotTools({
      role,
      task,
      triageSessionId: role === "triage" ? sessionId : void 0,
      store,
      router,
      memory,
      notify: config.notify,
      quietHours: config.quietHours,
      now,
      fetchImpl
    })
  });
  const heartbeat = new HeartbeatEngine({
    store,
    inbox,
    router,
    intervalMinutes: config.heartbeatMinutes ?? 15,
    cooldownMinutes: config.defaultNudgeCooldownMinutes ?? 240,
    quietHours: config.quietHours,
    schedules: config.schedules,
    notify: config.notify,
    forcePhonePushOnFollowup: config.forcePhonePushOnFollowup ?? false,
    now,
    fetchImpl,
    onError: (error) => ctx.logger?.warn?.("[dsh-autopilot] heartbeat tick failed:", error)
  });
  const bridge = new AutopilotBridge({
    ctx,
    store,
    inbox,
    memory,
    router,
    heartbeat,
    now,
    // Resolve `connection` dynamically per request so late-mounted browser auth is never bypassed.
    getConnection: () => ctx.get?.("connection")
  });
  const extraDisposers = [];
  if (typeof ctx.inject === "function") {
    ctx.inject(["webServer"], (webCtx) => {
      if (!webCtx.webServer) return;
      const register = () => webCtx.webServer.register({
        kind: "prefix",
        path: "/api/autopilot",
        handler: (req, res) => bridge.handleHttp(req, res)
      });
      if (typeof webCtx.effect === "function") {
        webCtx.effect(register, "dsh-autopilot.webRoutes()");
      } else {
        extraDisposers.push(register());
      }
    });
  } else if (ctx.webServer) {
    extraDisposers.push(
      ctx.webServer.register({
        kind: "prefix",
        path: "/api/autopilot",
        handler: (req, res) => bridge.handleHttp(req, res)
      })
    );
  }
  if (typeof ctx.on === "function") {
    extraDisposers.push(
      ctx.on("schedule/changed", () => {
        router.notifyExternalChange("schedule-changed");
      })
    );
  }
  router.install();
  heartbeat.start();
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const d of extraDisposers.splice(0).reverse()) {
      try {
        d();
      } catch {
      }
    }
    bridge.dispose();
    heartbeat.stop();
    router.dispose();
  };
  if (typeof ctx.effect === "function") {
    ctx.effect(() => () => dispose(), "dsh-autopilot.dispose()");
  } else {
    ctx.on("dispose", dispose);
  }
  return { store, inbox, memory, telemetry, router, heartbeat, bridge, dispose };
}
function apply(ctx, config = { stateDir: "~/.dsh/autopilot" }) {
  const autopilot = createAutopilot(ctx, config);
  let disposed = false;
  const markDisposed = () => {
    disposed = true;
  };
  if (typeof ctx.effect === "function") {
    ctx.effect(() => markDisposed, "dsh-autopilot.startupGuard()");
  } else {
    ctx.on("dispose", markDisposed);
  }
  const loader = ctx.get?.("loader");
  const settled = loader?.await ? loader.await() : Promise.resolve();
  void settled.then(async () => {
    if (disposed) return;
    const isLive = Boolean(ctx.agents.get(autopilot.router.masterSessionId));
    const persistence = ctx.get?.("sessionPersistence");
    const isPersisted = isLive || Boolean(await persistence?.stat?.(autopilot.router.masterSessionId).catch(() => void 0));
    if (!isPersisted) {
      await autopilot.router.ensureMaster();
    }
  }).catch((error) => {
    ctx.logger?.warn?.("[dsh-autopilot] failed to initialize master session on startup:", error);
  });
}
export {
  AutopilotBridge,
  AutopilotStore,
  DEFAULT_BUNDLED_SKILL_NAME,
  DEFAULT_ENABLED_SKILLS,
  DISTILL_SESSION_PREFIX,
  DualMemoryStore,
  EventInbox,
  FileMemoCache,
  HeartbeatEngine,
  MEMORY_SOFT_PRIOR_DISCLAIMER,
  MasterContextSync,
  MasterTelemetry,
  MemoryManager,
  SessionRouter,
  TRIAGE_SESSION_PREFIX,
  TriageCoordinator,
  apply,
  atomicWriteFile,
  buildDistillPrompt,
  buildMasterPrompt,
  buildTriagePrompt,
  buildWorkerPrompt,
  buildWorkspaceProfileProposalPrompt,
  checkRequestTrust,
  compileMasterContext,
  createAutopilot,
  extractSessionDiagnostics,
  extractTurns,
  formatInboxBatch,
  formatTriageEscalation,
  inject,
  isDistillSessionId,
  isQuietTime,
  isTriageSessionId,
  listBundledSkills,
  name,
  normalizeProjectCwd,
  parseFallbackTriageVerdict,
  projectBoardMetadata,
  projectKeyForCwd,
  projectTaskView,
  renderBundledSkillsBlock,
  sendPhoneNotification,
  validateBoardFrontmatter,
  withFileLock
};
