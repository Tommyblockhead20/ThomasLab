// Seektopia with two search parties, and with only some players hiding.
import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultSettings, roundsLabel, estMinutes, GAME_BY_ID } from '../../game/shared/games';
import { Rng } from '../../game/shared/rng';
import { createSeektopiaDecoder, packSeektopiaSnapshot } from '../../game/shared/seektopia-wire';
import type { Decision } from '../../game/shared/seektopia-view';
import type { FinishInfo } from '../../game/server/framework/game';
import { Pads } from '../../game/server/framework/pads';
import { Seektopia } from '../../game/server/games/seektopia';
import { match } from '../tools/seektopia-parties-sim';
import { makeRoom } from './harness';

function fixture(players: number, settings: Record<string, unknown> = {}, hiders: string[] = []) {
  let clock = 0, step: () => void = () => {}, finish: FinishInfo | undefined;
  const ids = 'ABCDEFGHIJ'.slice(0, players).split(''), scores = new Map<string, number>();
  const game = new Seektopia({
    settings: { ...defaultSettings('seektopia'), atlasSeed: 27, travel: 1, hidingTime: 120, ...settings }, hiders,
    global: { timerScale: 1, rating: 'family', botSpeed: 'normal' }, rng: new Rng(5), ids: () => ids, activeIds: () => ids, name: (id: string) => id, forcedRoles: { A: 'hider' },
    now: () => clock * 1000, after: (_ms: number, fn: () => void) => { step = fn; return () => {}; }, scores, addScore: (id: string, n: number) => scores.set(id, (scores.get(id) ?? 0) + n),
    finish: (i: FinishInfo) => { finish = i; }, update: () => {}, isBot: () => false, timer: () => {}, fixedTimer: () => {}, clearTimer: () => {}, narrate: () => {}, sfx: () => {},
    pads: new Pads(() => {}), profiles: new Map(), forcedTeams: {}, teamHistory: new Map(), used: () => new Set(),
  } as any);
  const parties = () => { const v = game.screenView(); return [v, ...v.split ?? []]; };
  return { game, scores, ids, parties, get finish() { return finish; }, advance: (d: number) => { clock += d; step(); },
    leave: (id: string) => { ids.splice(ids.indexOf(id), 1); game.onLeave(id); },
    vote: (i: number, d: Decision) => { const v = parties()[i]; for (const id of v.seekers.slice(0, v.needed)) game.action(id, 'vote', d); } };
}
const walkFrom = (f: ReturnType<typeof fixture>, i: number, skip: number[] = []) => {
  const v = f.parties()[i], at = v.atlas.cells[v.position];
  return v.atlas.cells.find(c => c.id !== at.id && !skip.includes(c.id) && Math.abs(c.x - at.x) <= 1 && Math.abs(c.y - at.y) <= 1 && v.atlas.links.some(l => l.modes.includes('walk') && (l.a === at.id && l.b === c.id || l.b === at.id && l.a === c.id)))!.id;
};

test('Seektopia: the host picks who hides, in order; otherwise a big group sends four', () => {
  const f = fixture(6, {}, ['D', 'B']);
  assert.equal(f.game.screenView().hider, 'D');
  assert.equal(f.game.screenView().rounds, 2);
  assert.equal(fixture(9).game.screenView().rounds, 4);
  assert.equal(fixture(6).game.screenView().rounds, 6);
  assert.equal(fixture(9, { hiderCount: 2 }).game.screenView().rounds, 2);
  const { room, players } = makeRoom(5, 3, 'seektopia');
  room.host('setHiders' as any, { ids: [players[3].id, 'nobody', players[3].id, players[1].id] });
  const snap = room.snapshot(null);
  assert.deepEqual(snap.hiders, [players[3].id, players[1].id]);
  assert.match(roundsLabel(GAME_BY_ID.seektopia, 5, snap.settings), /^2 rounds/);
  assert.ok(estMinutes(GAME_BY_ID.seektopia, 5, snap.settings)! < estMinutes(GAME_BY_ID.seektopia, 5, {})!);
  room.start();
  assert.equal(room.snapshot(null).view.hider, players[3].id);
  room.dispose();
});

test('Seektopia: two parties move and vote on their own but share every answer', () => {
  const f = fixture(7);
  f.game.advance(); f.game.advance();
  const [one, two] = f.parties();
  assert.equal(f.parties().length, 2);
  assert.equal(one.seekers.length + two.seekers.length, 6);
  assert.deepEqual([one.party, two.party], [0, 1]);
  const to = walkFrom(f, 1);
  f.vote(1, { kind: 'travel', to, mode: 'walk' });
  assert.equal(f.parties()[0].travel, null, 'only the party that voted sets off');
  assert.ok(f.parties()[1].travel);
  f.advance(60);
  assert.equal(f.parties()[1].position, to);
  assert.equal(f.parties()[0].others![0].position, to, 'each party sees where the other is');
  const q = f.parties()[1].pool.find(q => q.rule !== 'warmer' && !f.parties()[1].questionsBlocked.includes(q.id) && q.rule !== 'photo' && q.rule !== 'name-rhyme')!;
  f.vote(1, { kind: 'ask', id: q.id });
  assert.equal(f.parties()[0].pending?.other, true);
  f.vote(0, { kind: 'travel', to: walkFrom(f, 0), mode: 'walk' });
  assert.ok(f.parties()[0].travel, 'the other party can travel while the question is out');
  f.advance(25);
  assert.equal(f.parties()[0].clues.length, 1);
  assert.equal(f.parties()[0].clues[0].id, f.parties()[1].clues[0].id);
  // What a phone receives survives the trip, second map and all.
  const snap: any = { gameId: 'seektopia', view: f.game.screenView() }, back = createSeektopiaDecoder()(packSeektopiaSnapshot(snap));
  assert.equal(JSON.stringify(packSeektopiaSnapshot(snap)).includes('"cells"'), false);
  assert.equal(back.view.split.length, 1);
  assert.equal(back.view.split[0].atlas.cells.length, snap.view.atlas.cells.length);
});

