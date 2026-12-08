import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { PUBLIC_SKILLS } from '../dist/core/catalog.js';
import { discoverWorkspace } from '../dist/core/discovery.js';

const entry = fileURLToPath(new URL('../dist/mcp.js', import.meta.url));

async function workspace(context) {
  const root = await mkdtemp(join(tmpdir(), 'coderitual-mcp-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

async function connect(context, root) {
  const client = new Client({ name: 'coderitual-test', version: '1.0.0' });
  const transport = new StdioClientTransport({
    command: process.execPath, args: [entry, '--project', root], stderr: 'pipe',
  });
  const diagnostics = [];
  transport.stderr.on('data', (data) => diagnostics.push(String(data)));
  context.after(async () => {
    await client.close();
    assert.deepEqual(diagnostics, []);
  });
  await client.connect(transport);
  return client;
}

test('local stdio advertises only read-only tools and shares core evidence', async (t) => {
  const root = await workspace(t);
  await writeFile(join(root, 'package.json'), '{"packageManager":"npm@11","scripts":{"audit":"npm audit PRIVATE_FIXTURE"}}');
  await mkdir(join(root, '.coderitual'));
  await writeFile(join(root, '.coderitual', 'config.yaml'),
    'version: 1\nskills: {testing: disabled}\ntools: {testing: PRIVATE_FIXTURE}\nmax_correction_attempts: 0\n');
  const client = await connect(t, root);
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(),
    ['discover_project', 'get_skill_modes', 'list_public_skills', 'select_activity']);
  assert.ok(tools.every((tool) => tool.annotations.readOnlyHint && !tool.annotations.openWorldHint));
  const list = await client.callTool({ name: 'list_public_skills' });
  assert.deepEqual(list.structuredContent.skills, PUBLIC_SKILLS);
  const discovery = await client.callTool({ name: 'discover_project' });
  assert.deepEqual(discovery.structuredContent.report, await discoverWorkspace(root));
  const modes = await client.callTool({ name: 'get_skill_modes' });
  assert.equal(modes.structuredContent.skills.testing, 'disabled');
  assert.equal(modes.structuredContent.skills.debugging, 'auto');
  assert.equal(modes.structuredContent.maxCorrectionAttempts, 0);
  assert.doesNotMatch(JSON.stringify([discovery, modes]), /PRIVATE_FIXTURE/);
  const selection = await client.callTool({
    name: 'select_activity',
    arguments: { skill: 'testing', mandatory: true, applicable: true, requested: false, authorized: false },
  });
  assert.equal(selection.structuredContent.decision, 'pending-approval');
});

test('stdio rejects cross-workspace requests and path escapes without exposing values', async (t) => {
  const root = await workspace(t);
  const external = await workspace(t);
  await mkdir(join(root, '.coderitual'));
  await writeFile(join(external, 'config.yaml'), 'version: 1\ntools: {testing: PRIVATE_FIXTURE}\n');
  await symlink(join(external, 'config.yaml'), join(root, '.coderitual', 'config.yaml'));
  const client = await connect(t, root);
  const result = await client.callTool({ name: 'get_skill_modes' });
  assert.equal(result.isError, true);
  assert.match(JSON.stringify(result), /outside-workspace/);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE_FIXTURE/);
  const invalid = await client.callTool({ name: 'discover_project', arguments: { project: external } });
  assert.equal(invalid.isError, true);
});
