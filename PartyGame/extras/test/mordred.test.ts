import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS, named, PICKS, stops } from '../../game/shared/mordred-maps';
import { EASIER, EXTRA_TRAP_UP_TO, ahead, ALIASES, CAMP, canTrap, exits, fill, FOG, FOLK, hitsFor, ORDER, QUESTS, sidePath, SPLIT, WANDERERS, within } from '../../game/shared/mordred-rules';
import { localArt } from '../../game/src/games/mordred/art/locals';
import { TREASURE_ART } from '../../game/src/games/mordred/art/knights';
import { findKey, makeRoom, runGame } from './harness';

test('Mordred: heroes outnumber the Minions on the quest, but not the whole evil team', () => {
  for (const [n, s] of Object.entries(SPLIT)) {
    assert.equal(s.good + s.undercover + s.roamers, Number(n));
    assert.ok(s.good > s.undercover && s.good <= s.undercover + s.roamers, n);
  }
  assert.ok(ALIASES.length >= 11 && FOG < 0.5);
});

/** Three stops of three, with nothing odd about it. The tests that set things up by hand all ride this one. */
const PLAIN = named('Crossroads');

test('Mordred: the maps', () => {
  assert.deepEqual([exits(PLAIN, CAMP), exits(PLAIN, 0), exits(PLAIN, 4), exits(PLAIN, 7)], [[0, 1, 2], [3, 4], [6, 8], []]);
  assert.deepEqual(ahead(PLAIN, 3), [6, 7]);
  assert.ok(sidePath(PLAIN, 3, 4) && !sidePath(PLAIN, 3, 5) && !sidePath(PLAIN, 2, 3));
  assert.ok(!within(PLAIN, CAMP).includes(7), 'the far end is out of reach from camp');
  assert.deepEqual([...ORDER].sort(), QUESTS.map((_, i) => i));
  assert.equal(new Set(QUESTS.map((q) => q.prize)).size, TREASURE_ART.length);
  for (let n = 5; n <= 11; n++) {
    assert.equal(PICKS[n].length, LEVELS.length);
    for (const three of PICKS[n]) {
      assert.equal(new Set(three).size, 3);
      for (const m of three.map(named)) {
        const [least, most] = stops(m);
        assert.ok(least >= 2 && most >= 3 && most <= 4, `${m.name}: ${least} to ${most} stops`);
        // There's always a choice, and nowhere on the map that can't be got to.
        for (let at = CAMP; at < m.layer.length; at++) assert.ok(exits(m, at).length !== 1, `${m.name}: one way on from ${at}`);
        assert.equal(ahead(m, CAMP).length, m.layer.length, m.name);
      }
    }
  }
});

test('Mordred: everybody on the road', () => {
  const said = new Set<string>(), places = new Set<string>(), all = [...QUESTS.flatMap((q) => q.places.flatMap((p) => p.who)), ...WANDERERS];
  assert.equal(Object.keys(FOLK).length, all.length, 'nobody is in two places');
  for (const q of QUESTS) {
    assert.equal(q.places.length, 14);
    assert.ok(q.places.filter((p) => p.who.some((w) => w.bye)).length >= 3, `${q.title}: too few people for the end of the road`);
    for (const p of q.places) {
      assert.ok(p.who.length && !places.has(p.name), `${q.title}: ${p.name}`);
      places.add(p.name);
    }
  }
  for (const w of all) {
    assert.ok(localArt(w.name).length > 1000, `no picture of ${w.name}`);
    assert.ok(w.lore.length > 40 && w.lore.length <= 125, w.name);
    assert.ok(w.hi && w.clear.length && w.clear.length === w.danger.length, w.name);
    for (const l of [...w.clear, ...w.danger]) {
      assert.ok(l.split('{place}').length === 2 && fill(l, 'the Misty Causeway').length <= 100 && !said.has(l), l);
      said.add(l);
    }
  }
});

