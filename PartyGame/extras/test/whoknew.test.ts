import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../game/shared/rng';
import { allPlaces } from '../../game/server/places';
import { cleanProfile } from '../../game/server/games/whoknew-profile';
import { numberCredit, questionTopic, rankCredit } from '../../game/server/games/whoknew';
import { MAX_SLOTS, makeSlots, settle, stakeLimit, winningSlot } from '../../game/shared/whoknew-bets';
import { cleanDay, hourAt, whereAt } from '../../game/shared/whoknew-day';
import { BANK, BANK_BY_ID, bankKey, natureOf } from '../../game/shared/whoknew-bank';
import { seen as asked } from '../../game/server/seen';
import { evenness, fits, makeClues, makeFinale, spotPays, tellsOf } from '../../game/server/games/whoknew-finales';
import { READY, layout, lightPays, makeSpecial } from '../../game/server/games/whoknew-specials';
import { findKey, runGame } from './harness';

function randomProfile(r: Rng, fill: number) {
  const places = allPlaces();
  const p: Record<string, unknown> = {
    birthday: { m: 1 + r.int(12), d: 1 + r.int(28) },
    birthYear: 1960 + r.int(45),
    height: 150 + r.int(45),
    birthplace: r.pick(places).id,
    home: r.pick(places).id,
    farthest: r.pick(places).id,
  };
  for (const k of Object.keys(p)) if (r.next() > fill) delete p[k];
  return cleanProfile(p);
}

function play(n: number, seed: number, fill: number, settings: Record<string, unknown> = {}) {
  const leaks: string[] = [];
  const res = runGame({
    game: 'whoknew',
    players: n,
    seed,
    settings,
    setup: (room, ps) => {
      const r = new Rng(seed * 7 + 3);
      for (const p of ps) room.profiles.set(p.id, randomProfile(r, fill));
    },
    inspect: ({ phase, screen, players }) => {
      if (phase !== 'question') return;
      for (const s of [screen, ...players.values()]) for (const k of ['correct', 'fact', 'chart', 'map']) if (findKey(s.view, k)) leaks.push(`${k} visible during question (${s.role})`);
    },
  });
  return { ...res, leaks };
}

test('scoring helpers', () => {
  assert.equal(rankCredit(['a', 'b', 'c'], ['a', 'b', 'c']), 1);
  assert.equal(rankCredit(['a', 'b', 'c'], ['c', 'b', 'a']), 0);
  assert.ok(Math.abs(rankCredit(['a', 'b', 'c'], ['b', 'a', 'c']) - 2 / 3) < 1e-9);
  assert.equal(numberCredit({ correct: 100, scale: 'log' }, 100), 1);
  assert.equal(numberCredit({ correct: 100, scale: 'log' }, 1000), 0);
  assert.ok(numberCredit({ correct: 100, scale: 'log' }, 150) > 0.5);
  assert.equal(numberCredit({ correct: 3, exactish: true }, 4), 0.5);
  assert.equal(numberCredit({ correct: 3, exactish: true }, 5), 0);
  assert.equal(numberCredit({ correct: 10, scale: 5 }, 20), 0);
});

for (const n of [3, 6, 12]) {
  test(`Who Knew? plays to the end with ${n} players and full profiles`, () => {
    const r = play(n, 11 + n, 1);
    assert.deepEqual(r.errors, []);
    assert.deepEqual(r.leaks, []);
    assert.equal(r.results.standings.length, n);
    assert.ok(r.phases.includes('question') && r.phases.includes('reveal'));
    const g = r.room as any;
    void g;
  });
}

test('Who Knew? asks the configured number of questions and mixes categories', () => {
  for (const questions of [12, 15, 18]) {
    const r = runGame({
      game: 'whoknew',
      players: 6,
      seed: questions,
      settings: { questions },
      setup: (room, ps) => {
        const rng = new Rng(questions);
        for (const p of ps) room.profiles.set(p.id, randomProfile(rng, 1));
      },
      inspect: () => {},
    });
    assert.deepEqual(r.errors, []);
    const asked = r.phases.filter((p) => p === 'question').length;
    // Phases list collapses repeats only when adjacent, and every question is followed by a reveal.
    assert.equal(asked, questions, `asked ${asked} of ${questions}`);
  }
});

