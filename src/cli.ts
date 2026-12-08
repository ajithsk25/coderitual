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

import { commandTitle, modeLabel, paint, terminalError, terminalText } from './terminal-style.js';
import { runSetupWizard } from './setup-wizard.js';
import type { SetupSelection, SetupTarget } from './setup-wizard.js';

const help = [
  'coderitual init [--agent codex|claude-code|both|portable] [--skills LIST|all] [--mode MODE] [--skill-modes SKILL=MODE,...] [--agents] [--mcp] [--project PATH] [--yes]',
  'coderitual list [--json]',
  'coderitual status|doctor [--project PATH] [--source CATALOG] [--json]',
  'coderitual update SKILL|all [--project PATH] [--source CATALOG] --yes',
  'coderitual uninstall [--project PATH] [--source CATALOG] --yes',
  'coderitual inspect [--project PATH] [--json]',
  'coderitual interactive [--project PATH] [--source CATALOG]',
  'coderitual install SKILL|all [--agent codex|claude-code|portable] [--source CATALOG] [--project PATH] --yes',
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

function setupTargets(value: string): SetupTarget[] {
  if (value === 'both') return ['codex', 'claude-code'];
  if (value === 'portable') return ['portable'];
  return [agentName(value)];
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
    const nativeHosts = options.hosts.filter((host): host is Agent => host !== 'portable');
    const prepareHost = await planHostSetup(root, nativeHosts, options.agents, options.mcp);
    // Portable and Codex share the same managed skill directory.
    const targets = new Set(options.hosts.map((host) => host === 'portable' ? 'codex' : host));
    const skills = options.modes.map(([name]) => name);
    for (const host of targets) await pendingSkills(root, source, skills, host);
    for (const host of targets) {
      progress?.('Installing skills for ' + (host === 'codex' && !nativeHosts.includes('codex') ? 'the shared project layout' : host) + '…');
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
    const assistant = values.agent ?? (await prompt?.('Assistant: codex, claude-code, both, or portable [' + guessedClient + '].') || guessedClient);
    const hosts = setupTargets(assistant);
    const portableOnly = hosts.every((host) => host === 'portable');
    if (portableOnly && (values.agents || values.mcp)) {
      throw new CoreError('manual-integrations', 'Portable setup installs skills in .agents/skills. Configure optional integrations in your assistant.');
    }
    if (prompt && !values.skills) stdout.write(PUBLIC_SKILLS.join(', ') + '\n');
    let selected = skillList(values.skills ?? (await prompt?.('Choose comma-separated skills or all [project-discovery].') || 'project-discovery'));
    const agents = !portableOnly && (values.agents ?? (await prompt?.('Install optional specialist agents? [no]')) === 'yes');
    const mcp = !portableOnly && (values.mcp ?? (await prompt?.('Configure the local MCP server? [no]')) === 'yes');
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
    if (portableOnly) stdout.write('Point your assistant to .agents/skills or check its skill discovery settings.\n');
  };
  if (!values.yes && stdin.isTTY && stdout.isTTY && env.TERM !== 'dumb') {
    const assistant = values.agent ?? guessedClient;
    const report = await discoverWorkspace(root);
    const plan = await runSetupWizard({
      root, source, report, hosts: setupTargets(assistant),
      ...(values.skills === undefined ? {} : { selected: skillList(values.skills) }),
      ...(defaultMode === undefined ? {} : { defaultMode }),
      saved: config.skills, overrides, agents: values.agents ?? false, mcp: values.mcp ?? false,
    });
    if (!plan) {
      stdout.write(paint('Setup cancelled.', 'warning') + ' No project changes were made.\n');
      return;
    }
    try {
      await initialize(root, await catalogSource(source), plan, (message) => stdout.write('  ' + paint('│', 'brand') + ' ' + message + '\n'));
    } catch (error) {
      if (!(error instanceof CoreError)) throw error;
      process.exitCode = 1;
      terminalError(error.code, 'Setup stopped. ' + error.message + ' Check npx coderitual status before retrying.');
      return;
    }
    stdout.write('\n' + paint('✓ CodeRitual is ready.', 'success') + ' Installed ' + plan.modes.length + ' skills for ' + plan.hosts.join(', ') + '.\n' +
      (plan.hosts.includes('portable') ? '  Next: point your assistant to .agents/skills or check its skill discovery settings.\n'
        : '  Next: open your assistant in this project or run npx coderitual status.\n'));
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
        stdout.write(paint('Preserved modified skill:', 'warning') + ' ' + terminalText(entry.name) + '\n');
        continue;
      }
      await removeSkill(root, source, entry.name);
    }
    await uninstallHostSetup(root);
    const remaining = await hostSetupStatus(root);
    const leftovers = [...remaining.agents, ...remaining.mcp.filter((entry) => entry.status !== 'unmanaged')];
    if (leftovers.length) stdout.write('Preserved modified host additions: ' + JSON.stringify(leftovers) + '\n');
    stdout.write(paint('Project preferences were retained.', 'success') + '\n');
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
    commandTitle('Manage skills');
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
    const agent = option === 'portable' ? 'codex' : agentName(option ?? 'codex');
    if (await confirm('Install ' + selected.join(', ') + ' for ' + (option === 'portable' ? 'the shared .agents/skills layout' : agent) + ' in ' + root + ' from ' + source + '. A GitHub source uses the network.')) {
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
        help: { type: 'boolean' }, json: { type: 'boolean' }, project: { type: 'string' }, source: { type: 'string' },
        agent: { type: 'string' }, yes: { type: 'boolean' }, skills: { type: 'string' },
        mode: { type: 'string' }, 'skill-modes': { type: 'string' }, agents: { type: 'boolean' }, mcp: { type: 'boolean' },
      },
    });
  } catch {
    throw new CoreError('invalid-arguments', 'Invalid command arguments. Use --help.');
  }
  const [command = stdin.isTTY ? 'init' : 'help', name, preference, ...extra] = parsed.positionals;
  const { values } = parsed;
  if (values.help || command === 'help') { commandTitle('Command reference'); console.log(help); return; }
  if (extra.length || (preference && command !== 'configure') ||
      (name && ['list', 'inspect', 'interactive', 'init', 'status', 'doctor', 'uninstall'].includes(command)) ||
      (values.json && !['list', 'inspect', 'status', 'doctor'].includes(command)) ||
      (values.agent && !['install', 'init'].includes(command)) ||
      ((values.skills || values.mode || values['skill-modes'] !== undefined || values.agents || values.mcp) && command !== 'init') ||
      (values.source && !['install', 'remove', 'interactive', 'init', 'status', 'doctor', 'update', 'uninstall'].includes(command))) {
    throw new CoreError('invalid-arguments', 'Unexpected command argument. Use --help.');
  }
  if (command === 'list') {
    if (values.json || !stdout.isTTY) console.log(JSON.stringify(PUBLIC_SKILLS, null, 2));
    else {
      commandTitle('Skill catalog');
      for (const name of PUBLIC_SKILLS) console.log('  ' + paint('•', 'brand') + ' ' + name);
    }
    return;
  }
  const root = values.project === undefined ? await hostProject(process.cwd()) : await workspaceRoot(values.project);
  if (command === 'inspect') {
    const report = await discoverWorkspace(root);
    if (values.json || !stdout.isTTY) console.log(JSON.stringify(report, null, 2));
    else {
      commandTitle('Project inspection');
      console.log(paint(terminalText(root), 'muted'));
      for (const [heading, entries] of [
        ['Technologies', report.technologies.map(({ name, path }) => name + ' · ' + path)],
        ['Package managers', report.packageManagers.map(({ name, path }) => name + ' · ' + path)],
        ['Tools', report.tools.map(({ name, path }) => name + ' · ' + path)],
        ['Instructions', report.instructions], ['Workspaces', report.workspaces],
        ['Workflows', report.workflows], ['Limitations', report.limitations],
      ] as const) {
        if (!entries.length) continue;
        console.log('\n' + paint(heading, 'section'));
        for (const entry of entries) console.log('  ' + terminalText(entry));
      }
    }
    return;
  }
  const source = values.source ?? CATALOG_SOURCE;
  if (command === 'init') return await init(root, source, values);
  if (command === 'interactive') return await interact(root, source);
  if (command === 'status' || command === 'doctor') {
    const installSource = await catalogSource(source);
    const { present, config } = await readProjectConfig(root);
    const setup = await hostSetupStatus(root);
    const installed = await projectSkillStatus(root, installSource);
    const details = { project: root, configurationPresent: present, modes: config.skills, installed, ...setup };
    const warnings = command === 'doctor' ? [
      ...installed.filter((entry) => entry.status === 'modified' || entry.status === 'missing').map((entry) => 'Skill ' + entry.name + ': ' + entry.status),
      ...setup.agents.filter((entry) => entry.status !== 'managed').map((entry) => 'Agent ' + entry.path + ': ' + entry.status),
      ...setup.mcp.filter((entry) => !['managed', 'unmanaged'].includes(entry.status)).map((entry) => 'MCP for ' + entry.agent + ': ' + entry.status),
    ] : undefined;
    if (values.json || !stdout.isTTY) {
      console.log(JSON.stringify(warnings ? { node: process.version, ...details, warnings } : details, null, 2));
    } else {
      commandTitle(command === 'doctor' ? 'Diagnostics' : 'Project status');
      console.log(paint(terminalText(root), 'muted'));
      console.log(present ? 'Project preferences found' : 'Using default project preferences');
      console.log('\n' + paint('Skills', 'section'));
      const skillNames = new Set([...Object.keys(config.skills), ...installed.map(({ name }) => name)]);
      if (!skillNames.size) console.log('  No project skills found.');
      for (const name of skillNames) {
        const entry = installed.find((item) => item.name === name);
        const status = entry?.status ?? 'uninstalled';
        console.log('  ' + terminalText(name).padEnd(23) + modeLabel(config.skills[name]) + '  ' +
          paint(status, status === 'tracked' ? 'success' : status === 'uninstalled' ? 'muted' : 'warning') +
          (entry?.agents.length ? '  ' + entry.agents.join(', ') : ''));
      }
      const extensions = [...setup.agents.map((item) => [item.path, item.status] as const),
        ...setup.mcp.map((item) => ['MCP · ' + item.agent, item.status] as const)];
      console.log('\n' + paint('Extensions', 'section'));
      for (const [name, status] of extensions) console.log('  ' + terminalText(name) + '  ' + paint(status, 'muted'));
      if (warnings) {
        console.log('\nNode ' + process.version);
        if (!warnings.length) console.log(paint('✓ No warnings', 'success'));
        for (const warning of warnings) console.log(paint('! ' + terminalText(warning), 'warning'));
      }
    }
    return;
  }
  if (command === 'update' || command === 'uninstall') {
    if (!values.yes) throw new CoreError('pending-approval', 'Pass --yes to approve the selected project operation.');
    const installSource = await catalogSource(source);
    commandTitle(command === 'update' ? 'Update skills' : 'Uninstall');
    stdout.write((command === 'update' ? 'Update tracked skills in ' : 'Uninstall tracked CodeRitual additions from ') + root + '.\n');
    if (command === 'uninstall') return await uninstall(root, installSource);
    const selected = name === 'all'
      ? (await projectSkillStatus(root, installSource)).filter((item) => item.managed).map((item) => skill(item.name))
      : [skill(name)];
    await updateSkills(root, installSource, selected);
    if (stdout.isTTY) console.log(paint('✓ Update complete', 'success'));
    return;
  }
  if (['configure', 'install', 'remove'].includes(command)) commandTitle({ configure: 'Configure skill', install: 'Install skills', remove: 'Remove skill' }[command]!);
  await executeMutation(root, source, command, name, preference ?? values.agent, async (plan) => {
    if (!values.yes) throw new CoreError('pending-approval', 'Run interactively or pass --yes to approve: ' + plan);
    stdout.write((stdout.isTTY ? terminalText(plan) : plan) + '\n');
    return true;
  });
  if (stdout.isTTY) console.log(paint('✓ Saved project changes', 'success'));
}

main().catch((error: unknown) => {
  if (error instanceof CoreError) terminalError(error.code, error.message);
  else terminalError('operation-failed', 'The local operation failed. Check the workspace path and permissions.');
  process.exitCode = 1;
});
