import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { parseDocument } from 'yaml';
import { isPublicSkill } from '../dist/core/catalog.js';

test('Claude agent blueprints request existing skills and read-only tools', async () => {
  const directory = new URL('../examples/agents/claude-code/', import.meta.url);
  const files = (await readdir(directory)).filter((name) => name.endsWith('.md'));
  assert.ok(files.length >= 2);
  for (const name of files) {
    const source = await readFile(new URL(name, directory), 'utf8');
    const frontmatter = /^---\n([\s\S]+?)\n---\n/.exec(source);
    assert.ok(frontmatter);
    const document = parseDocument(frontmatter[1], { uniqueKeys: true });
    assert.deepEqual(document.errors, []);
    const profile = document.toJS({ maxAliasCount: 0 });
    assert.equal(profile.name + '.md', name);
    assert.ok(profile.description.trim());
    assert.deepEqual(profile.tools.split(',').map((tool) => tool.trim()).sort(), ['Glob', 'Grep', 'Read']);
    assert.ok(profile.skills.length >= 2 && profile.skills.every(isPublicSkill));
  }
});