test('Mordred: however the traps are laid, there is always a safe way through', () => {
  const { room } = makeRoom(5, 1);
  for (const [n, name] of Object.entries(PICKS).flatMap(([k, maps]) => maps.flat().map((x) => [Number(k), x] as const))) {
    const m = named(name), walk = (at: number, traps: Set<number>): boolean => !exits(m, at).length || exits(m, at).some((n) => !traps.has(n) && walk(n, traps));
    for (let i = 0; i < 12; i++) {
      const traps = new Set<number>();
      for (const n of room.rng.shuffle(m.layer.map((_, x) => x))) if (canTrap(m, n, traps, CAMP)) traps.add(n);
      assert.ok(traps.size >= (m.snares ?? 0) + SPLIT[n].roamers - 1, `${name}: only room for ${traps.size}`);
      for (let at = CAMP; at < m.layer.length; at++) assert.ok(walk(at, traps), `${name}: stuck at ${at} with ${[...traps]}`);
    }
  }
  room.dispose();
});

const quiet = { seat: () => 1, action() {}, reject() {}, refused() {}, botDecision() {}, checkpoint() {} };
function play(n: number, seed: number, settings: Record<string, unknown> = {}, extra: { idle?: string[]; actRate?: number; churn?: boolean } = {}) {
  const leaks = new Set<string>(), logged: { event: string; data: any }[] = [];
  let game: any;
  /** The fog: names on the next stop and everywhere they have looked, shapes one further, and nothing at all past that. */
  const foggy = (map: any, g: any, who: string, phase: string) => {
    if (!map || phase === 'questEnd' || phase === 'finale') return;
    const m = g.q.shape, ways = exits(m, g.q.at), near = new Set([...ways, ...g.q.path, ...g.q.named]);
    // The scouts only go out from a place the turn after getting there.
    const seen = new Set([CAMP, ...(phase === 'arrive' ? g.q.path.slice(0, -1) : g.q.path)].flatMap((at) => exits(m, at)).flatMap((w) => [w, ...exits(m, w)]));
    for (const s of map.spots) {
      if (!seen.has(s.n)) leaks.add(`${who} sees through the fog in ${phase}`);
      // Nothing further on gets its name until the scouts go out.
      const named = phase === 'arrive' && ways.includes(s.n) ? g.q.named.has(s.n) : near.has(s.n);
      if (named !== (s.kind === 'named') || (s.kind !== 'named' && (s.place !== undefined || s.who))) leaks.add(`${who} has the wrong things named in ${phase}`);
      if (s.kind === 'fog' && !ahead(m, g.q.at).includes(s.n)) leaks.add(`${who} is still shown somewhere out of reach in ${phase}`);
      if (s.called) leaks.add(`${who} has a roamer’s names for things in ${phase}`);
    }
    if (map.side || map.roads.some(([a, b]: number[]) => (a !== CAMP && !seen.has(a)) || !seen.has(b))) leaks.add(`${who} sees roads they should not in ${phase}`);
  };
  const res = runGame({
    game: 'mordred', players: n, seed, settings, ...extra,
    setup: (room) => { (room as any).io = { emitTo() {}, playtest: () => ({ ...quiet, record: (event: string, data: any) => void logged.push({ event, data: structuredClone(data) }) }) }; },
    inspect: ({ phase, room, screen, players }) => {
      const g = (game = (room.game as any) ?? game), sv = screen.view as any;
      if (!sv || room.stage !== 'playing') return;
      if (g.q) {
        foggy(sv.map, g, 'the TV', phase);
      }
      if (sv.next && Object.keys(sv.next).join() !== 'quest,rows') leaks.add('the TV says more than the size of the next map');
      if (phase !== 'finale') {
        for (const k of ['evil', 'winner', 'roaming', 'plot', 'team', 'card']) if (findKey(sv, k)) leaks.add(`the TV has "${k}" in ${phase}`);
        if ([...room.scores.values()].some((x) => x)) leaks.add(`scores move in ${phase}`);
      }
      if (phase === 'scout' && findKey(sv, 'done')) leaks.add('the TV says who is still busy scouting');
      if (phase !== 'questEnd' && (sv.left || sv.posed)) leaks.add(`the TV shows traps in ${phase}`);
      if (phase === 'questEnd' && !g.winner && sv.left.length) leaks.add('the TV shows the traps they missed');
      if (phase === 'questEnd' && !g.winner && sv.posed.some((x: any) => !x.met || !g.q.caught.has(x.place) || !g.q.posers.has(x.place))) leaks.add('the TV unmasks somebody nobody saw through');
      if (sv.record && !g.winner) for (const r of sv.record) g.history.filter((b: any) => b.quest === g.no).slice(0, r.marks.length).forEach((b: any, i: number) => { if (/[xo]/.test(r.marks[i]) && b.shown[r.id] !== b.chosen) leaks.add('a vote for another way was marked'); });
      if (phase === 'talk' && g.q.votes.size && JSON.stringify(sv).includes('"shown"')) leaks.add('votes show before they are all in');
      for (const [id, s] of players) {
        const v = s.view as any;
        if (v?.phase === phase && g.q && g.roles.get(id) === 'evil' && !g.q.roamers.has(id) && (v.plot || v.tip?.push !== undefined)) leaks.add(`a Minion in the party can see the traps in ${phase}`);
        if (v?.phase === phase && g.q && !g.q.roamers.has(id)) foggy(v.map, g, 'a phone in the party', phase);
        if (!v || v.phase !== phase || g.roles.get(id) !== 'good') continue;
        if (v.evil || v.plot || v.team || v.tip || v.roaming || v.trappable?.length) leaks.add(`a hero can see Minion business in ${phase}`);
      }
      if (g.q) {
        if (g.q.won === false) assert.equal(g.q.hits.length, hitsFor(g.no), 'two on the first quest, one on the rest');
        assert.ok(g.q.step <= stops(g.q.shape)[1]);
        for (const id of g.q.roamers) assert.equal(g.roles.get(id), 'evil');
      }
    },
  });
  return { ...res, leaks: [...leaks], game, logged };
}

