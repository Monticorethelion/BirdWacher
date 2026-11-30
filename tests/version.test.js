import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAME_VERSION } from '../js/save.js';

// The APK's versionName comes from package.json; the Settings sheet shows GAME_VERSION. Keep them in step.
test('package.json version matches GAME_VERSION', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  assert.equal(pkg.version, GAME_VERSION);
});
