import { isAbsolute, join, resolve, sep } from 'node:path';
import { getSupportedAgents, installSkills as upstreamInstall, listSkills, removeSkills } from 'skills';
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

async function assertDestinations(root: string, names: readonly PublicSkill[], installAgent?: Agent): Promise<void> {
  const lock = await localEntry(join(root, 'skills-lock.json'));
  if (lock && !lock.isFile()) throw new CoreError('unsafe-path', 'Expected skills-lock.json to be a regular file.');

  // The upstream remover also sees shared installs. Check every possible project destination before delegation.
  const targets = getSupportedAgents().filter((agent) =>
    !installAgent || agent.id === installAgent || agent.id === 'universal');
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
      if (entry && (installAgent || !entry.isDirectory())) {
        throw new CoreError('destination-exists', 'A target skill already exists or is not a regular directory.');
      }
    }
  }
}

/** Install selected catalog skills without replacing existing project copies. */
export async function installSkills(root: string, source: string, names: readonly PublicSkill[], agent: Agent): Promise<void> {
  await withMutationLock(root, '.coderitual-install.lock', async () => {
    await assertDestinations(root, names, agent);
    const existing = await listSkills({ cwd: root, scope: 'project' });
    if (existing.skills.some((entry) => names.some((name) => name === entry.name))) {
      throw new CoreError('destination-exists', 'A target skill already has a project install or lock entry.');
    }
    const result = await upstreamInstall(source, {
      cwd: root, scope: 'project', skills: names, agents: [agent], mode: 'copy',
      telemetry: false, duplicates: 'error', symlinks: 'reject',
    });
    if (result.failed.length || names.some((name) => !result.installed.some((entry) => entry.skill === name))) {
      throw new CoreError('install-incomplete', 'The upstream install was incomplete. Inspect project skills before retrying.');
    }
  });
}

/** Remove an unchanged tracked catalog skill. Modified and unrelated copies are preserved. */
export async function removeSkill(root: string, source: string, name: PublicSkill): Promise<void> {
  await withMutationLock(root, '.coderitual-install.lock', async () => {
    await assertDestinations(root, [name]);
    const inventory = await listSkills({ cwd: root, scope: 'project' });
    const entry = inventory.skills.find((item) => item.name === name);
    const matching = entry && (isAbsolute(source)
      ? entry.lock?.sourceType === 'local' && typeof entry.source === 'string' && resolve(root, entry.source) === source
      : entry.lock?.sourceType === 'github' && entry.source === 'ajithsk25/coderitual');
    if (!matching) throw new CoreError('untracked-skill', 'No matching CodeRitual skill is tracked in this project.');
    if (entry.status === 'modified') throw new CoreError('modified-skill', 'Preserving a locally modified skill.');
    const result = await removeSkills([name], { cwd: root, scope: 'project', telemetry: false });
    if (result.failed.length || !result.removed.includes(name)) {
      throw new CoreError('remove-incomplete', 'The upstream removal was incomplete. Inspect project skills before retrying.');
    }
  });
}
