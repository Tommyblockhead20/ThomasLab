// Achievements handed out by hand, for games played before they existed.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AccountStore } from '../../game/server/accounts';

test('an awards file is read once, for people who exist and achievements that do', () => {
  const file = join(mkdtempSync(join(tmpdir(), 'awards-')), 'a.json');
  writeFileSync(file, JSON.stringify({ v: 2, groups: [], accounts: [{ key: 'k', name: 'Ann', achievements: {} }] }));
  writeFileSync(file + '.awards', JSON.stringify([{ name: 'ann', id: 'mm_safe' }, { name: 'Ann', id: 'nope' }, { name: 'Zed', id: 'mm_safe' }]));
  new AccountStore(file);
  assert.ok(!existsSync(file + '.awards'));
  assert.deepEqual(Object.keys(new AccountStore(file).view('k')!.achievements), ['mm_safe']);
});