/** The rule, written out again: even, unless one side takes the first two, and even again if the other takes the third. */
function fair(before: { won: boolean; late: boolean; hits: number }[]) {
  const [a, b, c] = before;
  if (!b || a.won !== b.won || c) return 50;
  return a.won ? (a.hits || b.hits ? 30 : 20) : a.late || b.late ? 70 : 80;
}

test('Mordred: the maps get harder for whoever is running away with it', () => {
  const { room } = makeRoom(7, 5, 'mordred');
  room.start();
  (room.game as any).advance(); // past the rules, which would go on reading themselves out
  const g = room.game as any, level = (outcomes: boolean[], close = [false, false, false]) => { g.outcomes = outcomes; g.close = close; return g.level().level; };
  assert.deepEqual([level([]), level([true]), level([false])], [50, 50, 50]);
  assert.deepEqual([level([true, true]), level([true, true], [true, false]), level([true, false]), level([false, true])], [20, 30, 50, 50]);
  assert.deepEqual([level([false, false]), level([false, false], [true, false]), level([false, false], [false, true])], [80, 70, 70]);
  assert.deepEqual([level([true, true, false]), level([false, false, true]), level([false, false, true, true])], [50, 50, 50]);
  g.ctx.settings.level = 40;
  assert.equal(level([true, true]), 40, 'unless the host has picked');
  room.dispose();
});

for (const n of [5, 7, 11])
  test(`Mordred with ${n} players`, () => {
    for (const seed of [1, 2, 3, 4]) {
      const r = play(n, n * 100 + seed);
      assert.deepEqual(r.errors, []);
      assert.deepEqual(r.leaks, []);
      for (const p of ['roles', 'brief', 'scout', 'talk', 'tally', 'arrive', 'questEnd', 'finale']) assert.ok(r.phases.includes(p), `missing ${p}`);
      const quests = r.logged.filter((x) => x.event === 'quest-result').map((x) => x.data);
      assert.deepEqual(quests.map((x) => x.won), r.game.outcomes);
      assert.deepEqual(quests.map((x) => x.level), quests.map((_, k) => fair(quests.slice(0, k))), 'as hard as the game so far calls for');
      for (const x of quests) {
        assert.ok(PICKS[n][Math.min(LEVELS.length - 1, LEVELS.indexOf(x.level) + (n <= EXTRA_TRAP_UP_TO ? EASIER : 0))].includes(x.map) && x.turns.length === x.stop && x.players === n, x.map);
        assert.equal(x.turns.filter((t: any) => t.hit).length, x.hits);
        assert.equal(x.late, !x.won && !exits(named(x.map), r.game.history.filter((b: any) => b.quest === x.quest).at(-1).chosen).length);
      }
      assert.equal(r.logged.filter((x) => x.event === 'game-result').length, 1);
      const log = JSON.stringify(r.logged.filter((x) => /quest-result|game-result/.test(x.event)));
      for (const id of r.game.roles.keys()) assert.ok(!log.includes(id), 'the log never says who');
      const won = r.game.outcomes.filter(Boolean).length, lost = r.game.outcomes.length - won;
      assert.equal(Math.max(won, lost), 3);
      // The whole winning side finishes above the whole losing side.
      const top = r.results.standings.filter((s) => (r.game.roles.get(s.id) === r.game.winner)).map((s) => s.score), rest = r.results.standings.filter((s) => r.game.roles.get(s.id) !== r.game.winner).map((s) => s.score);
      assert.ok(Math.min(...top) > Math.max(...rest));
    }
  });

