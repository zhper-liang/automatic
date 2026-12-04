#!/usr/bin/env node
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { AutopilotStore, EventInbox, MemoryManager } from '../lib/index.js';

function expandHome(inputPath) {
  if (!inputPath || inputPath === '~') return homedir();
  if (inputPath.startsWith('~/')) return resolve(homedir(), inputPath.slice(2));
  return resolve(inputPath);
}

const USAGE = `Usage:
  autopilot-push --title <title> [--body <text>] [--key <dedupeKey>] [--task <id>] [--session <id>]
  autopilot-push --candidate <text> [--layer master|all-projects|project] [--project <cwd>] [--source <text>]

Options:
  --state-dir <dir>   Local autopilot data directory (default: ~/.dsh/autopilot)
  --url <baseUrl>     Optional running DSH base URL (e.g. http://127.0.0.1:3000) to deliver immediately via HTTP
  --cookie <cookie>   Optional Cookie header when posting to an authenticated --url
  --no-drain          When posting to --url /api/autopilot/inbox, enqueue without waking Master immediately
  -h, --help          Show this help
`;

const { values } = parseArgs({
  args: process.argv.slice(2),
  options: {
    title: { type: 'string' },
    body: { type: 'string' },
    key: { type: 'string' },
    task: { type: 'string' },
    session: { type: 'string' },
    candidate: { type: 'string' },
    layer: { type: 'string' },
    project: { type: 'string' },
    source: { type: 'string' },
    'state-dir': { type: 'string' },
    url: { type: 'string' },
    cookie: { type: 'string' },
    'no-drain': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
  strict: true,
});

if (values.help) {
  console.log(USAGE);
  process.exit(0);
}

const candidateText = values.candidate?.trim();
const titleText = values.title?.trim();

if (!candidateText && !titleText) {
  console.error('Error: pass either --title <text> or --candidate <text>.\n\n' + USAGE);
  process.exit(1);
}

const stateDir = expandHome(values['state-dir'] || '~/.dsh/autopilot');
const baseUrl = values.url?.replace(/\/+$/, '');

async function postHttp(path, payload) {
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (values.cookie) headers.Cookie = values.cookie;
  const res = await fetch(`${baseUrl}/api/autopilot${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return JSON.parse(text);
}

if (candidateText) {
  const suggestedLayer =
    values.layer === 'master' || values.layer === 'all-projects' || values.layer === 'project'
      ? values.layer
      : values.project
        ? 'project'
        : 'all-projects';
  const source = values.source?.trim() || '外部 CLI 投递';
  const suggestedProject = values.project?.trim() || undefined;

  if (baseUrl) {
    const out = await postHttp('/memory/candidates', {
      content: candidateText,
      source,
      suggestedLayer,
      ...(suggestedProject ? { suggestedProject } : {}),
    });
    console.log(JSON.stringify(out, null, 2));
  } else {
    const store = new AutopilotStore(stateDir);
    const out = new MemoryManager(store).proposeCandidate({
      content: candidateText,
      source,
      suggestedLayer,
      suggestedProject,
    });
    console.log(JSON.stringify(out, null, 2));
  }
  process.exit(0);
}

const dedupeKey = values.key?.trim() || `cli:${titleText}:${Date.now()}`;
const bodyText = values.body?.trim() || titleText;

if (baseUrl) {
  const out = await postHttp('/inbox', {
    title: titleText,
    body: bodyText,
    dedupeKey,
    ...(values.task ? { taskId: values.task } : {}),
    ...(values.session ? { sessionId: values.session } : {}),
    drain: !values['no-drain'],
  });
  console.log(JSON.stringify(out, null, 2));
} else {
  const inbox = new EventInbox(stateDir);
  const out = inbox.enqueue({
    dedupeKey,
    kind: 'external',
    title: titleText,
    body: bodyText,
    ...(values.task ? { taskId: values.task } : {}),
    ...(values.session ? { sessionId: values.session } : {}),
  });
  console.log(JSON.stringify(out, null, 2));
}