test('Seektopia: whichever party makes the find ends the round and takes the bonus', () => {
  const f = fixture(7, { hiderCount: 'all' }), g = f.game as any;
  f.game.advance();
  g.lock(g.reachable[0]);
  f.game.advance();
  const finders = f.parties()[1].seekers;
  g.as(1, () => { g.position = g.settlement; g.enterTown(g.time()); });
  if (!f.game.screenView().result) { g.as(1, () => { g.position = g.chosen; g.reveal(g.time(), true); }); }
  const v = f.game.screenView();
  assert.equal(v.phase, 'reveal');
  assert.equal(v.split, undefined);
  assert.equal(v.seekers.length, 6);
  assert.deepEqual([...v.result!.finders!].sort(), [...finders].sort());
  for (const id of finders) assert.equal(f.scores.get(id), v.result!.finderBonus);
  f.game.advance();
  assert.equal(f.game.screenView().round, 2);
  assert.equal(f.parties().length, 2);
});

test('Seektopia: a party that empties out leaves the search to the other', () => {
  const f = fixture(7);
  f.game.advance(); f.game.advance();
  const gone = f.parties()[0].seekers.slice(), stay = f.parties()[1].seekers.slice();
  for (const id of gone) f.leave(id);
  assert.equal(f.parties().length, 1);
  assert.deepEqual(f.game.screenView().seekers, stay);
  f.vote(0, { kind: 'travel', to: walkFrom(f, 0), mode: 'walk' });
  assert.ok(f.game.screenView().travel);
});

test('Seektopia: a proposal nobody answers goes ahead, a contested one waits', () => {
  const f = fixture(4);
  f.game.advance(); f.game.advance();
  const [a, b] = f.game.screenView().seekers, to = walkFrom(f, 0);
  f.game.action(a, 'vote', { kind: 'travel', to, mode: 'walk' });
  f.advance(10);
  assert.equal(f.game.screenView().travel, null);
  f.game.action(b, 'vote', { kind: 'travel', to: walkFrom(f, 0, [to]), mode: 'walk' });
  f.advance(30);
  assert.equal(f.game.screenView().travel, null, 'two ideas need a majority');
  f.game.action(b, 'withdraw', { channel: 'move' });
  f.advance(1); f.advance(16);
  assert.equal(f.game.screenView().travel?.to, to);
});

test('Seektopia: a settled hider can start the search early, and skipping always moves on', () => {
  const f = fixture(3), g = f.game as any;
  f.game.advance();
  assert.throws(() => f.game.action('A', 'hideReady', null));
  g.lock(g.reachable[0]);
  f.game.action('A', 'hideReady', null);
  assert.equal(f.game.screenView().phase, 'regional');
  f.game.advance();
  assert.equal(f.game.screenView().result!.found, false);
  // Skipping a round is nobody's quick find.
  const g2 = fixture(4, {}, ['A']);
  g2.game.advance(); g2.game.advance(); g2.game.advance();
  assert.equal(g2.game.screenView().result!.seekerPoints, undefined);
  assert.equal(g2.scores.get('B') ?? 0, 0);
});

for (const [players, hiders, settings] of [[2, 0, {}], [4, 1, {}], [5, 2, { parties: 2 }], [8, 1, {}], [10, 1, { curseStrength: 1.3 }]] as [number, number, Record<string, unknown>][])
  test(`Seektopia: ${players} bots play it out${hiders ? ` with ${hiders} hiding` : ''}`, () => {
    const m = match(players, 40 + players, settings, { hiders, leaveAt: players > 6 ? 300 : undefined });
    assert.ok(m.finish, 'finished');
    assert.equal(m.rounds.length, hiders || players);
    for (const r of m.rounds) assert.ok(r.result.score > 0);
    if (hiders) assert.ok(m.rounds.every(r => !r.result.found || typeof r.result.seekerPoints === 'number'));
  });

test('Seektopia: bots finish a distance survey instead of turning back forever', () => {
  assert.ok(match(5, 44, { atlasSeed: 27, easy: 0, pool: 12, curseStrength: 0.65, hiderCount: 1 }).finish);
  assert.ok(match(5, 44, { atlasSeed: 27, easy: 0, pool: 12, curseStrength: 0.65, searchCap: 0 }).finish);
});
