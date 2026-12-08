import { parseDocument } from 'yaml';
import { CoreError, hasCode, readWorkspaceFile } from './workspace.js';

export const CONFIG_PATH = '.coderitual/config.yaml';
export const SKILL_MODES = ['auto', 'required', 'manual', 'disabled'] as const;
export type SkillMode = (typeof SKILL_MODES)[number];

/** Project preferences are advisory and never grant permission to execute a command. */
export interface ProjectConfig {
  version: 1;
  skills: Record<string, SkillMode>;
  tools: Record<string, string>;
  git?: { workflow?: string };
  approvals: Record<string, 'required'>;
  max_correction_attempts: number;
}

type UnknownMap = Record<string, unknown>;
const safeKey = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

function map(value: unknown, field: string): UnknownMap {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new CoreError('invalid-config', field + ' must be a mapping.');
  }
  if (![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new CoreError('invalid-config', field + ' must be a plain mapping.');
  }
  return value as UnknownMap;
}

function namedMap<T>(value: unknown, field: string, convert: (entry: unknown) => T): Record<string, T> {
  if (value === undefined) return {};
  return Object.fromEntries(Object.entries(map(value, field)).map(([key, entry]) => {
    if (!safeKey.test(key) || key === 'constructor' || key === 'prototype') {
      throw new CoreError('invalid-config', field + ' contains an invalid key.');
    }
    return [key, convert(entry)];
  }));
}

function text(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new CoreError('invalid-config', 'Expected a nonempty text preference.');
  }
  return value;
}

/** Parse supported YAML or reject the document without echoing potentially sensitive source text. */
export function parseProjectConfig(source: string): ProjectConfig {
  let data: unknown;
  try {
    const document = parseDocument(source, { uniqueKeys: true, merge: false, resolveKnownTags: false });
    if (document.errors.length || document.warnings.length) throw new Error();
    data = document.toJS({ maxAliasCount: 0 });
  } catch {
    throw new CoreError('invalid-config', 'Configuration must be valid YAML without aliases or custom tags.');
  }
  const value = map(data, 'Configuration');
  if (value.version !== 1) {
    throw new CoreError('invalid-config', 'Only configuration version 1 is supported.');
  }
  const known = new Set(['version', 'skills', 'tools', 'git', 'approvals', 'max_correction_attempts']);
  if (Object.keys(value).some((key) => !known.has(key))) {
    throw new CoreError('invalid-config', 'Configuration contains an unsupported field.');
  }
  const limit = value.max_correction_attempts === undefined ? 1 : value.max_correction_attempts;
  if (typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit < 0) {
    throw new CoreError('invalid-config', 'max_correction_attempts must be a nonnegative safe integer.');
  }
  const skills = namedMap(value.skills, 'skills', (mode) => {
    if (!SKILL_MODES.some((allowed) => mode === allowed)) {
      throw new CoreError('invalid-config', 'Skill mode must be auto, required, manual, or disabled.');
    }
    return mode as SkillMode;
  });
  const tools = namedMap(value.tools, 'tools', text);
  const approvals = namedMap<'required'>(value.approvals, 'approvals', (approval) => {
    if (approval !== 'required') throw new CoreError('invalid-config', 'Approval preference must be required.');
    return approval;
  });
  const config: ProjectConfig = { version: 1, skills, tools, approvals, max_correction_attempts: limit };
  if (value.git !== undefined) {
    const git = map(value.git, 'git');
    if (Object.keys(git).some((key) => key !== 'workflow')) {
      throw new CoreError('invalid-config', 'git contains an unsupported field.');
    }
    config.git = git.workflow === undefined ? {} : { workflow: text(git.workflow) };
  }
  return config;
}

/** Read optional workspace preferences. Missing configuration retains documented defaults. */
export async function readProjectConfig(root: string): Promise<{ present: boolean; config: ProjectConfig }> {
  try {
    return { present: true, config: parseProjectConfig(await readWorkspaceFile(root, CONFIG_PATH, 32 * 1024)) };
  } catch (error) {
    if (!hasCode(error, 'ENOENT')) throw error;
    return { present: false, config: { version: 1, skills: {}, tools: {}, approvals: {}, max_correction_attempts: 1 } };
  }
}

/** Describe whether an activity is selected, preserving mandatory policy and explicit permission boundaries. */
export function selectActivity(
  mode: SkillMode,
  context: { mandatory: boolean; applicable: boolean; requested: boolean; authorized: boolean },
): 'selected' | 'disabled' | 'not-applicable' | 'not-run' | 'pending-approval' {
  if (!context.mandatory && mode !== 'required') {
    if (mode === 'disabled') return 'disabled';
    if (!context.applicable) return 'not-applicable';
    if (mode === 'manual' && !context.requested) return 'not-run';
  }
  return context.authorized ? 'selected' : 'pending-approval';
}
