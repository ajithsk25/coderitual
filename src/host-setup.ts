import { createHash, randomUUID } from 'node:crypto';
import { link, mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'smol-toml';
import { parseDocument } from 'yaml';
import { localEntry } from './core/mutations.js';
import { CoreError, hasCode, readWorkspaceFile } from './core/workspace.js';
import type { Agent } from './skill-installation.js';

export const AGENT_SKILLS = ['code-review', 'security-review', 'release-readiness', 'git-workflow'] as const;
const roles = ['coderitual-review', 'coderitual-release'] as const;
const statePath = '.coderitual/setup.json';
const hostMcp = { codex: '.codex/config.toml', 'claude-code': '.mcp.json' } as const;
const marker = '\n# CodeRitual-managed MCP entry\n';
const clients = ['codex', 'claude-code'] as const;

interface Launcher {
  command: string;
  args: string[];
}

interface ManagedMcp {
  launcher: Launcher;
  created: boolean;
  hadContainer: boolean;
}

interface SetupState {
  agents: Record<string, string>;
  mcp: Partial<Record<Agent, ManagedMcp>>;
}

interface Edit {
  path: string;
  before: string | undefined;
  after: string | undefined;
  record: (state: SetupState) => void;
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function rolePath(agent: Agent, role: (typeof roles)[number]): string {
  return agent === 'codex' ? '.codex/agents/' + role + '.toml' : '.claude/agents/' + role + '.md';
}

function hash(content: string): string {
  return createHash('sha256').update(content).digest('hex');
}

async function safePath(root: string, path: string, createParents = false): Promise<string> {
  const components = path.split('/');
  let parent = root;
  for (const component of components.slice(0, -1)) {
    parent = join(parent, component);
    const entry = await localEntry(parent);
    if (entry && !entry.isDirectory()) throw new CoreError('unsafe-path', 'Expected a local project directory.');
    if (!entry && createParents) {
      await mkdir(parent).catch((error: unknown) => { if (!hasCode(error, 'EEXIST')) throw error; });
      if (!(await localEntry(parent))?.isDirectory()) {
        throw new CoreError('unsafe-path', 'Project directory changed during setup.');
      }
    }
  }
  const target = join(root, path);
  const entry = await localEntry(target);
  if (entry && !entry.isFile()) throw new CoreError('unsafe-path', 'Expected a regular project file.');
  return target;
}

async function source(root: string, path: string): Promise<string | undefined> {
  const target = await safePath(root, path);
  if (!await localEntry(target)) return undefined;
  return await readWorkspaceFile(root, path);
}

async function apply(root: string, path: string, before: string | undefined, after: string | undefined): Promise<void> {
  if (before === after) return;
  if (await source(root, path) !== before) throw new CoreError('file-changed', 'A project file changed during setup.');
  const target = await safePath(root, path, after !== undefined);
  if (after === undefined) {
    await unlink(target);
    return;
  }
  const temporary = join(dirname(target), '.coderitual-' + randomUUID() + '.tmp');
  const original = await localEntry(target);
  const handle = await open(temporary, 'wx', original ? original.mode & 0o777 : 0o600);
  try {
    try { await handle.writeFile(after, 'utf8'); } finally { await handle.close(); }
    if (await source(root, path) !== before) throw new CoreError('file-changed', 'A project file changed during setup.');
    // Linking a new file refuses a destination created by another process in the meantime.
    if (before === undefined) await link(temporary, target);
    else await rename(temporary, target);
  } finally {
    await unlink(temporary).catch((error: unknown) => { if (!hasCode(error, 'ENOENT')) throw error; });
  }
}

async function readState(root: string): Promise<{ state: SetupState; before: string | undefined }> {
  const before = await source(root, statePath);
  if (before === undefined) return { state: { agents: {}, mcp: {} }, before };
  try {
    const json = record(JSON.parse(before));
    const agents = record(json?.agents);
    const mcp = record(json?.mcp);
    if (json?.version !== 1 || !agents || !mcp) throw new Error();
    const state: SetupState = { agents: {}, mcp: {} };
    for (const [path, digest] of Object.entries(agents)) {
      if (!clients.some((agent) => roles.some((role) => rolePath(agent, role) === path)) ||
          typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) throw new Error();
      state.agents[path] = digest;
    }
    for (const [agent, raw] of Object.entries(mcp)) {
      const value = record(raw);
      const launcher = record(value?.launcher);
      if ((agent !== 'codex' && agent !== 'claude-code') || typeof value?.created !== 'boolean' || typeof value.hadContainer !== 'boolean' ||
          typeof launcher?.command !== 'string' || !Array.isArray(launcher.args) ||
          launcher.args.length !== 3 || !launcher.args.every((arg) => typeof arg === 'string') ||
          launcher.args[1] !== '--project') throw new Error();
      state.mcp[agent] = { launcher: { command: launcher.command, args: launcher.args }, created: value.created, hadContainer: value.hadContainer };
    }
    return { state, before };
  } catch {
    throw new CoreError('invalid-setup-state', 'Read-only inspection could not validate .coderitual/setup.json.');
  }
}

function tomlBlock(launcher: Launcher): string {
  return marker + '[mcp_servers.coderitual]\ncommand = ' + JSON.stringify(launcher.command) +
    '\nargs = ' + JSON.stringify(launcher.args) + '\n';
}

function hostObject(before: string | undefined, agent: Agent): Record<string, unknown> {
  if (before === undefined) return {};
  try {
    if (agent === 'claude-code' && parseDocument(before, { uniqueKeys: true }).errors.length) {
      throw new Error();
    }
    const content: unknown = agent === 'codex' ? parse(before) : JSON.parse(before);
    const object = record(content);
    if (object) return object;
  } catch { /* Keep source and parser details out of diagnostics. */ }
  throw new CoreError('invalid-host-config', 'Unable to parse the existing host MCP configuration.');
}

function serverEntries(host: Record<string, unknown>, agent: Agent): Record<string, unknown> {
  const servers = host[agent === 'codex' ? 'mcp_servers' : 'mcpServers'];
  if (servers === undefined) return {};
  const entries = record(servers);
  if (entries) return entries;
  throw new CoreError('invalid-host-config', 'The host MCP server settings must be a mapping.');
}

function sameLauncher(value: unknown, launcher: Launcher, agent: Agent): boolean {
  const item = record(value);
  if (!item || item.command !== launcher.command || !Array.isArray(item.args) ||
      item.args.length !== launcher.args.length || !item.args.every((arg, index) => arg === launcher.args[index])) {
    return false;
  }
  const keys = Object.keys(item).sort().join(',');
  return agent === 'codex' ? keys === 'args,command'
    : keys === 'args,command,type' && item.type === 'stdio';
}

async function planMcp(root: string, agent: Agent, state: SetupState, remove: boolean): Promise<Edit | undefined> {
  const path = hostMcp[agent];
  const prior = state.mcp[agent];
  if (remove && !prior) return undefined;
  const before = await source(root, path);
  const host = hostObject(before, agent);
  const servers = serverEntries(host, agent);
  const existing = servers.coderitual;
  const launcher = {
    command: process.execPath,
    args: [fileURLToPath(new URL('./mcp.js', import.meta.url)), '--project', root],
  };

  // Only a tracked, unchanged entry belongs to this installer. Re-running init may refresh a moved runtime path.
  if (existing !== undefined && (!prior || !sameLauncher(existing, prior.launcher, agent))) {
    if (remove) return undefined;
    throw new CoreError('host-config-conflict', 'A user-managed coderitual MCP entry already exists.');
  }
  if (!remove && existing !== undefined && sameLauncher(existing, launcher, agent)) return undefined;
  let after: string | undefined;
  if (agent === 'codex') {
    const previousBlock = prior && existing !== undefined ? tomlBlock(prior.launcher) : '';
    if (previousBlock && !before?.includes(previousBlock)) {
      if (remove) return undefined;
      throw new CoreError('host-config-conflict', 'The managed Codex MCP block was edited.');
    }
    const clean = previousBlock ? before?.replace(previousBlock, '') : before;
    after = remove ? clean : (clean ?? '') + tomlBlock(launcher);
    if (remove && prior?.created && !after?.trim()) after = undefined;
    if (after !== undefined) hostObject(after, agent);
  } else {
    const next = { ...servers };
    if (remove) delete next.coderitual;
    else next.coderitual = { type: 'stdio', ...launcher };
    if (remove && !Object.keys(next).length && !prior?.hadContainer) delete host.mcpServers;
    else host.mcpServers = next;
    after = remove && prior?.created && !Object.keys(host).length
      ? undefined : JSON.stringify(host, null, 2) + '\n';
  }
  return {
    path, before, after,
    record: (stateToSave) => {
      if (remove) delete stateToSave.mcp[agent];
      else stateToSave.mcp[agent] = {
        launcher,
        created: prior?.created ?? before === undefined,
        hadContainer: prior?.hadContainer ?? Object.hasOwn(hostObject(before, agent), 'mcpServers'),
      };
    },
  };
}

async function planAgents(root: string, agent: Agent, state: SetupState, remove: boolean): Promise<Edit[]> {
  const edits: Edit[] = [];
  for (const role of roles) {
    const path = rolePath(agent, role);
    const oldHash = state.agents[path];
    if (remove && !oldHash) continue;
    const before = await source(root, path);
    if (before !== undefined && (!oldHash || oldHash !== hash(before))) {
      if (remove) continue;
      throw new CoreError('agent-conflict', 'An existing role template is owned or modified by the project.');
    }
    const filename = role + (agent === 'codex' ? '.toml' : '.md');
    const after = remove ? undefined : await readFile(new URL('../examples/agents/' + agent + '/' + filename, import.meta.url), 'utf8');
    edits.push({
      path, before, after,
      record: (stateToSave) => {
        if (after === undefined) delete stateToSave.agents[path];
        else stateToSave.agents[path] = hash(after);
      },
    });
  }
  return edits;
}

/** Plan optional host additions and verify all destinations before modifying the project. */
export async function planHostSetup(root: string, hosts: readonly Agent[], agents: boolean, mcp: boolean) {
  const { state, before } = await readState(root);
  const edits: Edit[] = [];
  for (const host of hosts) {
    if (agents) edits.push(...await planAgents(root, host, state, false));
    const mcpEdit = mcp ? await planMcp(root, host, state, false) : undefined;
    if (mcpEdit) edits.push(mcpEdit);
  }
  return async (): Promise<void> => saveEdits(root, state, before, edits);
}

async function saveEdits(root: string, state: SetupState, before: string | undefined, edits: Edit[]): Promise<void> {
  let previous = before;
  for (const edit of edits) {
    await apply(root, edit.path, edit.before, edit.after);
    edit.record(state);
    const hasAssets = Object.keys(state.agents).length || Object.keys(state.mcp).length;
    const next = hasAssets ? JSON.stringify({ version: 1, ...state }, null, 2) + '\n' : undefined;
    await apply(root, statePath, previous, next);
    previous = next;
  }
}

/** Remove unchanged managed host additions; preserve files and entries now owned by the user. */
export async function uninstallHostSetup(root: string): Promise<void> {
  const { state, before } = await readState(root);
  const edits: Edit[] = [];
  for (const agent of clients) {
    edits.push(...await planAgents(root, agent, state, true));
    const mcp = await planMcp(root, agent, state, true);
    if (mcp) edits.push(mcp);
  }
  await saveEdits(root, state, before, edits);
}

/** Report only ownership and launch availability; omit configuration and path values. */
export async function hostSetupStatus(root: string) {
  const { state } = await readState(root);
  const agents = await Promise.all(Object.entries(state.agents).map(async ([path, digest]) => {
    const current = await source(root, path);
    return { path, status: current === undefined ? 'missing' : hash(current) === digest ? 'managed' : 'modified' };
  }));
  const mcp = await Promise.all(clients.map(async (agent) => {
    const managed = state.mcp[agent];
    if (!managed) return { agent, status: 'unmanaged' };
    const host = hostObject(await source(root, hostMcp[agent]), agent);
    const entry = serverEntries(host, agent).coderitual;
    if (!sameLauncher(entry, managed.launcher, agent)) return { agent, status: entry ? 'modified' : 'missing' };
    const launcherPath = managed.launcher.args[0];
    const available = launcherPath ? await localEntry(launcherPath).catch(() => undefined) : undefined;
    return { agent, status: available?.isFile() ? 'managed' : 'runtime-missing' };
  }));
  return { agents, mcp };
}
