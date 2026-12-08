import { stdin, stdout } from 'node:process';
import { emitKeypressEvents } from 'node:readline';
import type { DiscoveryReport } from './core/discovery.js';
import { SKILL_MODES } from './core/config.js';
import type { SkillMode } from './core/config.js';
import type { PublicSkill } from './core/catalog.js';
import { columns, fit, modeLabel, paint, terminalText } from './terminal-style.js';
import { AGENT_SKILLS } from './host-setup.js';
import type { Agent } from './skill-installation.js';

const groups = [
  ['Plan', [
    ['project-discovery', 'Identify the stack, conventions and checks'],
    ['engineering-workflow', 'Coordinate the work and its Definition of Done'],
    ['feature-planning', 'Define scope and acceptance criteria'],
  ]],
  ['Build', [
    ['implementation', 'Make scoped changes'],
    ['debugging', 'Isolate and verify fixes'],
    ['testing', 'Choose and run focused tests'],
  ]],
  ['Verify', [
    ['quality-check', 'Run project quality gates'],
    ['code-review', 'Find defects and regressions'],
    ['dependency-audit', 'Review dependency evidence'],
    ['security-review', 'Review trust boundaries and security evidence'],
  ]],
  ['Ship', [
    ['git-workflow', 'Coordinate Git and pull request steps'],
    ['release-readiness', 'Check release evidence and blockers'],
  ]],
] as const satisfies ReadonlyArray<readonly [string, ReadonlyArray<readonly [PublicSkill, string]>]>;

const skills = groups.flatMap(([group, entries]) => entries.map(([name, description]) => ({ group, name, description })));
const assistants = [
  ['codex', 'Codex', 'Shared .agents/skills and optional Codex integrations'],
  ['claude-code', 'Claude Code', 'Project skills and optional Claude Code integrations'],
  ['portable', 'Other assistant', 'Portable skills in .agents/skills'],
] as const;
const profiles = [
  ['Recommended', 'Project discovery, workflow and relevant checks'],
  ['Minimal', 'Project discovery and engineering workflow'],
  ['Strict', 'All skills, with review and verification required'],
  ['Custom', 'Choose your own skills and modes'],
] as const;

type Profile = (typeof profiles)[number][0];

export type SetupTarget = Agent | 'portable';

export interface SetupSelection {
  hosts: SetupTarget[];
  modes: Array<[PublicSkill, SkillMode]>;
  agents: boolean;
  mcp: boolean;
}

interface WizardOptions {
  root: string;
  source: string;
  report: DiscoveryReport;
  hosts: SetupTarget[];
  selected?: PublicSkill[];
  saved: Partial<Record<PublicSkill, SkillMode>>;
  overrides: ReadonlyMap<PublicSkill, SkillMode>;
  defaultMode?: SkillMode;
  agents: boolean;
  mcp: boolean;
}

/** Pick profile defaults from local evidence. Explicit project and CLI preferences can refine them. */
export function profileModes(profile: Profile, report: Pick<DiscoveryReport, 'technologies' | 'packageManagers'>) {
  const selected = new Map<PublicSkill, SkillMode>();
  if (profile === 'Custom') return selected;
  selected.set('project-discovery', 'auto');
  selected.set('engineering-workflow', 'auto');
  if (profile === 'Recommended') {
    selected.set('quality-check', 'auto');
    selected.set('code-review', 'manual');
    if (report.packageManagers.length) selected.set('dependency-audit', 'auto');
    if (report.technologies.length) selected.set('testing', 'auto');
  }
  if (profile === 'Strict') {
    for (const { group, name } of skills) selected.set(name, group === 'Verify' || name === 'testing' ? 'required' : 'auto');
  }
  return selected;
}

interface Key {
  name?: string;
  ctrl?: boolean;
}