test('Who Knew? survives empty profiles (opinion questions fill in) and idle players', () => {
  const r = play(4, 5, 0);
  assert.deepEqual(r.errors, []);
  assert.ok(r.phases.includes('question'));
  const r2 = runGame({ game: 'whoknew', players: 5, seed: 9, idle: ['Bot1', 'Bot2'], actRate: 0.6 });
  assert.deepEqual(r2.errors, []);
});

test('Who Knew? sparse profiles', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const r = play(3 + (seed % 9), seed, 0.4);
    assert.deepEqual(r.errors, [], `seed ${seed}`);
    assert.deepEqual(r.leaks, []);
  }
});

test('Who Knew? spreads questions across different facts', () => {
  assert.equal(questionTopic('h2h-bird-p1,p2'), 'bird');
  assert.equal(questionTopic('est-total-siblings'), 'siblings');
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const seen = new Map<string, string>();
    const r = runGame({
      game: 'whoknew',
      players: 6,
      seed,
      settings: { questions: 15 },
      setup: (room, ps) => {
        const rng = new Rng(seed * 7);
        for (const p of ps) room.profiles.set(p.id, randomProfile(rng, 1));
      },
      inspect: ({ room }) => {
        const qs = (room.game as any).questions as { key: string; category: string; topic?: string }[];
        for (const q of qs ?? []) if (q.category !== 'opinion' && !seen.has(q.key)) seen.set(q.key, q.topic ?? questionTopic(q.key));
      },
    });
    assert.deepEqual(r.errors, [], `seed ${seed}`);
    assert.ok(seen.size >= 10, `seed ${seed}: only ${seen.size} trivia questions`);
    const counts = new Map<string, number>();
    for (const t of seen.values()) counts.set(t, (counts.get(t) ?? 0) + 1);
    for (const [t, n] of counts) assert.ok(n <= 2, `seed ${seed}: topic "${t}" used ${n} times (${[...seen.keys()].join(' ')})`);
  }
});

test('final bets: slots, odds and who gets paid', () => {
  const slots = makeSlots([['a', 100], ['b', 200], ['c', 300], ['d', 300]]);
  assert.deepEqual(slots.map((s) => [s.value, s.pays]), [[null, 4], [100, 3], [200, 2], [300, 3]]);
  assert.deepEqual(slots[3].by, ['c', 'd']);
  assert.equal(slots[winningSlot(slots, 299)].value, 200, 'closest that is not too high');
  assert.equal(slots[winningSlot(slots, 300)].value, 300);
  assert.equal(winningSlot(slots, 50), 0, 'everyone went over');
  const { deltas } = settle(slots, 250, new Map([['a', { free: 2, own: 2, stake: 400 }], ['c', { free: 1, own: 3, stake: 200 }], ['d', { free: null, own: null, stake: 0 }]]), 100);
  assert.deepEqual(deltas, { a: 100 * 2 + 400, c: -200, d: 0, b: 100 });
  const crowd = makeSlots(Array.from({ length: 16 }, (_, i) => [`p${i}`, 10 + i * i]));
  assert.equal(crowd.length, MAX_SLOTS + 1);
  assert.equal(crowd.flatMap((s) => s.by).length, 16, 'nobody is lost when slots are shared');
  assert.ok(crowd.every((s) => s.pays >= 2 && s.pays <= 4));
  assert.equal(stakeLimit(1239, 0.5), 610);
});

for (const [n, bets] of [[2, false], [5, true], [16, true]] as const) {
  test(`final bets: ${bets ? 'played' : 'skipped'} with ${n} players, nothing given away early`, () => {
    const early: string[] = [], seen = new Set<string>();
    const res = runGame({
      game: 'whoknew', players: n, seed: 40 + n, settings: { finale: 'bets' },
      setup: (room, ps) => { const r = new Rng(9); for (const p of ps) room.profiles.set(p.id, randomProfile(r, 1)); },
      inspect: ({ phase, screen, players }) => {
        if (!String(phase).startsWith('bet')) return;
        seen.add(phase!);
        if (phase !== 'betReveal') for (const s of [screen, ...players.values()] as any[]) { for (const k of ['correct', 'fact', 'chart', 'win']) if (findKey(s.view, k)) early.push(k); if (s.view.bet.slots.some((x: any) => x.chips.length)) early.push('chips'); }
      },
    });
    assert.deepEqual(res.errors, []);
    assert.deepEqual(early, []);
    assert.equal(seen.has('betReveal'), bets);
  });
}