test('Mordred: short game, no cards, idle phones and dropouts', () => {
  const a = play(6, 21, { quests: 3, cards: false });
  assert.ok(a.logged.filter((x) => x.event === 'quest-result').every((x) => x.data.level === 50));
  assert.deepEqual([a.errors, a.leaks], [[], []]);
  assert.ok(a.game.outcomes.length <= 3 && !a.game.cards.size);
  const b = play(9, 22, {}, { idle: ['Bot2', 'Bot5'], actRate: 0.5 });
  assert.deepEqual([b.errors, b.leaks], [[], []]);
  for (const seed of [31, 32, 33]) assert.deepEqual(play(8, seed, {}, { churn: true }).errors, []);
});

const plain = (g: any) => { g.next = { shape: PLAIN, level: 50, why: 'host' }; };
/** A game stopped at a vote, with the traps and votes set by hand. */
function atVote(n: number, seed = 5) {
  const { room } = makeRoom(n, seed, 'mordred');
  room.start();
  const g = room.game as any;
  plain(g); g.advance(); g.advance(); g.advance(); g.advance();
  assert.equal(g.phase, 'talk');
  const good = [...g.roles].filter(([, r]) => r === 'good').map(([id]) => id), roam = [...g.q.roamers], under = [...g.roles.keys()].filter((id) => !good.includes(id) && !roam.includes(id));
  return { room, g, good, roam, under };
}

test('Mordred: roamers vote for show, and a Double Vote counts twice', () => {
  const { room, g, good, roam, under } = atVote(7);
  g.cards.set(under[0], 'sharp');
  for (const id of good) g.action(id, 'vote', { to: 0 });
  g.cards.set(roam[0], 'double');
  assert.throws(() => g.action(roam[0], 'vote', { to: 1, card: true }), /your vote counts/);
  assert.ok(!g.used.has(roam[0]), 'not spent');
  for (const id of [...roam, ...under]) g.action(id, 'vote', { to: 1 });
  g.endTalk();
  assert.equal(g.history[0].chosen, 0, 'three heroes beat two Minions and two ghosts');
  assert.equal(Object.values(g.history[0].shown).filter((x) => x === 1).length, 4, 'but the TV shows four');
  room.dispose();
  const b = atVote(7);
  for (const id of b.under) b.g.cards.set(id, 'double');
  for (const id of b.good) b.g.action(id, 'vote', { to: 0 });
  for (const id of b.under) b.g.action(id, 'vote', { to: 1, card: true });
  b.g.endTalk();
  assert.equal(b.g.history[0].chosen, 1);
  assert.ok(b.under.every((id) => b.g.used.has(id)), 'spent');
  b.room.dispose();
});

test('Mordred: Both Ways and Last Word', () => {
  const { room, g, good, under } = atVote(7);
  g.cards.set(good[0], 'both'); g.cards.set(good[1], 'tiebreak'); g.cards.set(good[2], 'double');
  assert.throws(() => g.action(good[0], 'vote', { to: 2, card: true, also: 2 }), /second way/);
  g.action(good[0], 'vote', { to: 2, card: true, also: 0 });
  g.action(good[1], 'vote', { to: 0, card: true });
  for (const id of under) g.action(id, 'vote', { to: 1 });
  g.endTalk();
  assert.equal(g.history[0].chosen, 0, 'the hidden vote makes it a tie, and the tie goes to the Last Word');
  assert.equal(g.history[0].shown[good[0]], 2, 'the TV only shows the first');
  room.dispose();
});

