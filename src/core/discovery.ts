import { opendir } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { hasCode, readWorkspaceFile, workspaceRoot } from './workspace.js';

const MAX_DEPTH = 3;
const MAX_ENTRIES = 2500;
const SKIP = new Set(['node_modules', 'vendor', 'dist', 'build', 'target', '__pycache__']);
const files: Readonly<Record<string, string>> = {
  'package.json': 'JavaScript',
  'tsconfig.json': 'TypeScript',
  'pyproject.toml': 'Python',
  'requirements.txt': 'Python',
  'pom.xml': 'Java',
  'build.gradle': 'JVM',
  'build.gradle.kts': 'JVM',
  'go.mod': 'Go',
  'Cargo.toml': 'Rust',
};
const lockfiles: Readonly<Record<string, string>> = {
  'package-lock.json': 'npm',
  'npm-shrinkwrap.json': 'npm',
  'pnpm-lock.yaml': 'pnpm',
  'yarn.lock': 'Yarn',
  'bun.lock': 'Bun',
  'bun.lockb': 'Bun',
  'uv.lock': 'uv',
  'poetry.lock': 'Poetry',
  'Pipfile.lock': 'Pipenv',
};
const toolConfigs: readonly [RegExp, string, string][] = [
  [/^(?:\.gitleaks\.toml|gitleaks\.toml|\.gitleaksignore)$/, 'Gitleaks', 'secrets'],
  [/^sonar-project\.properties$/, 'SonarQube', 'static-analysis'],
  [/^(?:osv-scanner\.toml|\.osv-scanner\.toml)$/, 'OSV-Scanner', 'vulnerability'],
  [/^(?:\.trivyignore|trivy\.yaml|trivy\.yml)$/, 'Trivy', 'vulnerability'],
  [/^(?:\.?semgrep\.(?:yml|yaml))$/, 'Semgrep', 'static-analysis'],
  [/^(?:eslint\.config\.[a-z]+|\.eslintrc(?:\.[a-z]+)?)$/, 'ESLint', 'lint'],
  [/^(?:\.prettierrc(?:\.[a-z]+)?|prettier\.config\.[a-z]+)$/, 'Prettier', 'format'],
  [/^(?:pytest\.ini|conftest\.py)$/, 'pytest', 'test'],
  [/^ruff\.toml$/, 'Ruff', 'lint'],
  [/^(?:vitest|jest|playwright|cypress)\.config\.[a-z]+$/i, 'Configured test runner', 'test'],
  [/^(?:dependabot|renovate)\.(?:json|json5|ya?ml)$/, 'Dependency update automation', 'outdated'],
];
const frameworks: Readonly<Record<string, string>> = {
  react: 'React', next: 'Next.js', '@angular/core': 'Angular', '@nestjs/core': 'NestJS',
  vue: 'Vue', svelte: 'Svelte', express: 'Express',
};
const references: readonly [RegExp, string, string][] = [
  [/\bnpm\s+audit\b/i, 'npm audit', 'vulnerability'],
  [/\b(?:npm|pnpm|yarn|bun)\s+outdated\b/i, 'Package-manager outdated', 'outdated'],
  [/\bpip-audit\b/i, 'pip-audit', 'vulnerability'],
  [/\bosv-scanner\b/i, 'OSV-Scanner', 'vulnerability'],
  [/\bgitleaks\b/i, 'Gitleaks', 'secrets'],
  [/\b(?:sonarqube|sonar-scanner|sonarcloud)\b/i, 'SonarQube', 'static-analysis'],
  [/\b(?:trivy|semgrep|ruff|pytest)\b/i, 'Referenced engineering command', 'verification'],
];

export interface Signal {
  name: string;
  path: string;
}

export interface ToolEvidence extends Signal {
  capability: string;
  evidence: 'configuration' | 'reference';
}

/** Inventory of bounded local observations. Evidence never implies tool execution. */
export interface DiscoveryReport {
  technologies: Signal[];
  packageManagers: Signal[];
  workspaces: string[];
  instructions: string[];
  workflows: string[];
  tools: ToolEvidence[];
  limitations: string[];
}

function found(report: DiscoveryReport, tool: string, capability: string, path: string, evidence: ToolEvidence['evidence']): void {
  report.tools.push({ name: tool, capability, path, evidence });
}

function addReferences(report: DiscoveryReport, text: string, path: string): void {
  for (const [pattern, tool, capability] of references) {
    if (pattern.test(text)) found(report, tool, capability, path, 'reference');
  }
}

