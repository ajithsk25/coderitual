import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { PUBLIC_SKILLS, isPublicSkill } from '../dist/core/catalog.js';
import { parseProjectConfig, readProjectConfig, selectActivity } from '../dist/core/config.js';
import { discoverWorkspace } from '../dist/core/discovery.js';
import { readWorkspaceFile, workspaceRoot } from '../dist/core/workspace.js';

async function workspace(context) {
  const directory = await mkdtemp(join(tmpdir(), 'coderitual-core-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  return await workspaceRoot(directory);
}

async function write(root, path, contents) {
  const file = join(root, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, contents);
}

test('catalog allowlist matches the public directories', async () => {
  assert.deepEqual([...PUBLIC_SKILLS], (await readdir(new URL('../skills', import.meta.url))).sort());
  assert.ok(isPublicSkill('testing'));
  assert.equal(isPublicSkill('../testing'), false);
});

test('optional config defaults and versioned mode, tool and approval preferences', async (t) => {
  const root = await workspace(t);
  assert.deepEqual(await readProjectConfig(root), {
    present: false, config: { version: 1, skills: {}, tools: {}, approvals: {}, max_correction_attempts: 1 },
  });
  await write(root, '.coderitual/config.yaml', [
    'version: 1',
    'skills: {testing: manual, quality-check: required, debugging: auto, code-review: disabled}',
    'tools: {quality-check: make check}',
    'git: {workflow: feature branch}',
    'approvals: {push: required}',
    'max_correction_attempts: 0',
  ].join('\n'));
  const result = await readProjectConfig(root);
  assert.equal(result.present, true);
  assert.equal(result.config.max_correction_attempts, 0);
  assert.equal(result.config.skills.testing, 'manual');
  assert.equal(result.config.tools['quality-check'], 'make check');
  assert.equal(result.config.approvals.push, 'required');
});

test('invalid YAML, aliases, prototype keys and unsupported settings fail without source disclosure', () => {
  for (const source of [
    'version: 2',
    'version: 1\nversion: 1',
    'version: 1\nskills: {testing: unknown-sensitive-value}',
    'version: 1\nskills: {constructor: auto}',
    'version: 1\nskills: {testing: &mode auto, debugging: *mode}',
    'version: 1\ngit: !!timestamp 2026-12-07',
    'version: 1\nmax_correction_attempts: -1',
    'version: 1\nmax_correction_attempts: 9007199254740992',
  ]) {
    assert.throws(() => parseProjectConfig(source), (error) =>
      error.code === 'invalid-config' && !error.message.includes('unknown-sensitive-value'));
  }
});

test('selection preserves mandatory policy and still requires authorization', () => {
  const base = { mandatory: false, applicable: true, requested: false, authorized: true };
  assert.equal(selectActivity('auto', base), 'selected');
  assert.equal(selectActivity('auto', { ...base, applicable: false }), 'not-applicable');
  assert.equal(selectActivity('manual', base), 'not-run');
  assert.equal(selectActivity('manual', { ...base, requested: true }), 'selected');
  assert.equal(selectActivity('disabled', base), 'disabled');
  assert.equal(selectActivity('disabled', { ...base, mandatory: true }), 'selected');
  assert.equal(selectActivity('required', { ...base, authorized: false }), 'pending-approval');
});

test('workspace reads reject traversal, external symlinks, and oversized data', async (t) => {
  const root = await workspace(t);
  const external = await workspace(t);
  await write(external, 'private.txt', 'secret-fixture');
  await write(root, 'data.txt', '12345');
  await symlink(join(external, 'private.txt'), join(root, 'external-link'));
  await assert.rejects(readWorkspaceFile(root, '../private.txt'), { code: 'outside-workspace' });
  await assert.rejects(readWorkspaceFile(root, 'external-link'), { code: 'outside-workspace' });
  await assert.rejects(readWorkspaceFile(root, 'data.txt', 4), { code: 'invalid-evidence' });
  assert.equal(await readWorkspaceFile(root, 'data.txt', 5), '12345');
});

test('discovery adapts across workspaces, reports tool evidence, and never emits file content', async (t) => {
  const root = await workspace(t);
  await write(root, 'package.json', '{"packageManager":"pnpm@10","workspaces":["apps/*"]}');
  await write(root, 'pnpm-lock.yaml', 'lockfileVersion: "9"');
  await write(root, 'package-lock.json', '{}');
  await write(root, 'apps/web/package.json',
    '{"dependencies":{"react":"*"},"scripts":{"audit":"npm audit","update":"pnpm outdated PRIVATE_SENTINEL"}}');
  await write(root, 'services/api/pyproject.toml', '[project]');
  await write(root, 'services/worker/go.mod', 'module test');
  await write(root, 'apps/web/tsconfig.json', '{}');
  await write(root, 'services/java/pom.xml', '<project/>');
  await write(root, 'services/jvm/build.gradle.kts', '// fixture');
  await write(root, 'services/rust/Cargo.toml', '[package]');
  await write(root, 'services/api/AGENTS.md', 'PRIVATE_SENTINEL');
  await write(root, '.gitleaks.toml', 'PRIVATE_SENTINEL');
  await write(root, 'sonar-project.properties', 'sonar.token=PRIVATE_SENTINEL');
  await write(root, '.github/workflows/ci.yml', 'run: pip-audit && osv-scanner');
  await write(root, 'node_modules/private/package.json', '{broken');
  await write(root, '.env', 'PRIVATE_SENTINEL');
  const report = await discoverWorkspace(root);
  for (const tech of ['JavaScript', 'TypeScript', 'React', 'Python', 'Go', 'Java', 'JVM', 'Rust']) {
    assert.ok(report.technologies.some((signal) => signal.name === tech), tech);
  }
  for (const tool of ['Gitleaks', 'SonarQube', 'npm audit', 'Package-manager outdated', 'pip-audit', 'OSV-Scanner']) {
    assert.ok(report.tools.some((signal) => signal.name === tool), tool);
  }
  assert.deepEqual(report.instructions, ['services/api/AGENTS.md']);
  assert.ok(report.limitations.some((message) => message.startsWith('Multiple package-manager signals')));
  assert.equal(JSON.stringify(report).includes('PRIVATE_SENTINEL'), false);
  assert.equal(JSON.stringify(report).includes('node_modules'), false);
  assert.equal(await readFile(join(root, '.env'), 'utf8'), 'PRIVATE_SENTINEL');
});

test('unrecognized and malformed projects expose limitations rather than invented tooling', async (t) => {
  const root = await workspace(t);
  assert.match((await discoverWorkspace(root)).limitations.join(' '), /No recognized technology/);
  await write(root, 'package.json', '{broken');
  assert.match((await discoverWorkspace(root)).limitations.join(' '), /Unable to inspect manifest/);
});
