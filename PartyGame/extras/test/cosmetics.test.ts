import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AccountStore } from '../../game/server/accounts';
import { Room } from '../../game/server/framework/room';
import { ACHIEVEMENTS, ACHIEVEMENT_TARGETS as T } from '../../game/shared/achievements';
import { cleanLook, COSMETICS, FREE_COSMETICS, REWARD_OF, UNREWARDED } from '../../game/shared/cosmetics';
import { WEAR } from '../../game/src/ui/character-wear';

test('every achievement (bar the shelved games) unlocks exactly one cosmetic, and every cosmetic has a 3D model', () => {
  assert.equal(new Set(COSMETICS.map((c) => c.id)).size, COSMETICS.length);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, ACHIEVEMENTS.length);
  assert.ok(UNREWARDED.every((a) => a.game === 'zoning' || a.game === 'silentwitness'));
  for (const a of ACHIEVEMENTS) assert.ok(a.hint.length < 45 && a.hint !== a.desc && !/\d/.test(a.hint), `${a.id}: a short, vague hint`);
  assert.equal(COSMETICS.length - FREE_COSMETICS.length, Object.keys(REWARD_OF).length, 'no two for one achievement');
  for (const c of COSMETICS) if (c.need) assert.ok(ACHIEVEMENTS.some((a) => a.id === c.need), c.need);
  assert.deepEqual(COSMETICS.map((c) => c.id).sort(), Object.keys(WEAR).sort());
});

test('outfits: one item per slot, unknown ids dropped, locked items refused', () => {
  assert.deepEqual(cleanLook(['beanie', 'cap', 'scarf', 'nope', 7, '__proto__']), ['cap', 'scarf']);
  assert.deepEqual(cleanLook(['cap', 'beanie'], {}), ['beanie']);
  assert.deepEqual(cleanLook('cap'), []);
  assert.deepEqual(cleanLook(['cap', 'constructor'], { pk_first_game: { at: 1 } }), ['cap']);
});

const store = () => new AccountStore();
test('a saved player can only wear what they have earned, and it comes back next time', () => {
  const accounts = store();
  const room = new Room('TEST', { accounts, emitTo: () => {} }, false, 4);
  room.host('groupSignIn', { create: true, name: 'Crew', password: 'dress-up' });
  const ann = room.addPlayer('Ann', 'a'), bo = room.addPlayer('Bo', 'b');
  room.action(ann, 'look', { look: ['gemCrown', 'glasses'] });
  assert.deepEqual(room.info(ann).look, ['glasses'], 'the crown is not hers yet');
  room.gameId = 'kingskill';
  room.start();
  room.scores.set(ann.id, 5);
  room.finish({ headline: 'Done', awards: [], achievements: { [ann.id]: ['ks_five'] } });
  room.action(ann, 'look', { look: ['gemCrown', 'glasses'] });
  assert.deepEqual(room.info(ann).look, ['gemCrown', 'glasses']);
  assert.equal(room.info(bo).look, undefined);
  room.dispose();
  const later = new Room('NEXT', { accounts, emitTo: () => {} }, false, 5);
  later.host('groupSignIn', { password: 'dress-up' });
  assert.deepEqual(later.addPlayer('ann', 'a2').look, ['gemCrown', 'glasses']);
  later.dispose();
});

test('pack achievements: first game, wooden spoon, streaks and totals', () => {
  const accounts = store();
  const g = accounts.groupCreate('Crew', 'counting');
  const { key } = accounts.member(g.id, 'Ann')!;
  const play = (rank: number, of = 4, last = false) => accounts.recordGame(key, { gameId: 'kingskill', rank, of, score: 1, rows: [], earnedAchievements: [], last }).unlocked;
  assert.deepEqual(play(4, 4, true).sort(), ['pk_first_game', 'pk_last']);
  assert.deepEqual(play(3, 3, true), [], 'three players is too few for the spoon');
  assert.deepEqual(play(1), ['pk_first_win']);
  assert.deepEqual(play(1), []);
  assert.deepEqual(play(0), [], 'an unranked game does not break the streak');
  assert.deepEqual(play(1, T.pk_big_room).sort(), ['pk_big', 'pk_streak']);
  for (let i = 0; i < 3; i++) play(2);
  assert.deepEqual(play(2), ['pk_ten']);
});

test('a photo finish needs a close second and no tie, and a full outfit counts', () => {
  const run = (scores: number[]) => {
    const room = new Room('TEST', { emitTo: () => {} }, false, 4);
    const ps = scores.map((_, i) => room.addPlayer(`P${i}`, `s${i}`));
    room.gameId = 'kingskill';
    room.start();
    ps.forEach((p, i) => room.scores.set(p.id, scores[i]));
    room.players.get(ps[1].id)!.look = ['beanie', 'glasses', 'scarf', 'balloon', 'stars'];
    room.finish({ headline: '', awards: [] });
    const got = ps.map((p) => (room.results!.unlocked ?? []).filter((u) => u.playerId === p.id && /photo|dressed/.test(u.achievementId)).map((u) => u.achievementId));
    room.dispose();
    return got;
  };
  assert.deepEqual(run([1000, 985, 10]), [['pk_photo'], ['pk_dressed'], []]);
  assert.deepEqual(run([1000, 900, 10])[0], []);
  assert.deepEqual(run([1000, 1000, 10])[0], []);
  assert.deepEqual(run([1000, 990])[0], []);
});

test('winning a game counts for guests too, but not in a two-player room or a full tie', () => {
  const run = (n: number, scores: number[]) => {
    const room = new Room('TEST', { emitTo: () => {} }, false, 4);
    const ps = Array.from({ length: n }, (_, i) => room.addPlayer(`P${i}`, `s${i}`));
    room.gameId = n < 3 ? 'botched' : 'kingskill';
    room.start();
    ps.forEach((p, i) => room.scores.set(p.id, scores[i]));
    room.finish({ headline: '', awards: [] });
    const got = (room.results!.unlocked ?? []).filter((u) => u.playerId === ps[0].id).map((u) => u.achievementId);
    room.dispose();
    return got;
  };
  assert.deepEqual(run(3, [9, 1, 1]), ['ks_win', 'pk_first_game', 'pk_first_win']);
  assert.ok(!run(2, [9, 1]).includes('bt_win'));
  assert.ok(!run(3, [1, 1, 1]).includes('ks_win'));
});
