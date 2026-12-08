import { readdir, readFile } from 'node:fs/promises';
import { isAbsolute, join, resolve, sep } from 'node:path';
import { getSupportedAgents, installSkills as upstreamInstall, listSkills, removeSkills } from 'skills';
import type { InstalledSkillInfo } from 'skills';
import { isPublicSkill } from './core/catalog.js';

import type { PublicSkill } from './core/catalog.js';
import { localEntry, withMutationLock } from './core/mutations.js';
import { CoreError, workspaceRoot } from './core/workspace.js';

export const CATALOG_SOURCE = 'https://github.com/ajithsk25/coderitual/tree/main/skills';
const catalogUrl = /^https:\/\/github\.com\/ajithsk25\/coderitual\/tree\/[A-Za-z0-9][A-Za-z0-9._-]*\/skills$/;
export type Agent = 'codex' | 'claude-code';

/** Accept the public scoped catalog or an explicitly selected absolute local catalog directory. */
export async function catalogSource(input: string): Promise<string> {
  if (catalogUrl.test(input)) return input;
  if (isAbsolute(input)) return await workspaceRoot(input);
  throw new CoreError('invalid-source', 'Choose a scoped CodeRitual URL or an absolute local catalog directory.');
}

async function assertDestinations(root: string, names: readonly PublicSkill[], targetAgent?: Agent, allowExisting = false): Promise<void> {
  const lock = await localEntry(join(root, 'skills-lock.json'));
  if (lock && !lock.isFile()) throw new CoreError('unsafe-path', 'Expected skills-lock.json to be a regular file.');

  // The upstream remover also sees shared installs. Check every possible project destination before delegation.
  const targets = getSupportedAgents().filter((agent) =>
    !targetAgent || agent.id === (targetAgent === 'codex' ? 'universal' : targetAgent));
  const directories = new Set(targets.map((agent) => agent.projectSkillsDir).filter(Boolean));
  for (const directory of directories) {
    if (isAbsolute(directory)) throw new CoreError('unsafe-path', 'Unexpected absolute skill directory.');
    let parent = root;
    for (const component of directory.split(/[\\/]/).filter(Boolean)) {
      if (component === '.') continue;
      if (component === '..' || isAbsolute(component)) {
        throw new CoreError('unsafe-path', 'Unexpected upstream project skill directory.');
      }
      parent = join(parent, component);
      if (!parent.startsWith(root.endsWith(sep) ? root : root + sep)) {
        throw new CoreError('unsafe-path', 'Skill directory escapes the project.');
      }
      const entry = await localEntry(parent);
      if (entry && !entry.isDirectory()) throw new CoreError('unsafe-path', 'Expected a local skill directory.');
    }
    for (const name of names) {
      const entry = await localEntry(join(parent, name));
      if (entry && (!allowExisting || !entry.isDirectory())) {
        throw new CoreError('destination-exists', 'A target skill already exists or is not a regular directory.');
      }
    }
  }
}

function matchesSource(root: string, source: string, entry: InstalledSkillInfo): boolean {
  if (isAbsolute(source)) {
    return entry.lock?.sourceType === 'local' && typeof entry.source === 'string' &&
      resolve(root, entry.source) === source;
  }
  return entry.lock?.sourceType === 'github' && entry.source === 'ajithsk25/coderitual' &&
    entry.lock.ref === new URL(source).pathname.split('/')[4];
}

function installedFor(root: string, entry: InstalledSkillInfo, agent: Agent): boolean {
  const expected = join(root, agent === 'codex' ? '.agents' : '.claude', 'skills', entry.name);
  // Upstream may omit canonical readers when no assistant is installed on the machine.
  return (entry.status !== 'missing' && resolve(root, entry.path) === expected) ||
    entry.targets.some((target) => resolve(root, target.path) === expected);
}

async function sameCopy(left: string, right: string): Promise<boolean> {
  const entries = await readdir(left, { withFileTypes: true });
  if (entries.length !== (await readdir(right)).length) return false;
  for (const entry of entries) {
    const first = join(left, entry.name);
    const second = join(right, entry.name);
    const counterpart = await localEntry(second);
    if (entry.isDirectory() && counterpart?.isDirectory()) {
      if (!await sameCopy(first, second)) return false;
    } else if (!entry.isFile() || !counterpart?.isFile() ||
        !(await readFile(first)).equals(await readFile(second))) {
      return false;
    }
  }
  return true;
}

async function effectiveStatus(root: string, entry: InstalledSkillInfo): Promise<InstalledSkillInfo['status']> {
  if (entry.status !== 'tracked' || !isPublicSkill(entry.name)) return entry.status;
  const shared = join(root, '.agents', 'skills', entry.name);
  const claude = join(root, '.claude', 'skills', entry.name);
  // The upstream lock validates one canonical copy. Protect changes in the second layout too.
  if (await localEntry(shared) && await localEntry(claude) && !await sameCopy(shared, claude)) return 'modified';
  return entry.status;
}