async function inspectManifest(report: DiscoveryReport, root: string, path: string): Promise<void> {
  try {
    const manifest: unknown = JSON.parse(await readWorkspaceFile(root, path));
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error();
    const entry = manifest as Record<string, unknown>;
    if (Array.isArray(entry.workspaces) || (entry.workspaces && typeof entry.workspaces === 'object')) {
      report.workspaces.push(path);
    }
    if (typeof entry.packageManager === 'string') {
      const declared = /^(npm|pnpm|yarn|bun)(?:@[^ ]+)?$/.exec(entry.packageManager)?.[1];
      if (declared) report.packageManagers.push({ name: declared, path });
    }
    for (const section of [entry.dependencies, entry.devDependencies]) {
      if (!section || typeof section !== 'object' || Array.isArray(section)) continue;
      for (const name of Object.keys(section)) {
        if (Object.hasOwn(frameworks, name)) {
          const framework = frameworks[name]!;
          if (!report.technologies.some((item) => item.name === framework && item.path === path)) {
            report.technologies.push({ name: framework, path });
          }
        }
      }
    }
    if (entry.scripts && typeof entry.scripts === 'object' && !Array.isArray(entry.scripts)) {
      for (const value of Object.values(entry.scripts)) {
        if (typeof value === 'string') addReferences(report, value, path);
      }
    }
  } catch {
    report.limitations.push('Unable to inspect manifest ' + path + '.');
  }
}

/** Discover project evidence without running programs, reading secret files, or using the network. */
export async function discoverWorkspace(input: string): Promise<DiscoveryReport> {
  const root = await workspaceRoot(input);
  const report: DiscoveryReport = {
    technologies: [], packageManagers: [], workspaces: [], instructions: [], workflows: [], tools: [], limitations: [],
  };
  let visited = 0;
  async function walk(folder: string, depth: number): Promise<void> {
    try {
      const directory = await opendir(join(root, folder));
      for await (const entry of directory) {
        if (++visited > MAX_ENTRIES) return;
        const name = entry.name;
        const path = folder ? folder + '/' + name : name;
        if (entry.isDirectory() && depth < MAX_DEPTH && !SKIP.has(name) &&
            (!name.startsWith('.') || ['.github', '.circleci'].includes(name))) {
          await walk(path, depth + 1);
        }
        if (!entry.isFile()) continue;
        if (Object.hasOwn(files, name)) report.technologies.push({ name: files[name]!, path });
        if (Object.hasOwn(lockfiles, name)) report.packageManagers.push({ name: lockfiles[name]!, path });
        if (['AGENTS.md', 'AGENTS.override.md', 'CLAUDE.md'].includes(name)) report.instructions.push(path);
        if (['pnpm-workspace.yaml', 'go.work'].includes(name)) report.workspaces.push(path);
        if (name === 'package.json') await inspectManifest(report, root, path);
        for (const [pattern, tool, capability] of toolConfigs) {
          if (pattern.test(name)) found(report, tool, capability, path, 'configuration');
        }
        if (/^(?:\.github\/workflows\/[^/]+\.ya?ml|\.gitlab-ci\.ya?ml|\.circleci\/config\.yml)$/.test(path)) {
          report.workflows.push(path);
          try {
            addReferences(report, await readWorkspaceFile(root, path), path);
          } catch {
            report.limitations.push('Unable to inspect workflow ' + path + '.');
          }
        }
      }
    } catch (error) {
      if (!folder || !hasCode(error, 'EACCES') && !hasCode(error, 'ENOENT')) throw error;
      report.limitations.push('Unable to inspect directory ' + folder + '.');
    }
  }
  await walk('', 0);
  if (visited > MAX_ENTRIES) report.limitations.push('Directory entry limit reached.');
  report.limitations.push('Inspection is bounded to depth ' + MAX_DEPTH + ' and skips dependency and hidden directories except supported CI paths.');
  const managersByDirectory = new Map<string, Set<string>>();
  for (const { name, path } of report.packageManagers) {
    const directory = posix.dirname(path);
    const managers = managersByDirectory.get(directory) ?? new Set<string>();
    managers.add(name);
    managersByDirectory.set(directory, managers);
  }
  for (const [directory, managers] of managersByDirectory) {
    if (managers.size > 1) report.limitations.push('Multiple package-manager signals in ' + directory + '.');
  }
  if (!report.technologies.length) report.limitations.push('No recognized technology evidence was found.');
  const order = (left: Signal, right: Signal): number => left.path.localeCompare(right.path, 'en') ||
    left.name.localeCompare(right.name, 'en');
  report.technologies.sort(order);
  report.packageManagers.sort(order);
  report.tools = report.tools.sort(order).filter((item, index, items) =>
    !index || items[index - 1]!.path !== item.path || items[index - 1]!.name !== item.name ||
    items[index - 1]!.capability !== item.capability || items[index - 1]!.evidence !== item.evidence);
  for (const list of [report.workspaces, report.instructions, report.workflows, report.limitations]) list.sort();
  return report;
}
