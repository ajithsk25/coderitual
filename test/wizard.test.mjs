import assert from 'node:assert/strict';
import test from 'node:test';
import { profileModes } from '../dist/setup-wizard.js';
import { PUBLIC_SKILLS } from '../dist/core/catalog.js';
import { columns, fit, terminalText } from '../dist/terminal-style.js';

test('profiles cover the catalog and use technology evidence for optional defaults', () => {
  const empty = { technologies: [], packageManagers: [] };
  const nodeProject = {
    technologies: [{ name: 'TypeScript', path: 'tsconfig.json' }],
    packageManagers: [{ name: 'npm', path: 'package-lock.json' }],
  };
  assert.deepEqual([...profileModes('Minimal', empty)], [
    ['project-discovery', 'auto'], ['engineering-workflow', 'auto'],
  ]);
  assert.equal(profileModes('Recommended', empty).has('dependency-audit'), false);
  const recommended = profileModes('Recommended', nodeProject);
  assert.equal(recommended.get('dependency-audit'), 'auto');
  assert.equal(recommended.get('testing'), 'auto');
  assert.equal(recommended.get('code-review'), 'manual');
  const strict = profileModes('Strict', empty);
  assert.deepEqual([...strict.keys()].sort(), [...PUBLIC_SKILLS].sort());
  assert.equal(strict.get('quality-check'), 'required');
  assert.equal(strict.get('security-review'), 'required');
  assert.equal(profileModes('Custom', nodeProject).size, 0);
});

test('terminal width counts cells and clipping preserves style boundaries', () => {
  assert.equal(columns('a界e\u0301'), 4);
  assert.equal(columns('\x1b[36ma界\x1b[0m'), 3);
  assert.equal(fit('\x1b[36ma界bc\x1b[0m', 4), '\x1b[36ma界…\x1b[0m');
  assert.equal(terminalText('path\u001b[31m'), 'path?[31m');
});
