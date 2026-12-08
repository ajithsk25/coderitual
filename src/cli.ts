#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { stdin, stdout } from 'node:process';
import { isPublicSkill, PUBLIC_SKILLS } from './core/catalog.js';
import type { PublicSkill } from './core/catalog.js';
import { SKILL_MODES } from './core/config.js';
import type { SkillMode } from './core/config.js';
import { discoverWorkspace } from './core/discovery.js';
import { configureSkill } from './core/mutations.js';
import { CoreError, workspaceRoot } from './core/workspace.js';
import { CATALOG_SOURCE, catalogSource, installSkills, removeSkill } from './skill-installation.js';

const help = [
  'coderitual list',
  'coderitual inspect [--project PATH]',
  'coderitual interactive [--project PATH] [--source CATALOG]',
  'coderitual install SKILL|all [--agent codex|claude-code] [--source CATALOG] [--project PATH] --yes',
  'coderitual remove SKILL [--source CATALOG] [--project PATH] --yes',
  'coderitual configure SKILL auto|required|manual|disabled [--project PATH] --yes',
].join('\n');

function skill(value: string | undefined): PublicSkill {
  if (!value || !isPublicSkill(value)) throw new CoreError('invalid-skill', 'Choose a public CodeRitual skill from list.');
  return value;
}

function mode(value: string | undefined): SkillMode {
  const found = SKILL_MODES.find((item) => item === value);
  if (!found) throw new CoreError('invalid-mode', 'Choose auto, required, manual, or disabled.');
  return found;
}

async function interact(root: string, source: string): Promise<void> {
  const input = createInterface({ input: stdin, output: stdout, terminal: Boolean(stdin.isTTY) });
  const lines = input[Symbol.asyncIterator]();
  async function prompt(label: string): Promise<string> {
    stdout.write(label + '\n');
    const answer = await lines.next();
    return typeof answer.value === 'string' ? answer.value.trim() : '';
  }
  try {
    const action = await prompt('Choose install, remove, configure, or cancel.');
    if (action === 'cancel' || action === '') return;
    if (!['install', 'remove', 'configure'].includes(action)) {
      throw new CoreError('invalid-action', 'Choose an available interactive action.');
    }
    stdout.write(PUBLIC_SKILLS.join(', ') + '\n');
    const name = await prompt('Skill name' + (action === 'install' ? ' or all' : '') + '.');
    const option = action === 'configure' ? await prompt('Mode: ' + SKILL_MODES.join(', ') + '.')
      : action === 'install' ? await prompt('Client: codex or claude-code.') : undefined;
    await executeMutation(root, source, action, name, option, async (plan) =>
      (await prompt(plan + ' Type yes to continue.')) === 'yes');
  } finally {
    input.close();
  }
}

async function executeMutation(
  root: string, source: string, action: string, name: string | undefined, option: string | undefined,
  confirm: (plan: string) => Promise<boolean>,
): Promise<void> {
  if (action === 'configure') {
    const selected = skill(name);
    const preference = mode(option);
    if (await confirm('Set ' + selected + ' to ' + preference + ' in ' + root + '/.coderitual/config.yaml.')) {
      await configureSkill(root, selected, preference);
    }
  } else if (action === 'install') {
    const selected = name === 'all' ? PUBLIC_SKILLS : [skill(name)];
    const agent = option ?? 'codex';
    if (agent !== 'codex' && agent !== 'claude-code') throw new CoreError('invalid-agent', 'Choose codex or claude-code.');
    if (await confirm('Install ' + selected.join(', ') + ' for ' + agent + ' in ' + root + ' from ' + source + '. A GitHub source uses the network.')) {
      await installSkills(root, await catalogSource(source), selected, agent);
    }
  } else if (action === 'remove') {
    const selected = skill(name);
    if (await confirm('Remove tracked project copies of ' + selected + ' from ' + root + '.')) {
      await removeSkill(root, await catalogSource(source), selected);
    }
  } else {
    throw new CoreError('invalid-action', 'Unknown command. Use --help.');
  }
}

async function main(): Promise<void> {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        help: { type: 'boolean' }, project: { type: 'string' }, source: { type: 'string' },
        agent: { type: 'string' }, yes: { type: 'boolean' },
      },
    });
  } catch {
    throw new CoreError('invalid-arguments', 'Invalid command arguments. Use --help.');
  }
  const [command = stdin.isTTY ? 'interactive' : 'help', name, preference, ...extra] = parsed.positionals;
  const { values } = parsed;
  if (values.help || command === 'help') { console.log(help); return; }
  if (extra.length || (preference && command !== 'configure') ||
      (name && ['list', 'inspect', 'interactive'].includes(command)) ||
      (values.agent && command !== 'install') ||
      (values.source && !['install', 'remove', 'interactive'].includes(command))) {
    throw new CoreError('invalid-arguments', 'Unexpected command argument. Use --help.');
  }
  if (command === 'list') { console.log(JSON.stringify(PUBLIC_SKILLS, null, 2)); return; }
  const root = await workspaceRoot(values.project ?? process.cwd());
  if (command === 'inspect') { console.log(JSON.stringify(await discoverWorkspace(root), null, 2)); return; }
  const source = values.source ?? CATALOG_SOURCE;
  if (command === 'interactive') return await interact(root, source);
  return await executeMutation(root, source, command, name, preference ?? values.agent, async (plan) => {
    if (!values.yes) throw new CoreError('pending-approval', 'Run interactively or pass --yes to approve: ' + plan);
    stdout.write(plan + '\n');
    return true;
  });
}

main().catch((error: unknown) => {
  console.error(JSON.stringify(error instanceof CoreError
    ? { code: error.code, message: error.message }
    : { code: 'operation-failed', message: 'The local operation failed. Check the workspace path and permissions.' }));
  process.exitCode = 1;
});
