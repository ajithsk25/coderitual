import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repository = fileURLToPath(new URL('..', import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(command, args, cwd, { input, success = true, stdoutOnly = false } = {}) {
  const result = spawnSync(command, args, { cwd, env: { ...process.env, CODEX_HOME: join(cwd, 'unused-codex-home') }, encoding: 'utf8', input, timeout: 45_000 });
  assert.ifError(result.error);
  assert.equal(result.status === 0, success, result.stdout + result.stderr);
  return stdoutOnly ? result.stdout : result.stdout + result.stderr;
}

test('packaged executable supports installation and the full project lifecycle', (context) => {
  const scratch = mkdtempSync(join(tmpdir(), 'coderitual-package-'));
  context.after(() => rmSync(scratch, { recursive: true, force: true }));
  const [manifest] = JSON.parse(run(npm, ['pack', '--ignore-scripts', '--json', '--pack-destination', scratch], repository, { stdoutOnly: true }));
  const files = manifest.files.map(({ path }) => path);
  assert.equal(files.filter((path) => /^skills\/[^/]+\/SKILL\.md$/.test(path)).length, 12);
  for (const path of ['dist/cli.js', 'dist/mcp.js', 'LICENSE', 'README.md']) assert.ok(files.includes(path), path);
  assert.equal(files.some((path) => /^(src|test|\.agents|evals)\//.test(path)), false);

  const installation = join(scratch, 'installation');
  mkdirSync(installation);
  // A clean runner may have cached tarballs but still need registry metadata to resolve them.
  run(npm, ['install', '--prefer-offline', '--ignore-scripts', '--no-audit', '--no-fund', join(scratch, manifest.filename)], installation);
  const installed = join(installation, 'node_modules', 'coderitual');
  // Bundled dependencies must satisfy their own declared ranges after a consumer install.
  // The downstream lock must agree with the actual bundle, not an incompatible root override.
  run(npm, ['ls', '--all', '--json'], installation);
  const sourceLock = JSON.parse(readFileSync(join(repository, 'package-lock.json'), 'utf8')).packages;
  const consumerLock = JSON.parse(readFileSync(join(installation, 'package-lock.json'), 'utf8')).packages;
  for (const name of ['skills', 'tar']) {
    const version = JSON.parse(readFileSync(join(installed, 'node_modules', name, 'package.json'), 'utf8')).version;
    assert.equal(version, sourceLock[`node_modules/${name}`].version, `Bundled ${name} must match the source lock`);
    assert.equal(consumerLock[`node_modules/coderitual/node_modules/${name}`]?.version, version,
      `Consumer lock must describe the installed ${name}`);
  }

  // Exercise npm's executable resolution with the project separate from the package and source checkout.
  const host = join(scratch, 'host');
  const nested = join(host, 'src');
  const catalog = join(scratch, 'catalog');
  mkdirSync(nested, { recursive: true });
  mkdirSync(join(host, '.git'));
  mkdirSync(join(host, '.codex'));
  cpSync(join(installed, 'skills'), join(catalog, 'skills'), { recursive: true });
  const cli = (args, options) => run(npm, ['exec', '--offline', '--prefix', installation, '--',
    'coderitual', ...args, ...(!args.includes('--project') ? ['--project', host] : [])], nested, options);
  const executable = join(installed, 'dist', 'cli.js');

  const instructions = join(host, 'AGENTS.md');
  const config = join(host, '.codex', 'config.toml');
  const original = 'model = "example"\n';
  writeFileSync(instructions, 'Host instructions\n');
  writeFileSync(config, original);
  const source = ['--source', catalog];
  const init = ['init', '--yes', '--agent', 'codex', '--skills', 'project-discovery', '--mode', 'required', '--skill-modes', 'code-review=manual', '--agents', '--mcp', ...source];
  assert.match(run(process.execPath, [executable, ...init], nested), /setup complete/);
  const hostConfig = join(host, '.coderitual', 'config.yaml');
  const installedSkill = join(host, '.agents', 'skills', 'project-discovery', 'SKILL.md');
  assert.match(readFileSync(hostConfig, 'utf8'), /project-discovery: required/);
  assert.match(readFileSync(hostConfig, 'utf8'), /code-review: manual/);
  assert.match(readFileSync(config, 'utf8'), /\[mcp_servers.coderitual\]/);
  const firstConfig = readFileSync(config, 'utf8');
  cli(init);
  assert.equal(readFileSync(config, 'utf8'), firstConfig);
  assert.match(cli(['status', ...source]), /project-discovery/);
  assert.match(cli(['doctor', ...source]), /"warnings": \[\]/);
  cli(['configure', 'project-discovery', 'manual', '--yes']);
  assert.match(readFileSync(hostConfig, 'utf8'), /manual/);
  const revised = readFileSync(installedSkill, 'utf8') + '\nCatalog update.\n';
  writeFileSync(join(catalog, 'skills', 'project-discovery', 'SKILL.md'), revised);
  cli(['update', 'project-discovery', '--yes', ...source]);
  assert.equal(readFileSync(installedSkill, 'utf8'), revised);
  cli(['remove', 'project-discovery', '--yes', ...source]);
  assert.equal(existsSync(installedSkill), false);
  cli(['install', 'project-discovery', '--yes', ...source]);
  writeFileSync(installedSkill, revised + '\nHost change.\n');
  assert.match(cli(['update', 'project-discovery', '--yes', ...source], { success: false }), /modified|changed/i);
  cli(['uninstall', '--yes', ...source]);
  cli(['uninstall', '--yes', ...source]);
  assert.equal(readFileSync(config, 'utf8'), original);
  assert.equal(readFileSync(instructions, 'utf8'), 'Host instructions\n');
  assert.match(readFileSync(installedSkill, 'utf8'), /Host change/);
  assert.match(readFileSync(hostConfig, 'utf8'), /manual/);

  const claude = join(scratch, 'claude');
  mkdirSync(claude);
  const mcp = join(claude, '.mcp.json');
  const existing = { mcpServers: { other: { command: 'example' } } };
  writeFileSync(mcp, JSON.stringify(existing));
  const guided = ['init', '--project', claude, ...source];
  const choices = 'both\nproject-discovery,quality-check,code-review,dependency-audit\nno\nyes\nauto\nrequired\nmanual\ndisabled\n';
  cli(guided, { input: choices + 'no\n' });
  assert.deepEqual(JSON.parse(readFileSync(mcp, 'utf8')), existing);
  assert.equal(existsSync(join(claude, '.coderitual')), false);
  assert.match(cli(guided, { input: choices + 'yes\n' }), /setup complete/);
  for (const path of ['.agents', '.claude']) {
    assert.ok(existsSync(join(claude, path, 'skills', 'project-discovery', 'SKILL.md')));
  }
  assert.match(readFileSync(join(claude, '.codex', 'config.toml'), 'utf8'), /mcp_servers.coderitual/);
  const configured = readFileSync(join(claude, '.coderitual', 'config.yaml'), 'utf8');
  for (const pair of ['project-discovery: auto', 'quality-check: required', 'code-review: manual', 'dependency-audit: disabled']) {
    assert.ok(configured.includes(pair), pair);
  }
  assert.match(cli(['init', '--project', claude, '--yes', '--skill-modes', 'code-review=required', ...source],
    { success: false }), /only for skills selected/);
  assert.deepEqual(JSON.parse(readFileSync(mcp, 'utf8')).mcpServers.other, existing.mcpServers.other);
  const secondary = join(claude, '.claude', 'skills', 'code-review', 'SKILL.md');
  const secondaryOriginal = readFileSync(secondary, 'utf8');
  writeFileSync(secondary, secondaryOriginal + '\nLocal review rules.\n');
  assert.match(cli(['update', 'code-review', '--project', claude, '--yes', ...source], { success: false }), /modified/);
  assert.match(cli(['remove', 'code-review', '--project', claude, '--yes', ...source], { success: false }), /modified/);
  assert.match(readFileSync(secondary, 'utf8'), /Local review rules/);
  writeFileSync(secondary, secondaryOriginal);
  const edited = JSON.parse(readFileSync(mcp, 'utf8'));
  edited.mcpServers.coderitual.command = 'user-edited';
  writeFileSync(mcp, JSON.stringify(edited));
  cli(['uninstall', '--project', claude, '--yes', ...source]);
  assert.deepEqual(JSON.parse(readFileSync(mcp, 'utf8')), edited);
  assert.equal(existsSync(join(claude, '.codex', 'config.toml')), false);
  assert.equal(existsSync(join(claude, '.claude', 'skills', 'project-discovery', 'SKILL.md')), false);
  assert.equal(existsSync(join(claude, '.agents', 'skills', 'project-discovery', 'SKILL.md')), false);

  const portable = join(scratch, 'portable');
  mkdirSync(portable);
  const portableInit = ['init', '--project', portable, '--yes', '--agent', 'portable', ...source];
  assert.match(cli([...portableInit, '--mcp'], { success: false }), /manual-integrations/);
  assert.equal(existsSync(join(portable, '.coderitual')), false);
  cli(portableInit);
  cli(portableInit);
  assert.ok(existsSync(join(portable, '.agents', 'skills', 'project-discovery', 'SKILL.md')));
  for (const path of ['.codex', '.claude', '.mcp.json']) assert.equal(existsSync(join(portable, path)), false);
  cli(['uninstall', '--project', portable, '--yes', ...source]);
  assert.equal(existsSync(join(portable, '.agents', 'skills', 'project-discovery', 'SKILL.md')), false);
});