for (const [id, n] of [['dollhouse', 3], ['dollhouse', 12], ['map', 4], ['map', 16], ['forgery', 3], ['forgery', 14], ['line', 4], ['line', 12], ['split', 4], ['split', 16], ['seats', 4], ['seats', 9], ['prove', 3], ['prove', 10]] as const) {
  test(`special round ${id} with ${n} players: plays, pays and keeps its secrets`, () => {
    const seen: string[] = [], leaks: string[] = [], paid: number[] = [];
    // One unlucky game can end with nobody paid, so a few are played before calling that a fault.
    const play = (seed: number) => runGame({
      game: 'whoknew', players: n, seed, settings: { finale: id }, actRate: ['dollhouse', 'map'].includes(id) && n > 4 ? 0.6 : 1,
      setup: (room, ps) => { const r = new Rng(9); for (const p of ps) room.profiles.set(p.id, randomProfile(r, 1)); },
      inspect: ({ room, phase, screen, players }) => {
        const g = room.game as any;
        if (!g.special) return;
        if (seen.at(-1) !== phase) seen.push(phase!);
        assert.equal(g.special.id, id);
        for (const x of Object.values(g.special.gains) as number[]) paid.push(x);
        const views = [screen, ...players.values()] as any[];
        // Who is who, what is real and who said what stay hidden until the reveal.
        if (phase === 'dayWatch') for (const s of views) if (s.view.special.shadows.some((x: any) => 'who' in x)) leaks.push('shadow');
        if (phase === 'mapAsk') for (const s of views) if (['right', 'picks', 'rates', 'ties'].some((k) => findKey(s.view, k)) || s.view.special.spots.some((x: any) => x.letter === s.view.special.ask.letter && x.who)) leaks.push('map');
        if (phase === 'lineAsk') for (const s of views) if ('right' in s.view.special || s.view.special.stand.includes(s.view.special.up)) leaks.push('line');
        if (phase === 'splitAnswer' || phase === 'splitCall') for (const s of views) if (findKey(s.view.special, 'by') || findKey(s.view.special, 'yes')) leaks.push('split');
        if (phase === 'seatPlan') for (const s of views) if (findKey(s.view.special, 'stand') || findKey(s.view.special, 'about')) leaks.push('seats');
        if (phase === 'proveBet') for (const s of views) if (findKey(s.view.special, 'bets')) leaks.push('prove');
        if (phase === 'forgeVote') for (const s of views) if (s.view.special.card.options.some((o: any) => 'real' in o || 'by' in o)) leaks.push('forgery');
      },
    });
    for (let k = 0; k < 12 && (!k || !paid.some((x) => x > 0)); k++) assert.deepEqual(play(90 + n + k * 7).errors, []);
    assert.deepEqual(leaks, []);
    if (id === 'line' || id === 'split') assert.ok(paid.some((x) => x > 0));
    assert.ok(seen.length >= 3, `played: ${seen}`);
    if (id === 'map' || id === 'forgery') assert.ok(paid.some((x) => x > 0));
  });
}

test('Dollhouse: where a day puts you, and an early right name pays more', () => {
  const day = { wake: 7, bed: 23, morning: 'coffee', work: 'office', from: 9, to: 17, fun: ['tv', 'gym'] };
  const at = (h: number) => whereAt(day, h).what;
  assert.deepEqual([4, 7.5, 12, 18.75, 22.75, 23.5, 28].map(at), ['sleep', 'coffee', 'office', 'dinner', 'teeth', 'sleep', 'sleep']);
  assert.equal(whereAt({ ...day, wake: 15, bed: 7, from: 22, to: 6 }, 2).what, 'office', 'night shifts run past midnight');
  assert.equal(cleanDay({ ...day, fun: [] }), null);
  assert.equal(cleanDay({ ...day, morning: 'nope' }), null);
  assert.deepEqual([hourAt(0), hourAt(1)], [5, 25]);
  for (let i = 0; i < 20; i++) assert.ok(hourAt((i + 1) / 20) > hourAt(i / 20));
  let clock = 0, phase = '';
  const ids = ['a', 'b', 'c'], paid: Record<string, number> = {}, special = makeSpecial('dollhouse', {
    ctx: { rng: new Rng(3), ids: () => ids, name: (x: string) => x, narrate() {}, sfx() {}, after: () => () => {}, used: () => new Set(), global: {} } as any,
    people: () => [], now: () => clock, phase: () => phase, go: (p) => { phase = p; }, allIn: () => false, pay: (id, n) => { paid[id] = n; }, stop() {}, bank: () => [], weight: 1,
  });
  special.start();
  for (const id of ids) special.act(id, 'day', day);
  special.advance();
  const who = (id: string) => (special.mine(id) as any).letter as string;
  special.act('a', 'tag', { letter: who('b'), id: 'b' });
  special.act('a', 'tag', { letter: who('c'), id: 'c' });
  clock = 60000;
  special.act('b', 'tag', { letter: who('a'), id: 'a' });
  special.act('b', 'tag', { letter: who('c'), id: 'c' });
  special.act('c', 'tag', { letter: who('a'), id: 'b' });
  assert.throws(() => special.act('c', 'tag', { letter: who('c'), id: 'a' }), /others/);
  special.advance();
  assert.equal(paid.a, 400);
  assert.ok(paid.b > 160 && paid.b < 240);
  assert.equal(paid.c, undefined);
});

