import { constants } from 'node:fs';
import { lstat, open, realpath, stat } from 'node:fs/promises';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

export const EVIDENCE_LIMIT = 128 * 1024;

/** Structured error for user-facing input and workspace validation failures. */
export class CoreError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = 'CoreError';
  }
}

/** Test a filesystem error without guessing from its localized message. */
export function hasCode(error: unknown, code: string): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === code;
}

/** Resolve the user-selected workspace once and reject non-directory inputs. */
export async function workspaceRoot(input: string): Promise<string> {
  const root = await realpath(input);
  if (!(await stat(root)).isDirectory()) {
    throw new CoreError('invalid-workspace', 'The workspace must be a directory.');
  }
  return root;
}

function within(root: string, candidate: string): boolean {
  const difference = relative(root, candidate);
  return difference !== '..' && !difference.startsWith('..' + sep) && !isAbsolute(difference);
}

/** Read a regular, size-limited workspace file without following a link outside the root. */
export async function readWorkspaceFile(root: string, path: string, limit = EVIDENCE_LIMIT): Promise<string> {
  const candidate = resolve(root, path);
  if (isAbsolute(path) || !within(root, candidate)) {
    throw new CoreError('outside-workspace', 'File path escapes the workspace.');
  }
  const target = await realpath(candidate);
  if (!within(root, target)) {
    throw new CoreError('outside-workspace', 'Symlink target escapes the workspace.');
  }

  // Nonblocking open prevents a replaced file from hanging the reader on a FIFO on Unix.
  const file = await open(target, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0));
  try {
    const info = await file.stat();
    if (!info.isFile() || info.size > limit) {
      throw new CoreError('invalid-evidence', 'Expected a regular file within the evidence size limit.');
    }

    // Read one extra byte to detect a file that grew after stat.
    const chunks: Buffer[] = [];
    let remaining = limit + 1;
    while (remaining > 0) {
      const chunk = Buffer.allocUnsafe(Math.min(remaining, 8192));
      const { bytesRead } = await file.read(chunk);
      if (bytesRead === 0) break;
      chunks.push(chunk.subarray(0, bytesRead));
      remaining -= bytesRead;
    }
    if (remaining === 0) {
      throw new CoreError('invalid-evidence', 'File exceeds the evidence size limit.');
    }
    return Buffer.concat(chunks).toString('utf8');
  } finally {
    await file.close();
  }
}

/** Find the nearest Git workspace, then the nearest recognized project marker. */
export async function hostProject(input: string): Promise<string> {
  const start = await workspaceRoot(input);
  let fallback: string | undefined;
  for (let directory = start; ; directory = dirname(directory)) {
    for (const marker of ['.git', '.coderitual', 'package.json', 'pyproject.toml', 'Cargo.toml', 'go.mod', 'pom.xml', 'build.gradle', 'build.gradle.kts']) {
      try {
        const entry = await lstat(join(directory, marker));
        if (entry.isSymbolicLink()) continue;
        if (marker === '.git' && (entry.isDirectory() || entry.isFile())) return directory;
        if (entry.isDirectory() || entry.isFile()) fallback ??= directory;
      } catch (error) {
        if (!hasCode(error, 'ENOENT') && !hasCode(error, 'EACCES')) throw error;
      }
    }
    if (dirname(directory) === directory) return fallback ?? start;
  }
}
