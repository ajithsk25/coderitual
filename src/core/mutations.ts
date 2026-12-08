import type { Stats } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { lstat, mkdir, open, rename, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { parseDocument } from 'yaml';
import { CONFIG_PATH, parseProjectConfig } from './config.js';
import type { SkillMode } from './config.js';
import type { PublicSkill } from './catalog.js';
import { CoreError, hasCode, readWorkspaceFile } from './workspace.js';

/** Reject symbolic links before changing project-owned paths. */
export async function localEntry(path: string): Promise<Stats | undefined> {
  try {
    const entry = await lstat(path);
    if (entry.isSymbolicLink()) throw new CoreError('unsafe-path', 'Refusing to modify a symbolic link.');
    return entry;
  } catch (error) {
    if (hasCode(error, 'ENOENT')) return undefined;
    throw error;
  }
}

/** Serialize mutations from cooperating CLI processes without overwriting an existing lock. */
export async function withMutationLock<T>(directory: string, filename: string, operation: () => Promise<T>): Promise<T> {
  const lockPath = join(directory, filename);
  let lock;
  try {
    lock = await open(lockPath, 'wx', 0o600);
  } catch (error) {
    if (hasCode(error, 'EEXIST')) {
      throw new CoreError('project-busy', 'A project mutation lock already exists. Check for another running CLI operation.');
    }
    throw error;
  }
  try {
    return await operation();
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}

/** Write one mode atomically, preserving supported preferences and YAML comments. */
export async function configureSkill(root: string, name: PublicSkill, mode: SkillMode): Promise<void> {
  await configureSkills(root, [[name, mode]]);
}

/** Apply individual modes to selected skills in a single atomic edit. */
export async function configureSkills(root: string, modes: ReadonlyArray<readonly [PublicSkill, SkillMode]>): Promise<void> {
  const folder = join(root, '.coderitual');
  const entry = await localEntry(folder);
  if (entry && !entry.isDirectory()) {
    throw new CoreError('unsafe-path', 'Expected .coderitual to be a directory.');
  }
  await mkdir(folder, { recursive: true });
  if (!(await localEntry(folder))?.isDirectory()) {
    throw new CoreError('unsafe-path', 'Expected .coderitual to be a local directory.');
  }

  await withMutationLock(folder, '.config.lock', async () => {
    const target = join(root, CONFIG_PATH);
    const existing = await localEntry(target);
    if (existing && !existing.isFile()) throw new CoreError('unsafe-path', 'Expected a regular configuration file.');
    const source = existing ? await readWorkspaceFile(root, CONFIG_PATH, 32 * 1024) : 'version: 1\n';
    const config = parseProjectConfig(source);
    if (modes.every(([name, mode]) => config.skills[name] === mode)) return;
    const document = parseDocument(source);
    for (const [name, mode] of modes) document.setIn(['skills', name], mode);
    const updated = document.toString();
    parseProjectConfig(updated);

    // Create the temporary file beside the destination so rename is atomic on the same filesystem.
    const temporary = join(folder, '.config-' + randomUUID() + '.tmp');
    const file = await open(temporary, 'wx', existing ? existing.mode & 0o777 : 0o600);
    try {
      try {
        await file.writeFile(updated, 'utf8');
      } finally {
        await file.close();
      }
      if (!(await localEntry(folder))?.isDirectory()) {
        throw new CoreError('unsafe-path', 'Configuration directory changed during the write.');
      }
      await rename(temporary, target);
    } finally {
      await unlink(temporary).catch((error: unknown) => {
        if (!hasCode(error, 'ENOENT')) throw error;
      });
    }
  });
}