/** Show project skill ownership and installed targets without exposing descriptions or path data. */
export async function projectSkillStatus(root: string, source: string) {
  await assertDestinations(root, [], undefined, true);
  const inventory = await listSkills({ cwd: root, scope: 'project' });
  return await Promise.all(inventory.skills.map(async (entry) => ({
    name: entry.name, status: await effectiveStatus(root, entry), managed: matchesSource(root, source, entry),
    agents: (['codex', 'claude-code'] as const).filter((agent) => installedFor(root, entry, agent)),
  })));
}

async function add(root: string, source: string, names: readonly PublicSkill[], agents: readonly Agent[]): Promise<void> {
  if (!names.length) return;
  const result = await upstreamInstall(source, {
    cwd: root, scope: 'project', skills: names, agents, mode: 'copy',
    telemetry: false, duplicates: 'error', symlinks: 'reject',
  });
  if (result.failed.length || names.some((name) => !result.installed.some((entry) => entry.skill === name))) {
    throw new CoreError('install-incomplete', 'The upstream install was incomplete. Inspect project skills before retrying.');
  }
}

/** Produce the pending install set. Compatible, unchanged existing copies are idempotent. */
export async function pendingSkills(root: string, source: string, names: readonly PublicSkill[], agent: Agent) {
  await assertDestinations(root, names, undefined, true);
  const inventory = await listSkills({ cwd: root, scope: 'project' });
  const pending: PublicSkill[] = [];
  for (const name of names) {
    const existing = inventory.skills.find((entry) => entry.name === name);
    if (!existing) {
      pending.push(name);
      continue;
    }
    if (!matchesSource(root, source, existing) || !['tracked', 'missing'].includes(await effectiveStatus(root, existing))) {
      throw new CoreError('destination-exists', 'A target skill belongs to another source or has local changes.');
    }
    if (!installedFor(root, existing, agent)) pending.push(name);
  }
  await assertDestinations(root, pending, agent);
  return pending;
}

/** Install selected catalog skills without replacing existing project copies. */
export async function installSkills(root: string, source: string, names: readonly PublicSkill[], agent: Agent): Promise<void> {
  await withMutationLock(root, '.coderitual-install.lock', async () => {
    await add(root, source, await pendingSkills(root, source, names, agent), [agent]);
  });
}

/** Refresh selected tracked copies from their original source, after protecting local modifications. */
export async function updateSkills(root: string, source: string, names: readonly PublicSkill[]): Promise<void> {
  await withMutationLock(root, '.coderitual-install.lock', async () => {
    await assertDestinations(root, names, undefined, true);
    const inventory = await listSkills({ cwd: root, scope: 'project' });
    const updates = await Promise.all(names.map(async (name) => {
      const entry = inventory.skills.find((item) => item.name === name);
      if (!entry || !matchesSource(root, source, entry)) {
        throw new CoreError('untracked-skill', 'No matching CodeRitual skill is tracked in this project.');
      }
      if (await effectiveStatus(root, entry) !== 'tracked') throw new CoreError('modified-skill', 'Preserving a modified or missing skill.');
      const agents = (['codex', 'claude-code'] as const).filter((agent) => installedFor(root, entry, agent));
      if (!agents.length) throw new CoreError('untracked-target', 'No supported target was found for the installed skill.');
      return { name, agents };
    }));
    for (const { name, agents } of updates) await add(root, source, [name], agents);
  });
}

/** Remove an unchanged tracked catalog skill. Modified and unrelated copies are preserved. */
export async function removeSkill(root: string, source: string, name: PublicSkill): Promise<void> {
  await withMutationLock(root, '.coderitual-install.lock', async () => {
    await assertDestinations(root, [name], undefined, true);
    const inventory = await listSkills({ cwd: root, scope: 'project' });
    const entry = inventory.skills.find((item) => item.name === name);
    if (!entry) return;
    if (!matchesSource(root, source, entry)) {
      throw new CoreError('untracked-skill', 'No matching CodeRitual skill is tracked in this project.');
    }
    if (await effectiveStatus(root, entry) === 'modified') throw new CoreError('modified-skill', 'Preserving a locally modified skill.');
    const result = await removeSkills([name], { cwd: root, scope: 'project', telemetry: false });
    if (result.failed.length || !result.removed.includes(name)) {
      throw new CoreError('remove-incomplete', 'The upstream removal was incomplete. Inspect project skills before retrying.');
    }
  });
}