/** Collect a setup plan using the terminal keyboard. No project writes occur in this layer. */
export async function runSetupWizard(options: WizardOptions): Promise<SetupSelection | undefined> {
  const { root, source, report } = options;
  const hosts = new Set(options.hosts);
  let profile: Profile = options.selected ? 'Custom' : 'Recommended';
  const preset = (name: Profile) => {
    const defaults = profileModes(name, report);
    const chosen = name === 'Custom' ? options.selected ?? [...options.overrides.keys()] : [...defaults.keys()];
    return new Map(chosen.map((skill) => [skill,
      options.overrides.get(skill) ?? options.defaultMode ?? options.saved[skill] ?? defaults.get(skill) ?? 'auto',
    ]));
  };

  let selected = preset(profile);
  let agents = options.agents;
  let mcp = options.mcp;
  let step = 0;
  let cursor = 0;
  let previousLines = 0;
  let hint = '';
  const checkbox = (checked: boolean) => paint(checked ? '☑' : '☐', checked ? 'auto' : 'muted');
  const signals = [...new Set([...report.technologies, ...report.packageManagers].map(({ name }) => name))];
  const nativeSelected = () => [...hosts].some((host) => host !== 'portable');
  const selection = (): SetupSelection => {
    const modes = new Map(selected);
    const nativeHost = nativeSelected();
    if (agents && nativeHost) {
      for (const skill of AGENT_SKILLS) if (!modes.has(skill)) {
        modes.set(skill, options.overrides.get(skill) ?? options.defaultMode ?? options.saved[skill] ?? 'auto');
      }
    }
    return { hosts: [...hosts], modes: [...modes], agents: agents && nativeHost, mcp: mcp && nativeHost };
  };

  const details = () => {
    const plan = selection();
    return [
      paint('Assistants', 'section') + '  ' + plan.hosts.map((host) => assistants.find(([value]) => host === value)?.[1]).join(', '),
      ...plan.modes.map(([name, mode]) => '  ' + name.padEnd(23) + modeLabel(mode)),
      'Specialist agents: ' + (plan.agents ? 'yes' : 'no') + '   Local MCP: ' + (plan.mcp ? 'yes' : 'no'),
      ...(hosts.has('portable') ? ['Other assistant: .agents/skills · configure integrations in your client'] : []),
      paint('Catalog', 'section') + '  ' + terminalText(source) + (source.startsWith('https:') ? ' (network access)' : ''),
    ];
  };

  const navigation = () => {
    const keys: Array<[string, string]> = [['Up/Down', step === 4 ? 'review' : 'move']];
    if (step < 4) keys.push(['Space', 'select']);
    if (step === 2) keys.push(['Left/Right', 'mode']);
    keys.push(['Enter', step === 4 ? 'install' : 'next']);
    if (step) keys.push(['B', 'back']);
    keys.push(['Esc', 'cancel']);
    return keys.map(([key, action]) => paint(key, 'key') + ': ' + paint(action, 'muted'));
  };

  const render = () => {
    if (previousLines) stdout.write('\x1b[' + previousLines + 'A\r\x1b[J');
    const width = Math.max(1, (stdout.columns || 80) - 1);
    const height = stdout.rows || 24;
    const compact = width < 58 || height < 17;
    const titles = ['Choose your assistants', 'Choose an engineering profile', 'Configure your skills', 'Choose optional extensions', 'Review and install'];
    const labels = ['Assistants', 'Profile', 'Skills', 'Extensions', 'Review'];
    const instructions = [
      'Select the coding assistants that should receive these skills.',
      'Start with a profile. You can adjust every skill on the next screen.',
      'Select the skills you want and set how each one participates in your workflow.',
      'Add reusable specialist agents or configure the local MCP server.',
      'Confirm the plan to write skills and settings to this project.',
    ];
    const segmentWidth = Math.floor((width - 8) / labels.length);
    const stepRole = (index: number) => index < step ? 'success' : index === step ? 'brand' : 'muted';
    const progress = segmentWidth >= 10 ? [
      labels.map((_, index) => paint((index < step ? '━' : index === step ? '═' : '─').repeat(segmentWidth), stepRole(index))).join('  '),
      labels.map((label, index) => paint(label.padEnd(segmentWidth), stepRole(index))).join('  '),
    ] : [labels.map((_, index) => paint(index < step ? '✓' : index === step ? '◆' : '○', stepRole(index))).join('  ')];
    const header = [
      paint('◆ CodeRitual', 'brand') + (compact ? '  ' + paint('Setup', 'title') : ''),
      ...(!compact ? [paint('Make good engineering a habit.', 'muted'), ''] : []),
      ...progress,
      paint('✓ Project detected', 'success') + '  ' + paint(signals.join(' · ') || 'No recognized technology signals', 'muted'),
      paint(terminalText(root), 'muted'),
      ...(!compact ? [paint('─'.repeat(width), 'muted')] : []),
      paint('0' + (step + 1) + ' / 05  —  ' + titles[step], 'title'),
      ...(!compact ? [paint(instructions[step]!, 'muted')] : []),
    ];

    const footer: string[] = [];
    if (hint) footer.push(paint(hint, 'warning'));
    let shortcuts = '';
    for (const shortcut of navigation()) {
      if (shortcuts && columns(shortcuts) + 3 + columns(shortcut) > width) {
        footer.push(shortcuts);
        shortcuts = '';
      }
      shortcuts += (shortcuts ? '   ' : '') + shortcut;
    }
    footer.push(shortcuts);

    // Allocate by rendered rows, since skills use separate group headings and descriptions.
    const available = Math.max(1, height - header.length - footer.length - 2);
    const choice = (index: number, checked: boolean, name: string, description?: string, mode?: SkillMode, showMode = false) => {
      const active = index === cursor;
      const prefix = (active ? paint('›', 'brand') : ' ') + ' ' + checkbox(checked) + '  ';
      const nameWidth = showMode ? Math.max(1, Math.min(30, width - 16)) : Math.max(1, width - 6);
      const label = fit(name.padEnd(showMode ? nameWidth : name.length), nameWidth);
      let line = prefix + paint(label, active ? 'focus' : checked ? 'title' : 'muted');
      if (showMode) line += ' ' + modeLabel(mode);
      return description && !compact ? [line, '     ' + paint(description, 'muted')] : [line];
    };

    let displayed: string[];
    if (step === 2) {
      const visibleSkills = (start: number, end: number) => {
        const lines: string[] = [];
        let group = '';
        for (let index = start; index <= end; index++) {
          const item = skills[index]!;
          if (item.group !== group) {
            if (group && !compact) lines.push('');
            group = item.group;
            lines.push(paint(group.toUpperCase(), 'section'));
          }
          lines.push(...choice(index, selected.has(item.name), item.name, item.description, selected.get(item.name), true));
        }
        return lines;
      };
      const showRange = available > 2 && visibleSkills(0, skills.length - 1).length > available;
      const budget = available - (showRange ? 1 : 0);
      let start = cursor;
      let end = cursor;
      while (start > 0 && visibleSkills(start - 1, end).length <= budget) start--;
      while (end + 1 < skills.length && visibleSkills(start, end + 1).length <= budget) end++;
      displayed = visibleSkills(start, end).slice(-budget);
      if (showRange) displayed.push(paint('Skills ' + (start + 1) + '–' + (end + 1) + ' of ' + skills.length, 'muted'));
    } else if (step === 4) {
      const plan = details();
      const offset = Math.min(cursor, Math.max(0, plan.length - available));
      displayed = plan.slice(offset, offset + available);
    } else {
      const options = step === 0
        ? assistants.map(([value, name, description], index) => choice(index, hosts.has(value), name, description))
        : step === 1 ? profiles.map(([value, description], index) => choice(index, profile === value, value, description))
          : !nativeSelected()
            ? [['Use your assistant’s settings to configure optional integrations.']]
            : [choice(0, agents, 'Specialist agents', 'Includes supporting skills for the selected assistants'),
            choice(1, mcp, 'Local MCP server', 'Adds the selected assistants’ local server configuration')];
      let start = 0;
      while (start < cursor && options.slice(start, cursor + 1).flat().length > available) start++;
      displayed = options.slice(start).flat().slice(0, available);
    }

    const lines = [...header, ...displayed, '', ...footer];
    stdout.write(lines.map((line) => fit(line, width)).join('\n') + '\n');
    previousLines = lines.length;
  };

  const wasRaw = stdin.isRaw;
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.resume();
  try {
    return await new Promise((resolve) => {
      const finish = (result?: SetupSelection) => {
        stdin.off('keypress', onKey);
        stdin.off('end', onEnd);
        stdout.off('resize', render);
        resolve(result);
      };
      const onEnd = () => finish();
      const onKey = (input: string | undefined, key: Key = {}) => {
        const name = key.name;
        if (name === 'escape' || (key.ctrl && (name === 'c' || name === 'd'))) return finish();
        hint = '';
        if (name === 'b' && step > 0) {
          step--;
          cursor = step === 1 ? profiles.findIndex(([name]) => name === profile) : 0;
        } else if (name === 'up' || name === 'down') {
          const limit = [assistants.length, profiles.length, skills.length, nativeSelected() ? 2 : 1, details().length][step]! - 1;
          cursor = Math.max(0, Math.min(limit, cursor + (name === 'down' ? 1 : -1)));
        } else if ((name === 'left' || name === 'right') && step === 2) {
          const item = skills[cursor]!;
          const current = selected.get(item.name);
          if (current === undefined) hint = 'Select the skill with Space before changing its mode.';
          else {
            const offset = name === 'right' ? 1 : SKILL_MODES.length - 1;
            selected.set(item.name, SKILL_MODES[(SKILL_MODES.indexOf(current) + offset) % SKILL_MODES.length]!);
          }
        } else if (name === 'space' || input === ' ') {
          if (step === 0) {
            const host = assistants[cursor]![0];
            if (hosts.has(host)) hosts.delete(host);
            else hosts.add(host);
          } else if (step === 1) {
            const choice = profiles[cursor]![0];
            if (profile !== choice) selected = preset(choice);
            profile = choice;
          } else if (step === 2) {
            const { name: skill } = skills[cursor]!;
            if (selected.has(skill)) selected.delete(skill);
            else selected.set(skill, options.overrides.get(skill) ?? options.defaultMode ?? options.saved[skill] ?? 'auto');
          } else if (step === 3 && nativeSelected()) {
            if (cursor === 0) agents = !agents;
            else mcp = !mcp;
          }
        } else if (name === 'return' || name === 'enter') {
          if (step === 0 && !hosts.size) hint = 'Select at least one assistant.';
          else if (step === 2 && !selected.size) hint = 'Select at least one skill.';
          else if (step === 4) return finish(selection());
          else {
            if (step === 1 && profile !== profiles[cursor]![0]) {
              profile = profiles[cursor]![0];
              selected = preset(profile);
            }
            step++;
            cursor = step === 1 ? profiles.findIndex(([name]) => name === profile) : 0;
          }
        }
        render();
      };
      stdin.on('keypress', onKey);
      stdin.once('end', onEnd);
      stdout.on('resize', render);
      render();
    });
  } finally {
    stdin.setRawMode(wasRaw);
    stdin.pause();
  }
}