test('Social map: people who talk more end up closer', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f'], near = (x: string, y: string) => ('abc'.includes(x) === 'abc'.includes(y) ? 0.2 : 1.1);
  const p = layout(ids, near, new Rng(4)), d = (i: number, j: number) => Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y);
  assert.ok(Math.max(d(0, 1), d(1, 2), d(3, 4), d(4, 5)) < Math.min(d(0, 3), d(1, 4), d(2, 5)));
  assert.ok(p.every((a) => a.x >= 0 && a.x <= 1 && a.y >= 0 && a.y <= 1));
});

test('Time capsule: rarer right calls pay more, and only the subject answers', () => {
  let phase = '' as string;
  const ids = ['a', 'b', 'c', 'd'], paid: Record<string, number> = {}, q = { id: 'x', kind: 'choice', ask: 'Best?', short: 'Best', options: ['w', 'x', 'y', 'z'] };
  const special = makeSpecial('capsule', {
    ctx: { rng: new Rng(2), ids: () => ids, name: (x: string) => x, narrate() {}, sfx() {}, after: () => () => {}, used: () => new Set(), global: {} } as any,
    people: () => ids.map((id) => ({ id, name: id, p: {} })), now: () => 0, phase: () => phase, go: (p) => { phase = p; }, allIn: () => false, pay: (id, n) => { paid[id] = n; }, stop() {}, bank: () => [q as any], weight: 1,
  });
  special.start();
  const who = (special.view() as any).who as string, [x, y, z] = ids.filter((id) => id !== who);
  assert.throws(() => special.act(who, 'pick', { value: 'w' }), /seal/);
  special.act(x, 'pick', { value: 'w' });
  special.act(y, 'pick', { value: 'y' });
  special.act(z, 'pick', { value: 'z' });
  special.advance();
  assert.throws(() => special.act(x, 'pick', { value: 'w' }), /up to them/);
  special.act(who, 'pick', { value: 'w' });
  assert.deepEqual(paid, { [x]: 200, [who]: 40 });
});

test('Social map: one light at a time, and whoever it is gets the average', () => {
  let phase = '' as string;
  const ids = ['a', 'b', 'c', 'd', 'e'], got: Record<string, number> = {}, special = makeSpecial('map', {
    ctx: { rng: new Rng(8), ids: () => ids, name: (x: string) => x, narrate() {}, sfx() {}, after: () => () => {}, used: () => new Set(), global: {} } as any,
    people: () => ids.map((id) => ({ id, name: id, p: {} })), now: () => 0, phase: () => phase, go: (p) => { phase = p; }, allIn: () => false, pay: (id, n) => { got[id] = n; }, stop() {}, bank: () => [], weight: 1,
  });
  special.start();
  assert.equal(String(phase), 'mapRate');
  for (const x of ids) special.act(x, 'rate', { rates: Object.fromEntries(ids.filter((y) => y !== x).map((y) => [y, 'ab'.includes(x) === 'ab'.includes(y) ? 4 : 1])) });
  special.advance();
  const letters = Object.fromEntries(ids.map((id) => [(special.mine(id) as any).letter, id]));
  let turns = 0;
  while ((phase as string) === 'mapAsk') {
    const v = special.view() as any, target = letters[v.ask.letter], others = ids.filter((x) => x !== target);
    assert.equal((special.mine(target) as any).isMe, true);
    assert.throws(() => special.act(target, 'pick', { value: target }), /names/);
    const worth = (special.mine(others[0]) as any).worth;
    assert.equal(worth, lightPays((special.mine(others[0]) as any).names.length), 'paid by the names on your own list');
    const wrong = (x: string) => (special.mine(x) as any).names.find((y: string) => y !== target) ?? target;
    for (const k of Object.keys(got)) delete got[k];
    special.act(others[0], 'pick', { value: target });
    const miss = wrong(others[1]);
    special.act(others[1], 'pick', { value: miss });
    special.act(target, 'pick', { value: (special.mine(target) as any).names[0] });
    special.advance();
    assert.equal(got[others[0]], worth);
    if (miss !== target) assert.equal(got[target], worth / 2, 'one of two knew');
    special.advance();
    turns++;
  }
  assert.equal(turns, 3, 'the last two lights are hardly a guess');
  assert.equal(phase, 'mapReveal');
});

