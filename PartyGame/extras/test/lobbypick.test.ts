import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRoom } from './harness';
import { currentPace, GAMES } from '../../game/shared/games';

test('votes, vetoes and picks in the lobby', () => {
  const { room, players } = makeRoom(5, 3, 'whoknew');
  const [a, b, c] = players;
  room.action(a, 'vote', { gameId: 'plothand' });
  room.action(b, 'vote', { gameId: 'plothand' });
  room.action(c, 'vote', { gameId: 'whoknew' });
  room.action(c, 'veto', { gameId: 'plothand' });
  const pick = room.snapshot(a).pick;
  assert.equal(pick.votes.plothand, 2);
  assert.equal(pick.myVote, 'plothand');
  // plothand is vetoed, so the top vote is whoknew
  room.host('pickNext', { how: 'top' });
  assert.equal(room.gameId, 'whoknew');
  // tapping the same veto again removes it
  room.action(c, 'veto', { gameId: 'plothand' });
  room.host('pickNext', { how: 'top' });
  assert.equal(room.gameId, 'plothand');
  for (let i = 0; i < 20; i++) {
    room.host('pickNext', { how: 'random' });
    const g = GAMES.find((x) => x.id === room.gameId)!;
    assert.ok(5 >= g.players[0] && 5 <= g.players[1]);
  }
});

test('playlist runs through games that fit, and pace preset applies to every game', () => {
  const { room } = makeRoom(5, 4, 'whoknew');
  room.host('playlist', { on: true });
  const list = room.snapshot(null).pick.playlist;
  assert.ok(list.length > 1 && list[0] === room.gameId);
  room.host('setPace', { pace: 'fast' });
  for (const g of GAMES) assert.equal(currentPace(g.id, room.settings.get(g.id)!), 'fast', g.id);
  room.host('setPace', { pace: 'slow' });
  assert.equal(currentPace(room.gameId, room.snapshot(null).settings), 'slow');
  room.host('setPace', { pace: 'normal' });
  assert.equal(currentPace(room.gameId, room.snapshot(null).settings), 'normal');
  room.host('playlist', { on: false });
  assert.equal(room.snapshot(null).pick.playlist.length, 0);
});