test('Mordred: the leader breaks ties, or whoever leads next, and the lead goes round', () => {
  const { room, g, good, roam, under } = atVote(7);
  const vote = (ids: string[], to: number) => ids.forEach((id) => g.action(id, 'vote', { to }));
  g.line = [roam[0], good[0], under[0], roam[1], good[1], under[1], good[2]];
  g.leader = roam[0];
  assert.equal(g.screenView().leader, roam[0]);
  vote([roam[0]], 2); vote([good[0], good[1]], 0); vote([...under, roam[1]], 1); vote([good[2]], 2);
  g.endTalk();
  assert.equal(g.history[0].chosen, 0, 'two each, the leader went elsewhere, and a hero is next in line');
  g.advance(); g.advance();
  assert.equal(g.leader, good[0]);
  room.dispose();
  const b = atVote(7);
  b.g.leader = b.roam[0];
  for (const id of [...b.good.slice(0, 2), b.good[2]]) b.g.action(id, 'vote', { to: id === b.good[2] ? 2 : 0 });
  for (const id of [...b.under, ...b.roam]) b.g.action(id, 'vote', { to: 1 });
  b.g.endTalk();
  assert.equal(b.g.history[0].chosen, 1, 'a roaming leader still leads, or they would be given away');
  b.room.dispose();
});

test('Mordred: with two roamers each of them can lay a trap and dress up in one turn', () => {
  for (const n of [7, 9]) {
    const { room } = makeRoom(n, 8, 'mordred');
    room.start();
    const g = room.game as any;
    plain(g); g.advance(); g.advance(); g.advance();
    const hero = [...g.roles].find(([, r]: any) => r === 'good')![0], roamer = [...g.q.roamers][0];
    const pose = { place: 1, deed: 'pose', about: 5, clear: true }, both = { place: 0, deed: 'trap', also: pose };
    assert.throws(() => g.action(hero, 'scout', { place: 0, deed: 'search', also: pose }), /one thing/);
    if (n > 8) assert.throws(() => g.action(roamer, 'scout', both), /one thing/);
    else {
      assert.throws(() => g.action(roamer, 'scout', { ...both, also: { place: 1, deed: 'trap' } }), /one thing/);
      assert.equal(g.q.traps.size, 0, 'nothing half done');
      g.action(roamer, 'scout', both);
      assert.ok(g.q.traps.has(0) && g.q.posers.has(1));
    }
    room.dispose();
  }
});

test('Mordred: scouts on both sides can be wrong, unless they have Sharp Eyes', () => {
  const { room } = makeRoom(7, 8, 'mordred');
  room.start();
  const g = room.game as any;
  plain(g); g.advance(); g.advance(); g.advance();
  g.ctx.settings.fog = 1;
  const good = [...g.roles].filter(([, r]: any) => r === 'good').map(([id]: any) => id), roam = [...g.q.roamers], under = [...g.roles.keys()].filter((id: any) => !good.includes(id) && !roam.includes(id));
  g.q.traps.set(2, roam[0]);
  for (const id of [good[0], roam[0]]) g.cards.set(id, 'sharp');
  assert.throws(() => g.action(roam[0], 'scout', { place: 0, deed: 'search', card: true }), /for later/);
  g.action(good[0], 'scout', { place: 2, deed: 'search', card: true });
  g.action(good[1], 'scout', { place: 2, deed: 'search' });
  g.action(under[0], 'scout', { place: 2, deed: 'search' });
  g.endScout();
  assert.deepEqual([good[0], good[1], under[0]].map((id) => g.playerView(id).reports[0].clear), [false, true, true]);
  assert.ok(g.used.has(good[0]) && !g.used.has(roam[0]));
  room.dispose();
});

