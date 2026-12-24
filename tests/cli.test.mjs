import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';

let dir;
const at = path => join(dir, path);
const run = () => spawnSync(process.execPath, [at('scripts/build-tokens.mjs')], { encoding: 'utf8' });
const edit = (path, from, to) => writeFileSync(at(path), readFileSync(at(path), 'utf8').replace(from, to));

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'avrodaci-'));
  for (const folder of ['scripts', 'tokens', 'themes']) cpSync(folder, at(folder), { recursive: true });
});
afterEach(() => rmSync(dir, { recursive: true }));

test('the build writes both files, also when dist is not there yet', () => {
  expect(run().status).toBe(0);
  expect(readFileSync(at('dist/tokens.css'), 'utf8')).toContain('--av-canvas');
  expect(JSON.parse(readFileSync(at('dist/tokens.json'), 'utf8')).prefix).toBe('av');
});

test('a mistake fails the build with one readable message, and writes nothing', () => {
  edit('themes/matcha.json', '{matcha.jade}"', '{matcha.jaed}"');
  const { status, stderr } = run();
  expect(status).toBe(1);
  expect(stderr).toMatch(/^Build berhenti, 1 masalah:\n- tema matcha: "action-bg" menunjuk ke \{matcha\.jaed\}.*\n$/);
  expect(existsSync(at('dist'))).toBe(false);
});

test('a typo in the json itself names the file', () => {
  edit('themes/tactile.json', '",', '"');
  const { status, stderr } = run();
  expect(status).toBe(1);
  expect(stderr).toMatch(/^themes\/tactile\.json: .*\n$/);
});
