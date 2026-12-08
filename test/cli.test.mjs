import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

async function workspace(context) {
  const root = await mkdtemp(join(tmpdir(), 'coderitual-cli-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

function run(root, args, input) {
  const result = spawnSync(process.execPath, [cli, ...args, '--project', root], {
    input, encoding: 'utf8', timeout: 10000,
  });
  assert.ifError(result.error);
  return result;
}

test('list and inspect report deterministic local evidence', async (t) => {
  const root = await workspace(t);
  await writeFile(join(root, 'go.mod'), 'module fixture\n');
  const list = run(root, ['list']);
  assert.equal(list.status, 0, list.stderr);
  assert.equal(JSON.parse(list.stdout).length, 12);
  const result = run(root, ['inspect']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).technologies, [{ name: 'Go', path: 'go.mod' }]);
});

test('interactive configuration confirms one mode and preserves host files and comments', async (t) => {
  const root = await workspace(t);
  await mkdir(join(root, '.coderitual'));
  await writeFile(join(root, 'AGENTS.md'), 'Host convention\n');
  const config = join(root, '.coderitual', 'config.yaml');
  await writeFile(config, '# host comment\nversion: 1\nskills: {testing: manual}\nmax_correction_attempts: 0\n');
  const result = run(root, ['interactive'], 'configure\ncode-review\nrequired\nyes\n');
  assert.equal(result.status, 0, result.stderr);
  const updated = await readFile(config, 'utf8');
  assert.match(updated, /host comment/);
  assert.match(updated, /testing: manual/);
  assert.match(updated, /code-review: required/);
  assert.match(updated, /max_correction_attempts: 0/);
  assert.equal(await readFile(join(root, 'AGENTS.md'), 'utf8'), 'Host convention\n');
  assert.equal(run(root, ['configure', 'code-review', 'disabled']).status, 1);
  assert.equal(await readFile(config, 'utf8'), updated);
});

test('rejects malformed config, escaping symlinks, and concurrent configuration', async (t) => {
  const root = await workspace(t);
  const outside = await workspace(t);
  await mkdir(join(root, '.coderitual'));
  const config = join(root, '.coderitual', 'config.yaml');
  await writeFile(config, 'version: 2\n');
  const args = ['configure', 'testing', 'auto', '--yes'];
  assert.match(run(root, args).stderr, /invalid-config/);
  await writeFile(config, 'version: 1\n');
  await writeFile(join(root, '.coderitual', '.config.lock'), '');
  assert.match(run(root, args).stderr, /project-busy/);
  await rm(join(root, '.coderitual', '.config.lock'));
  await rm(config);
  await writeFile(join(outside, 'external.yaml'), 'version: 1\n');
  await symlink(join(outside, 'external.yaml'), config);
  assert.match(run(root, args).stderr, /unsafe-path/);
  assert.equal(await readFile(join(outside, 'external.yaml'), 'utf8'), 'version: 1\n');
});

test('installs and removes an independently tracked skill and preserves local edits', async (t) => {
  const root = await workspace(t);
  const source = await workspace(t);
  await mkdir(join(source, 'code-review'));
  const instructions = '---\nname: code-review\ndescription: Local catalog fixture.\n---\n\nOriginal.\n';
  await writeFile(join(source, 'code-review', 'SKILL.md'), instructions);
  const flags = ['--source', source, '--yes'];
  const install = run(root, ['install', 'code-review', '--agent', 'claude-code', ...flags]);
  assert.equal(install.status, 0, install.stderr);
  const client = join(root, '.claude', 'skills', 'code-review', 'SKILL.md');
  assert.equal(await readFile(client, 'utf8'), instructions);
  const repeated = run(root, ['install', 'code-review', '--agent', 'claude-code', ...flags]);
  assert.equal(repeated.status, 0, repeated.stderr);
  await writeFile(client, instructions + 'Local edit.\n');
  assert.match(run(root, ['remove', 'code-review', ...flags]).stderr, /modified-skill/);
  await writeFile(client, instructions);
  const removal = run(root, ['remove', 'code-review', ...flags]);
  assert.equal(removal.status, 0, removal.stderr);
  await assert.rejects(readFile(client), { code: 'ENOENT' });
  const codexInstall = run(root, ['install', 'code-review', '--agent', 'codex', ...flags]);
  assert.equal(codexInstall.status, 0, codexInstall.stderr);
  assert.equal(await readFile(join(root, '.agents', 'skills', 'code-review', 'SKILL.md'), 'utf8'), instructions);
});

test('host skill symlinks and arbitrary catalog sources are rejected before copying', async (t) => {
  const root = await workspace(t);
  const external = await workspace(t);
  await symlink(external, join(root, '.agents'), 'dir');
  const attempt = run(root, ['install', 'code-review', '--source', external, '--yes']);
  assert.match(attempt.stderr, /unsafe-path/);
  const remote = run(root, ['install', 'code-review', '--source', 'https://example.invalid/catalog', '--yes']);
  assert.match(remote.stderr, /invalid-source/);
  const unscoped = run(root, ['install', 'code-review', '--source',
    'https://github.com/ajithsk25/coderitual/tree/../skills', '--yes']);
  assert.match(unscoped.stderr, /invalid-source/);
});

test('interactive installation shows a scoped plan and respects cancellation', async (t) => {
  const root = await workspace(t);
  const source = await workspace(t);
  await mkdir(join(source, 'testing'));
  const instructions = '---\nname: testing\ndescription: Local catalog fixture.\n---\n';
  await writeFile(join(source, 'testing', 'SKILL.md'), instructions);
  const installed = join(root, '.agents', 'skills', 'testing', 'SKILL.md');
  const args = ['interactive', '--source', source];
  const declined = run(root, args, 'install\ntesting\ncodex\nno\n');
  assert.equal(declined.status, 0, declined.stderr);
  assert.match(declined.stdout, /Install testing for codex/);
  await assert.rejects(readFile(installed), { code: 'ENOENT' });
  const confirmed = run(root, args, 'install\ntesting\ncodex\nyes\n');
  assert.equal(confirmed.status, 0, confirmed.stderr);
  assert.equal(await readFile(installed, 'utf8'), instructions);
});
