#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { env, stdin, stdout } from 'node:process';
import { isPublicSkill, PUBLIC_SKILLS } from './core/catalog.js';
import type { PublicSkill } from './core/catalog.js';
import { CONFIG_PATH, readProjectConfig, SKILL_MODES } from './core/config.js';
import type { SkillMode } from './core/config.js';
import { discoverWorkspace } from './core/discovery.js';
import { configureSkill, configureSkills, localEntry, withMutationLock } from './core/mutations.js';
import { CoreError, hostProject, workspaceRoot } from './core/workspace.js';
import {
  CATALOG_SOURCE, catalogSource, installSkills, pendingSkills, projectSkillStatus, removeSkill, updateSkills,
} from './skill-installation.js';
import type { Agent } from './skill-installation.js';
import { AGENT_SKILLS, hostSetupStatus, planHostSetup, uninstallHostSetup } from './host-setup.js';

import { runSetupWizard } from './setup-wizard.js';
import type { SetupSelection } from './setup-wizard.js';

const help = [
  'coderitual init [--agent codex|claude-code|both] [--skills LIST|all] [--mode MODE] [--skill-modes SKILL=MODE,...] [--agents] [--mcp] [--project PATH] [--yes]',
  'coderitual list',
  'coderitual status|doctor [--project PATH] [--source CATALOG]',
  'coderitual update SKILL|all [--project PATH] [--source CATALOG] --yes',
  'coderitual uninstall [--project PATH] [--source CATALOG] --yes',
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

function agentName(value: string): Agent {
  if (value !== 'codex' && value !== 'claude-code') {
    throw new CoreError('invalid-agent', 'Choose codex or claude-code.');
  }
  return value;
}

function skillList(value: string): PublicSkill[] {
  return value === 'all' ? [...PUBLIC_SKILLS] : [...new Set(value.split(',').map((part) => skill(part.trim())))];
}

async function inTerminal<T>(operation: (prompt: (question: string) => Promise<string>) => Promise<T>): Promise<T> {
  const input = createInterface({ input: stdin, output: stdout, terminal: Boolean(stdin.isTTY) });
  const lines = input[Symbol.asyncIterator]();
  try {
    return await operation(async (question) => {
      stdout.write(question + '\n');
      const answer = await lines.next();
      if (answer.done) throw new CoreError('input-ended', 'Input ended before confirmation. No setup was started.');
      return typeof answer.value === 'string' ? answer.value.trim() : '';
    });
  } finally {
    input.close();
  }
}

async function initialize(root: string, source: string, options: SetupSelection, progress?: (message: string) => void): Promise<void> {
  await withMutationLock(root, '.coderitual-setup.lock', async () => {
    await localEntry(join(root, '.coderitual'));
    await localEntry(join(root, CONFIG_PATH));
    await readProjectConfig(root);
    progress?.('Checking project destinations…');
    const prepareHost = await planHostSetup(root, options.hosts, options.agents, options.mcp);
    const skills = options.modes.map(([name]) => name);
    for (const host of options.hosts) await pendingSkills(root, source, skills, host);
    for (const host of options.hosts) {
      progress?.('Installing skills for ' + host + '…');
      await installSkills(root, source, skills, host);
    }
    progress?.('Saving skill modes and optional extensions…');
    await configureSkills(root, options.modes);
    await prepareHost();
  });
}

async function init(root: string, source: string, values: {
  yes?: boolean; agent?: string; skills?: string; mode?: string; 'skill-modes'?: string; agents?: boolean; mcp?: boolean;
}): Promise<void> {
  const guessedClient = await localEntry(join(root, '.claude')) && !await localEntry(join(root, '.codex'))
    ? 'claude-code' : 'codex';
  const { config } = await readProjectConfig(root);
  const defaultMode = values.mode === undefined ? undefined : mode(values.mode);
  const overrides = new Map<PublicSkill, SkillMode>();
  if (values['skill-modes'] !== undefined) {
    for (const assignment of values['skill-modes'].split(',')) {
      const [name, selected, ...extra] = assignment.trim().split('=');
      const key = skill(name);
      if (extra.length || overrides.has(key)) {
        throw new CoreError('invalid-skill-modes', 'Give each skill one mode using SKILL=MODE.');
      }
      overrides.set(key, mode(selected));
    }
  }

  const setup = async (prompt?: (question: string) => Promise<string>): Promise<void> => {
    if (prompt) {
      const report = await discoverWorkspace(root);
      const signals = [...new Set([...report.technologies, ...report.packageManagers].map(({ name }) => name))];
      stdout.write('CodeRitual setup\nProject: ' + root + '\nDetected: ' + (signals.join(', ') || 'No technology signals') + '\n');
    }
    const assistant = values.agent ?? (await prompt?.('Assistant: codex, claude-code, or both [' + guessedClient + '].') || guessedClient);
    const hosts: Agent[] = assistant === 'both' ? ['codex', 'claude-code'] : [agentName(assistant)];
    if (prompt && !values.skills) stdout.write(PUBLIC_SKILLS.join(', ') + '\n');
    let selected = skillList(values.skills ?? (await prompt?.('Choose comma-separated skills or all [project-discovery].') || 'project-discovery'));
    const agents = values.agents ?? (await prompt?.('Install optional specialist agents? [no]')) === 'yes';
    const mcp = values.mcp ?? (await prompt?.('Configure the local MCP server? [no]')) === 'yes';
    if (agents) selected = [...new Set([...selected, ...AGENT_SKILLS])];
    if ([...overrides.keys()].some((name) => !selected.includes(name))) {
      throw new CoreError('invalid-skill-modes', 'Set modes only for skills selected for this installation.');
    }

    const modes: SetupSelection['modes'] = [];
    if (prompt) stdout.write('Skill modes: auto, required, manual, disabled. Press Enter to keep the shown mode.\n');
    for (const name of selected) {
      const fallback = defaultMode ?? config.skills[name] ?? 'auto';
      const override = overrides.get(name);
      const response = override ?? await prompt?.('  ' + name + ' [' + fallback + ']');
      modes.push([name, response ? mode(response) : fallback]);
    }
    const plan = [
      'Project: ' + root, 'Assistants: ' + hosts.join(', '), 'Skill modes:',
      ...modes.map(([name, selectedMode]) => '  ' + name + ': ' + selectedMode),
      'Specialist agents: ' + (agents ? 'yes' : 'no'),
      'Local MCP configuration: ' + (mcp ? 'yes' : 'no'),
      'Catalog: ' + source + (source.startsWith('https:') ? ' (network access on install)' : ''),
    ].join('\n');
    stdout.write(plan + '\n');
    if (prompt && await prompt('Type yes to apply this plan.') !== 'yes') return;
    await initialize(root, await catalogSource(source), { hosts, modes, agents, mcp });
    stdout.write('CodeRitual setup complete.\n');
  };
  if (!values.yes && stdin.isTTY && stdout.isTTY && env.TERM !== 'dumb') {
    const assistant = values.agent ?? guessedClient;
    const report = await discoverWorkspace(root);
    const plan = await runSetupWizard({
      root, source, report, hosts: assistant === 'both' ? ['codex', 'claude-code'] : [agentName(assistant)],
      ...(values.skills === undefined ? {} : { selected: skillList(values.skills) }),
      ...(defaultMode === undefined ? {} : { defaultMode }),
      saved: config.skills, overrides, agents: values.agents ?? false, mcp: values.mcp ?? false,
    });
    if (!plan) {
      stdout.write('Setup cancelled. No project changes were made.\n');
      return;
    }
    try {
      await initialize(root, await catalogSource(source), plan, (message) => stdout.write('  ' + message + '\n'));
    } catch (error) {
      if (!(error instanceof CoreError)) throw error;
      process.exitCode = 1;
      console.error('Setup stopped (' + error.code + '). ' + error.message + ' Check npx coderitual status before retrying.');
      return;
    }
    stdout.write('\nCodeRitual is ready. Installed ' + plan.modes.length + ' skills for ' + plan.hosts.join(', ') + '.\n' +
      '  Next: open your assistant in this project or run npx coderitual status.\n');
    return;
  }
  if (values.yes) await setup();
  else await inTerminal(setup);
}

async function uninstall(root: string, source: string): Promise<void> {
  await withMutationLock(root, '.coderitual-setup.lock', async () => {
    const inventory = await projectSkillStatus(root, source);
    for (const entry of inventory) {
      if (!entry.managed || !isPublicSkill(entry.name)) continue;
      if (entry.status === 'modified') {
        stdout.write('Preserved modified skill: ' + entry.name + '\n');
        continue;
      }
      await removeSkill(root, source, entry.name);
    }
    await uninstallHostSetup(root);
    const remaining = await hostSetupStatus(root);
    const leftovers = [...remaining.agents, ...remaining.mcp.filter((entry) => entry.status !== 'unmanaged')];
    if (leftovers.length) stdout.write('Preserved modified host additions: ' + JSON.stringify(leftovers) + '\n');
    stdout.write('Project preferences were retained.\n');
  });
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
    const agent = agentName(option ?? 'codex');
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
        agent: { type: 'string' }, yes: { type: 'boolean' }, skills: { type: 'string' },
        mode: { type: 'string' }, 'skill-modes': { type: 'string' }, agents: { type: 'boolean' }, mcp: { type: 'boolean' },
      },
    });
  } catch {
    throw new CoreError('invalid-arguments', 'Invalid command arguments. Use --help.');
  }
  const [command = stdin.isTTY ? 'init' : 'help', name, preference, ...extra] = parsed.positionals;
  const { values } = parsed;
  if (values.help || command === 'help') { console.log(help); return; }
  if (extra.length || (preference && command !== 'configure') ||
      (name && ['list', 'inspect', 'interactive', 'init', 'status', 'doctor', 'uninstall'].includes(command)) ||
      (values.agent && !['install', 'init'].includes(command)) ||
      ((values.skills || values.mode || values['skill-modes'] !== undefined || values.agents || values.mcp) && command !== 'init') ||
      (values.source && !['install', 'remove', 'interactive', 'init', 'status', 'doctor', 'update', 'uninstall'].includes(command))) {
    throw new CoreError('invalid-arguments', 'Unexpected command argument. Use --help.');
  }
  if (command === 'list') { console.log(JSON.stringify(PUBLIC_SKILLS, null, 2)); return; }
  const root = values.project === undefined ? await hostProject(process.cwd()) : await workspaceRoot(values.project);
  if (command === 'inspect') { console.log(JSON.stringify(await discoverWorkspace(root), null, 2)); return; }
  const source = values.source ?? CATALOG_SOURCE;
  if (command === 'init') return await init(root, source, values);
  if (command === 'interactive') return await interact(root, source);
  if (command === 'status' || command === 'doctor') {
    const installSource = await catalogSource(source);
    const { present, config } = await readProjectConfig(root);
    const setup = await hostSetupStatus(root);
    const installed = await projectSkillStatus(root, installSource);
    const details = { project: root, configurationPresent: present, modes: config.skills, installed, ...setup };
    if (command === 'doctor') {
      const warnings = [
        ...installed.filter((entry) => entry.status === 'modified' || entry.status === 'missing').map((entry) => 'Skill ' + entry.name + ': ' + entry.status),
        ...setup.agents.filter((entry) => entry.status !== 'managed').map((entry) => 'Agent ' + entry.path + ': ' + entry.status),
        ...setup.mcp.filter((entry) => !['managed', 'unmanaged'].includes(entry.status)).map((entry) => 'MCP for ' + entry.agent + ': ' + entry.status),
      ];
      console.log(JSON.stringify({ node: process.version, ...details, warnings }, null, 2));
    } else console.log(JSON.stringify(details, null, 2));
    return;
  }
  if (command === 'update' || command === 'uninstall') {
    if (!values.yes) throw new CoreError('pending-approval', 'Pass --yes to approve the selected project operation.');
    const installSource = await catalogSource(source);
    stdout.write((command === 'update' ? 'Update tracked skills in ' : 'Uninstall tracked CodeRitual additions from ') + root + '.\n');
    if (command === 'uninstall') return await uninstall(root, installSource);
    const selected = name === 'all'
      ? (await projectSkillStatus(root, installSource)).filter((item) => item.managed).map((item) => skill(item.name))
      : [skill(name)];
    return await updateSkills(root, installSource, selected);
  }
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
