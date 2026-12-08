import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const repository = fileURLToPath(new URL('..', import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(command, args, cwd, { input, success = true } = {}) {
  const result = spawnSync(command, args, { cwd, env: { ...process.env, CODEX_HOME: join(cwd, 'unused-codex-home') }, encoding: 'utf8', input, timeout: 45_000 });
  assert.ifError(result.error);
  assert.equal(result.status === 0, success, result.stdout + result.stderr);
  return result.stdout + result.stderr;
}

test('packaged executable supports installation and the full project lifecycle', (context) => {
  const scratch = mkdtempSync(join(tmpdir(), 'coderitual-package-'));
  context.after(() => rmSync(scratch, { recursive: true, force: true }));
  const [manifest] = JSON.parse(run(npm, ['pack', '--ignore-scripts', '--json', '--pack-destination', scratch], repository));
  const files = manifest.files.map(({ path }) => path);
  assert.equal(files.filter((path) => /^skills\/[^/]+\/SKILL\.md$/.test(path)).length, 12);
  for (const path of ['dist/cli.js', 'dist/mcp.js', 'LICENSE', 'README.md']) assert.ok(files.includes(path), path);
  assert.equal(files.some((path) => /^(src|test|\.agents|evals)\//.test(path)), false);

  const installation = join(scratch, 'installation');
  mkdirSync(installation);
  // A clean runner may have cached tarballs but still need registry metadata to resolve them.
  run(npm, ['install', '--prefer-offline', '--ignore-scripts', '--no-audit', '--no-fund', join(scratch, manifest.filename)], installation);
  const installed = join(installation, 'node_modules', 'coderitual');
  const bundledTar = join(installed, 'node_modules', 'tar', 'package.json');
  assert.equal(JSON.parse(readFileSync(bundledTar, 'utf8')).version, '8.1.2');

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
  const init = ['init', '--yes', '--agent', 'codex', '--skills', 'project-discovery', '--mode', 'required', '--agents', '--mcp', ...source];
  assert.match(run(process.execPath, [executable, ...init], nested), /setup complete/);
  const hostConfig = join(host, '.coderitual', 'config.yaml');
  const installedSkill = join(host, '.agents', 'skills', 'project-discovery', 'SKILL.md');
  assert.match(readFileSync(hostConfig, 'utf8'), /required/);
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
  const choices = 'claude-code\nproject-discovery\ndisabled\nno\nyes\n';
  cli(guided, { input: choices + 'no\n' });
  assert.deepEqual(JSON.parse(readFileSync(mcp, 'utf8')), existing);
  assert.equal(existsSync(join(claude, '.coderitual')), false);
  assert.match(cli(guided, { input: choices + 'yes\n' }), /setup complete/);
  assert.match(readFileSync(join(claude, '.coderitual', 'config.yaml'), 'utf8'), /disabled/);
  assert.deepEqual(JSON.parse(readFileSync(mcp, 'utf8')).mcpServers.other, existing.mcpServers.other);
  const edited = JSON.parse(readFileSync(mcp, 'utf8'));
  edited.mcpServers.coderitual.command = 'user-edited';
  writeFileSync(mcp, JSON.stringify(edited));
  cli(['uninstall', '--project', claude, '--yes', ...source]);
  assert.deepEqual(JSON.parse(readFileSync(mcp, 'utf8')), edited);
});