test('the finale rotates: a group sees all the ready ones before any repeats, one a game', (t) => {
  for (const id of ['dollhouse', 'map', 'forgery', 'line', 'split', 'seats', 'prove', 'bets'] as const) READY.add(id);
  t.after(() => READY.clear());
  const used = new Map<string, Set<string>>(), seen: string[] = [];
  for (let i = 0; i < 16; i++) {
    const kinds = new Set<string>();
    const res = runGame({
      game: 'whoknew', players: 6, seed: 300 + i,
      setup: (room, ps) => { const r = new Rng(9), was = used.get('x'); for (const p of ps) room.profiles.set(p.id, randomProfile(r, 1)); if (was) for (const x of was) (room as any).used_('whoknew-special').add(x); },
      inspect: ({ room }) => { const g = room.game as any; if (g?.finale) { kinds.add(g.finale); used.set('x', new Set(g.ctx.used('whoknew-special'))); } },
    });
    assert.deepEqual(res.errors, []);
    assert.equal(kinds.size, 1, 'one finale a game');
    seen.push([...kinds][0]);
  }
  assert.equal(new Set(seen.slice(0, 8)).size, 8, seen.join());
  assert.equal(new Set(seen.slice(8)).size, 8, seen.join());
});

test('no finale until one is ready', () => {
  const res = runGame({ game: 'whoknew', players: 5, seed: 3, inspect: ({ room }) => assert.equal((room.game as any)?.finale ?? null, null) });
  assert.deepEqual(res.errors, []);
});

test('The Lineup: which gaps a number fits', () => {
  assert.deepEqual(fits([3, 5, 9], 1), [0]);
  assert.deepEqual(fits([3, 5, 9], 6), [2]);
  assert.deepEqual(fits([3, 5, 9], 5), [1, 2], 'a tie goes on either side');
  assert.deepEqual(fits([5, 5], 5), [0, 1, 2]);
  assert.ok(spotPays(5) > spotPays(2));
});

test('Down the middle: how even a split is', () => {
  assert.equal(evenness(3, 3), 1);
  assert.equal(evenness(3, 4), 1, 'as even as seven can be');
  assert.equal(evenness(6, 0), 0);
  assert.ok(evenness(4, 2) > evenness(5, 1));
  assert.equal(evenness(1, 0), 0);
});

test('Seating plan: every set of clues is true and leaves exactly one table', () => {
  const nums = BANK.filter((q) => q.kind === 'num' && !q.city && q.top).slice(0, 14), r = new Rng(5);
  const all = (ids: string[]): string[][] => (ids.length < 2 ? [ids] : ids.flatMap((x, i) => all([...ids.slice(0, i), ...ids.slice(i + 1)]).map((o) => [x, ...o])));
  for (const n of [4, 5, 6]) for (let k = 0; k < 8; k++) {
    const guests = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, p: Object.fromEntries(nums.map((q) => [bankKey(q.id), (q.min ?? 0) + r.int(60)])) as any }));
    const seats = r.shuffle(guests.map((g) => g.id)), clues = makeClues(seats, tellsOf(guests, BANK), (id) => id.toUpperCase(), r)!;
    assert.ok(clues, `${n} guests`);
    assert.ok(clues.every((c) => c.ok(seats)));
    assert.equal(all(seats).filter((o) => clues.every((c) => c.ok(o))).length, 1);
    assert.ok(clues.length <= n + 3, `${clues.length} clues for ${n}`);
    assert.ok(clues.every((c) => c.about.length > 0), 'every clue needs something you know');
  }
});

