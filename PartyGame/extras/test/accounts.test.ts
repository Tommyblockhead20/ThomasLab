import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { AccountStore } from '../../game/server/accounts';
import { Room } from '../../game/server/framework/room';
import { seen as askedAnywhere } from '../../game/server/seen';
import { BANK } from '../../game/shared/kingskill-rules';

test('a host-opened group saves players by name; guests and the TV stay unsaved', () => {
  const directory = mkdtempSync(join(tmpdir(), 'party-accounts-'));
  const path = join(directory, 'accounts.json');
  const accounts = new AccountStore(path);
  const room = new Room('TEST', { accounts, emitTo: () => {} }, false, 27);
  try {
    const before = room.addPlayer('Bob', 'bob-phone');
    assert.equal(room.snapshot(before).account, null, 'no group open: guest');
    assert.throws(() => room.host('groupSignIn', { password: 'nope' }));
    room.host('groupSignIn', { create: true, name: 'Crew', password: 'test-group-pw' });
    assert.equal(room.snapshot(null).group?.name, 'Crew');
    const signed = room.addPlayer('Alice', 'alice-phone');
    room.gameId = 'botched';
    room.start();
    room.scores.set(signed.id, 10);
    room.finish({ headline: 'Done', awards: [], achievements: { [signed.id]: ['bt_stock', 'sk_win'] } });
    assert.equal(room.snapshot(signed).account?.gamesPlayed, 1);
    assert.ok(room.snapshot(signed).account?.achievements.bt_stock);
    assert.equal(room.snapshot(signed).account?.achievements.sk_win, undefined);
    assert.equal(room.snapshot(before).account?.gamesPlayed, 1, 'players already in the room join the group too');
    assert.equal(room.snapshot(null).account, null);
    assert.ok(!readFileSync(path, 'utf8').includes('test-group-pw'));

    const restored = new AccountStore(path);
    assert.equal(restored.groupSignIn('wrong'), null);
    const g = restored.groupSignIn('test-group-pw');
    assert.equal(g?.name, 'Crew');
    const alice = restored.member(g!.id, 'ALICE');
    assert.equal(restored.view(alice?.key)?.history[0].game, 'botched');
    assert.equal(restored.view(alice?.key)?.wins, 1);
    assert.throws(() => restored.groupCreate('Other', 'test-group-pw'), /already uses/);
    const other = restored.groupCreate('Other', 'other-pw');
    assert.equal(restored.view(restored.member(other.id, 'Alice')?.key)?.gamesPlayed, 0, 'groups are separate');
  } finally {
    room.dispose();
    unlinkSync(path);
    rmdirSync(directory);
  }
});

test('a group never gets the same question again until the pool runs out, even on another night', () => {
  const directory = mkdtempSync(join(tmpdir(), 'party-used-'));
  const path = join(directory, 'accounts.json');
  const night = (seed: number, password: string, create = false) => {
    const accounts = new AccountStore(path);
    const room = new Room('TEST', { accounts, emitTo: () => {} }, false, seed);
    room.host('groupSignIn', { password, create, name: password });
    return room;
  };
  try {
    const seen = new Set<string>();
    const small = Object.keys(BANK).map((c) => [c, BANK[c].filter((q) => q.difficulty === 'easy')] as const).sort((a, b) => a[1].length - b[1].length)[0];
    const size = small[1].length;
    const play = (room: Room, times: number) => {
      for (const n of ['Ann', 'Bo', 'Cy']) room.addPlayer(n, n);
      room.gameId = 'kingskill';
      room.start();
      const g = room.game as any;
      g.cat = small[0];
      const got: string[] = Array.from({ length: times }, () => g.draw('easy').id);
      room.toLobby();
      room.dispose();
      return got;
    };
    const half = Math.floor(size / 2);
    for (const id of play(night(1, 'crew-one', true), half)) assert.ok(!seen.has(id)), seen.add(id);
    for (const id of play(night(1, 'crew-one'), size - half)) assert.ok(!seen.has(id), 'not asked on the first night'), seen.add(id);
    assert.equal(seen.size, size, 'every question came up once');
    assert.equal(play(night(2, 'crew-one'), 1).length, 1, 'then the pool starts over');
    // Who Knew: a second night (after a server restart) asks this group different things about themselves.
    const asks = (seed: number) => {
      askedAnywhere.load();
      const room = night(seed, 'crew-one');
      for (const n of ['Ann', 'Bo', 'Cy', 'Di']) room.addPlayer(n, n);
      room.gameId = 'whoknew';
      room.start();
      (room.game as any).startAsk();
      const list: string[] = [...(room.game as any).askList];
      room.toLobby();
      room.dispose();
      return list;
    };
    const first = asks(8), second = asks(8);
    assert.ok(first.length >= 5);
    assert.ok(!second.some((id) => first.includes(id)), 'nothing asked twice');
    const other = night(3, 'crew-two', true);
    assert.equal(other.used_('kingskill').size, 0, 'another group has its own history');
    other.dispose();
  } finally {
    unlinkSync(path);
    rmdirSync(directory);
  }
});