test('Mordred: phones can only do what they should', () => {
  const { room } = makeRoom(7, 8, 'mordred');
  room.start();
  const g = room.game as any;
  plain(g); g.advance(); g.advance(); g.advance();
  assert.equal(g.phase, 'scout');
  const hero = [...g.roles].find(([, r]: any) => r === 'good')![0], roamer = [...g.q.roamers][0];
  assert.throws(() => g.action(hero, 'scout', { place: 0, deed: 'trap' }), /can’t do that/);
  assert.throws(() => g.action(hero, 'scout', { place: 0, deed: 'pose', about: 3 }), /can’t do that/);
  assert.throws(() => g.action(hero, 'scout', { place: 4, deed: 'search' }), /can’t get there/);
  assert.throws(() => g.action(roamer, 'scout', { place: 0, deed: 'pose', about: 8 }), /further on/);
  g.action(roamer, 'scout', { place: 0, deed: 'trap' });
  g.ctx.settings.fog = 0;
  assert.throws(() => g.action(roamer, 'scout', { place: 1, deed: 'search' }), /already out/);
  g.action(hero, 'scout', { place: 1, deed: 'search' });
  g.action(hero, 'scout', { place: 0, deed: 'search' });
  g.endScout();
  assert.equal(g.q.reports.get(hero).length, 1, 'a change of mind is not a second look');
  assert.equal(g.q.reports.get(hero)[0].clear, false, 'traps are down before anyone looks');
  room.dispose();
});

test('Mordred: a roamer in the fog sees where they are, and nobody else does', () => {
  const { room } = makeRoom(7, 8, 'mordred');
  room.start();
  const g = room.game as any, spot = (v: any, n: number) => v.map.spots.find((s: any) => s.n === n);
  plain(g); g.advance(); g.advance(); g.advance();
  const [a, b] = [...g.q.roamers], hero = [...g.roles].find(([, r]: any) => r === 'good')![0];
  assert.ok(!spot(g.playerView(a), 4).who);
  g.action(a, 'scout', { place: 4, deed: 'trap' });
  const { place, who } = spot(g.playerView(a), 4), name = g.quest.places[place].name;
  assert.ok(who && FOLK[who]);
  for (const v of [g.screenView(), g.playerView(hero), g.playerView(b)]) assert.ok(!spot(v, 4).who && spot(v, 4).place === undefined && !JSON.stringify(v).includes(name));
  g.endScout();
  for (const id of g.roles.keys()) g.action(id, 'vote', { to: 0 });
  g.endTalk(); g.advance();
  assert.equal(spot(g.screenView(), 4).place, undefined, 'not on arriving either');
  g.advance();
  assert.deepEqual([spot(g.screenView(), 4).place, spot(g.screenView(), 4).who], [place, who], 'the same place once everybody gets there');
  room.dispose();
});

test('Mordred: Raven’s Eye, Lost Ballot, Loose Helmet and Buy a Round', () => {
  const { room, g, good, roam, under } = atVote(7);
  const play = (id: string, card: string, data: object) => { g.cards.set(id, card); g.used.delete(id); g.action(id, 'card', data); };
  assert.throws(() => play(good[0], 'round', {}), /nobody here/);
  assert.throws(() => play(roam[0], 'raven', { place: 2 }), /for later/);
  g.q.traps.clear(); g.q.traps.set(2, roam[0]);
  const tv = JSON.stringify(g.screenView());
  for (const [id, place, clear] of [[good[0], 2, false], [under[0], 1, true]] as const) {
    play(id, 'raven', { place });
    const last = g.playerView(id).reports.at(-1);
    assert.deepEqual([last.deed, last.place, last.clear], ['raven', place, clear], 'the truth');
  }
  assert.equal(JSON.stringify(g.screenView()), tv, 'and the TV says nothing');
  assert.throws(() => g.action(good[0], 'card', { place: 1 }), /can’t play/);
  assert.throws(() => play(good[1], 'helmet', { id: under[0] }), /one treasure/);
  assert.equal(g.playerView(good[1]).locked, true);
  g.outcomes = [false, false];
  play(good[1], 'helmet', { id: under[0] });
  assert.deepEqual(g.playerView(good[1]).seen, [{ id: under[0], minion: true }]);
  assert.deepEqual(g.screenView().peeked, [under[0]], 'whose, but not who looked');
  assert.throws(() => play(good[2], 'ballot', { id: good[2] }), /the others/);
  under.forEach((u, i) => play(u, 'ballot', { id: good[i] }));
  for (const id of good) g.action(id, 'vote', { to: 0 });
  for (const id of under) g.action(id, 'vote', { to: 1 });
  g.endTalk();
  assert.equal(g.history[0].chosen, 1, 'two heroes lost their ballots, so two Minions beat one');
  assert.equal(g.screenView().missing, 2, 'how many, never whose');
  g.advance(); g.advance(); g.advance();
  assert.equal(g.phase, 'talk');
  const said = g.q.local;
  play(good[0], 'round', {});
  assert.ok(g.q.local.more && g.q.local.more.about !== said.about, 'another way');
  room.dispose();
});