test('Prove it: only the referee counts, and they and the performer cannot bet', () => {
  let phase = '', next = () => {};
  const ids = ['a', 'b', 'c', 'd', 'e'], got: Record<string, number> = {}, special = makeFinale('prove', {
    ctx: { rng: new Rng(4), ids: () => ids, name: (x: string) => x, narrate() {}, sfx() {}, after: () => () => {}, used: () => new Set(), global: {} } as any,
    people: () => [], now: () => 0, phase: () => phase, go: (p, _s, f) => { phase = p; next = f; }, allIn: () => false, pay: (id, n) => { got[id] = n; }, stop() {}, bank: () => [], weight: 1,
  });
  special.start();
  const { who, ref } = special.view() as any, [x, y] = ids.filter((id) => id !== who && id !== ref), dare = (special.mine(who) as any).dares[0];
  assert.throws(() => special.act(x, 'dare', { id: dare.id, level: 1 }), /their dare/);
  special.act(who, 'dare', { id: dare.id, level: 1 });
  assert.throws(() => special.act(who, 'bet', { yes: true }), /doing it/);
  assert.throws(() => special.act(ref, 'bet', { yes: true }), /Referees/);
  special.act(x, 'bet', { yes: true });
  special.act(y, 'bet', { yes: false });
  next();
  next();
  assert.throws(() => special.act(x, 'count', {}), /referee/);
  for (let i = 0; i < dare.targets[1]; i++) special.act(ref, 'count', {});
  special.act(ref, 'count', { undo: true });
  next();
  assert.equal((special.view() as any).did, false, 'one short');
  assert.deepEqual(got, { [y]: 75, [ref]: 38 });
});

test('Who Knew? never asks more than two age questions in a game, whoever is playing', () => {
  // Judged by the words on the screen, not by the game's own bookkeeping, which is what let them through before.
  const words = /\b(old|older|oldest|young|younger|youngest|ages?|birthdays?|elders)\b|counting the year/i;
  for (const n of [2, 3, 4, 6, 9, 16])
    for (let seed = 1; seed <= 8; seed++) {
      const seen = new Map<string, string>();
      const r = runGame({
        game: 'whoknew', players: n, seed: seed * 17 + n, settings: seed % 2 ? {} : { finale: 'bets' },
        setup: (room, ps) => { const rng = new Rng(seed); for (const p of ps) if (seed % 3) room.profiles.delete(p.id); else room.profiles.set(p.id, randomProfile(rng, 1)); },
        inspect: ({ room }) => {
          const g = room.game as any;
          for (const q of [...(g?.questions ?? []), ...(g?.bets ?? [])]) if (q.category !== 'opinion') seen.set(q.key, [q.text, q.sub, ...(q.category === 'fibs' ? q.options.map((o: any) => o.label) : [])].join(' '));
        },
      });
      assert.deepEqual(r.errors, []);
      const age = [...seen.values()].filter((t) => words.test(t));
      assert.ok(age.length <= 2, `${n} players, seed ${seed}: ${age.join(' | ')}`);
    }
});

test('Who Knew? gives one group nothing twice while there is anything new, and strangers something different', () => {
  asked.load();
  const played = (seeds: number[], used = new Map<string, Set<string>>()) => {
    const ids: string[] = [];
    for (const seed of seeds) {
      let bank: string[] = [];
      runGame({ game: 'whoknew', players: 5, seed, setup: (room, ps) => { room.used = used; for (const p of ps) room.profiles.delete(p.id); }, inspect: ({ room }) => { bank = [...((room.game as any)?.askedBank ?? [])]; } });
      ids.push(...bank);
    }
    return ids;
  };
  const ours = played([1, 2, 3, 4, 5, 6]);
  assert.equal(new Set(ours).size, ours.length);
  assert.ok(!played([7, 8]).some((id) => ours.includes(id)));
  const natures = ours.map((id) => natureOf(BANK_BY_ID[id]));
  for (const k of ['fact', 'taste', 'whatIf']) assert.ok(natures.filter((x) => x === k).length >= ours.length * 0.2, `${k}: ${natures}`);
  asked.load();
});
