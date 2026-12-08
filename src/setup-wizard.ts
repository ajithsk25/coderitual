import { stdin, stdout, env } from 'node:process';
import { emitKeypressEvents } from 'node:readline';
import type { DiscoveryReport } from './core/discovery.js';
import { SKILL_MODES } from './core/config.js';
import type { SkillMode } from './core/config.js';
import type { PublicSkill } from './core/catalog.js';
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
const assistants = [['codex', 'Codex'], ['claude-code', 'Claude Code']] as const;
const profiles = [
  ['Recommended', 'Project discovery, workflow and relevant checks'],
  ['Minimal', 'Project discovery and engineering workflow'],
  ['Strict', 'All skills, with review and verification required'],
  ['Custom', 'Choose your own skills and modes'],
] as const;

type Profile = (typeof profiles)[number][0];

export interface SetupSelection {
  hosts: Agent[];
  modes: Array<[PublicSkill, SkillMode]>;
  agents: boolean;
  mcp: boolean;
}

interface WizardOptions {
  root: string;
  source: string;
  report: DiscoveryReport;
  hosts: Agent[];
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

function plain(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f]/g, '?');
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
  const markers = (checked: boolean) => checked ? '[x]' : '[ ]';
  const signals = [...new Set([...report.technologies, ...report.packageManagers].map(({ name }) => name))];
  const steps = ['Assistants', 'Engineering profile', 'Skills and modes', 'Optional extensions', 'Review and install'];
  const selection = (): SetupSelection => {
    const modes = new Map(selected);
    if (agents) {
      for (const skill of AGENT_SKILLS) if (!modes.has(skill)) {
        modes.set(skill, options.overrides.get(skill) ?? options.defaultMode ?? options.saved[skill] ?? 'auto');
      }
    }
    return { hosts: [...hosts], modes: [...modes], agents, mcp };
  };

  const rows = () => {
    if (step === 0) return assistants.map(([value, label]) => markers(hosts.has(value)) + ' ' + label);
    if (step === 1) return profiles.map(([value, description]) => markers(profile === value) + ' ' + value + '  ' + description);
    if (step === 2) return skills.map(({ group, name, description }) =>
      markers(selected.has(name)) + ' ' + group.padEnd(6) + ' ' + name.padEnd(21) +
      (selected.get(name) ?? '—').padEnd(10) + description);
    if (step === 3) return [
      markers(agents) + ' Specialist agents (includes their supporting skills)',
      markers(mcp) + ' Local MCP server',
    ];
    const plan = selection();
    return [
      'Assistants: ' + plan.hosts.map((host) => assistants.find(([value]) => host === value)?.[1]).join(', '),
      'Specialist agents: ' + (agents ? 'yes' : 'no') + '   Local MCP: ' + (mcp ? 'yes' : 'no'),
      'Catalog: ' + plain(source) + (source.startsWith('https:') ? ' (network access)' : ''),
    ];
  };

  const render = () => {
    if (previousLines) stdout.write('\x1b[' + previousLines + 'A\r\x1b[J');
    const width = Math.max(20, (stdout.columns || 80) - 1);
    const color = env.NO_COLOR === undefined;
    const options = rows();
    const available = Math.max(2, (stdout.rows || 24) - 8);
    // Keep the current row visible without scrolling away the keyboard controls.
    const start = Math.max(0, Math.min(cursor - available + 1, options.length - available));
    const displayed = options.slice(start, start + available).map((row, index) =>
      (step < 4 ? (index + start === cursor ? '> ' : '  ') : '') + row);
    if (step === 4) {
      // The review must show every configured mode even in a narrow terminal.
      const lines = selection().modes.map(([name, mode]) => '  ' + name + '  ' + mode);
      const details = [options[0]!, ...lines, ...options.slice(1)];
      const offset = Math.min(cursor, Math.max(0, details.length - available));
      displayed.splice(0, displayed.length, ...details.slice(offset, offset + available));
      if (details.length > available) displayed.push('Plan lines ' + (offset + 1) + '–' + Math.min(offset + available, details.length) + ' of ' + details.length);
    }
    const text = [
      'CodeRitual  |  Make good engineering a habit.',
      plain(root),
      'Detected: ' + (signals.join(', ') || 'No technology signals'),
      '',
      (step + 1) + '/' + steps.length + '  ' + steps[step],
      ...displayed,
      hint || (step === 4 ? 'Up/Down: review  Enter: install  B: back  Esc: cancel'
        : step === 2 ? 'Up/Down: browse  Space: select  Left/Right: mode  Enter: next  B: back  Esc: cancel'
        : 'Up/Down: browse  Space: select  Enter: next  B: back  Esc: cancel'),
    ];
    for (const [index, line] of text.entries()) {
      const visible = line.length > width ? line.slice(0, width - 1) + '…' : line;
      const accent = index === 0 || index === 4 ? '\x1b[1;36m'
        : line.startsWith('> ') ? '\x1b[1;32m' : '';
      stdout.write((color && accent ? accent + visible + '\x1b[0m' : visible) + '\n');
    }
    previousLines = text.length;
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
          const limit = step === 4 ? selection().modes.length + 2 : rows().length - 1;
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
          } else if (step === 3) {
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