test('Mordred: a disguise says what it was told to, in the same words as the real one', () => {
  const { room, g, roam } = atVote(7);
  g.q.traps.clear(); g.q.traps.set(5, roam[0]);
  g.q.posers.set(1, { by: roam[0], about: 5, clear: true });
  for (const id of g.roles.keys()) g.action(id, 'vote', { to: 1 });
  g.endTalk(); g.advance(); g.advance(); g.advance();
  const l = g.q.local, who = FOLK[g.q.folk.get(1)];
  assert.deepEqual([l.about, l.clear, l.lore], [5, true, who.lore]);
  assert.ok(who.clear.some((x) => fill(x, g.place(5)) === l.line));
  // Only a costume whose lie the party rode into comes off before the end of the game.
  g.q.posers.set(2, { by: roam[0], about: 7, clear: true });
  for (const id of g.roles.keys()) g.action(id, 'vote', { to: 5 });
  g.endTalk(); g.advance();
  assert.ok(g.history.at(-1).hit);
  g.endQuest(false);
  assert.deepEqual([g.screenView().left, g.screenView().posed], [[], [{ place: 1, met: true }]]);
  room.dispose();
});

test('Mordred: a Minion who was away when the quest set off still gets a phone screen', () => {
  const { room, g, under } = atVote(7);
  g.q.reports.delete(under[0]);
  assert.equal(g.playerView(under[0]).tip, null);
  g.endTalk(); g.advance(); g.advance();
  g.action(under[0], 'scout', { place: g.playerView(under[0]).reach[0], deed: 'search' });
  g.endScout();
  assert.equal(g.q.reports.get(under[0]).length, 1);
  room.dispose();
});

test('Mordred: voting safe every time, or for traps as often as not, earns something', () => {
  const { room, g, good, under } = atVote(7);
  Object.assign(g.tally.get(good[0]), { votes: 6, right: 6, wrong: 0 });
  Object.assign(g.tally.get(good[1]), { votes: 6, right: 3, wrong: 3 });
  Object.assign(g.tally.get(good[2]), { votes: 4, right: 4, wrong: 0 });
  let got: any;
  g.ctx.finish = (x: any) => { got = x.achievements; };
  g.winner = 'good';
  g.end();
  assert.deepEqual([got[good[0]][0].id, got[good[1]][0].id, got[good[2]], got[under[0]]], ['mm_safe', 'mm_coin', ['mm_win'], []]);
  g.tally.get(under[0]).sprung = 3;
  g.winner = 'evil';
  g.end();
  assert.deepEqual([got[good[2]], got[under[0]].at(-1).id], [[], 'mm_traitor']);
  room.dispose();
});

test('Mordred: small groups get one more trap between them', () => {
  for (const [n, traps] of [[5, 3], [6, 3], [7, 2], [11, 3]]) {
    const { room, g } = atVote(n);
    assert.equal([...g.q.supply.values()].reduce((a: any, b: any) => a + b, 0), traps, String(n));
    room.dispose();
  }
});

test('Mordred: a scout can be named once, on the way out, and only its owner hears of it', () => {
  const { room, g, good } = atVote(7);
  assert.throws(() => g.action(good[0], 'scoutName', { name: 'Biscuit' }), /Not now/);
  g.phase = 'scout';
  assert.throws(() => g.action(good[0], 'scoutName', { name: '  ' }), /Type a name/);
  g.action(good[0], 'scoutName', { name: ' Sir  Biscuit ' });
  assert.throws(() => g.action(good[0], 'scoutName', { name: 'Toast' }), /already/);
  const mine = g.playerView(good[0]);
  assert.deepEqual([mine.scoutName, mine.canName, g.playerView(good[1]).canName], ['Sir Biscuit', false, true]);
  assert.ok(!JSON.stringify([g.screenView(), g.playerView(good[1])]).includes('Biscuit'));
  room.dispose();
});
