import { blueprint, checkWork } from '../../game/shared/factory/work';
const proof = (key: string) => blueprint(key, 1)?.marks.join('');
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  lanes,
  sets,
  direction,
  floor,
  award,
  arrive,
  depart,
  choices,
  recipes,
  parts,
  combine,
  patience,
  payout,
  botChoice,
} from '../../game/shared/factory/sim';
import { registerLab } from '../../game/shared/factory/lab';
import { Room } from '../../game/server/framework/room';
import { MODULES } from '../../game/server/games';
import { Factory, type FactoryView } from '../../game/server/games/factory';
import { GAMES } from '../../game/shared/games';

const seats = ['a', 'b', 'c', 'd'];
test('factory is absent from the regular picker', () => assert(!GAMES.some((g) => g.id === 'factory')));
test('every partnership in three matches, complete lineups through 16 seats', () => {
  const pairs = new Set<string>();
  for (let m = 0; m < 3; m++) for (const team of lanes(seats, 2, true, m)) pairs.add(team.join(''));
  assert.equal(pairs.size, 6);
  for (const [n, size] of [
    [2, 1],
    [4, 2],
    [6, 2],
    [6, 3],
    [8, 4],
    [9, 3],
    [10, 5],
    [16, 4],
  ]) {
    const ids = Array.from({ length: n }, (_, i) => 'p' + i);
    for (let m = 0; m < 5; m++) assert.deepEqual(lanes(ids, size, true, m).flat().sort(), ids.slice().sort());
  }
  assert.throws(() => lanes(seats, 3, true, 0));
});
test('one load, one claim, rotating priority and recovery', () => {
  const f = floor(seats.slice(0, 2), 1);
  f.rack = ['chassis'];
  const plan = { b: 'fit:0:0:chassis:rack', a: 'fit:0:0:chassis:rack' };
  depart(f, 0, plan);
  assert.deepEqual(Object.keys(f.trips), ['a']);
  assert.equal(f.rack.length, 0);
  arrive(f, 1);
  assert(f.trips.a);
  arrive(f, 2);
  depart(f, 2, { a: 'make:body', b: 'make:boiler' });
  assert.deepEqual(Object.keys(f.trips), ['b']);
  arrive(f, 3);
  assert.equal(f.stock.length, 0);
  arrive(f, 4);
  assert.deepEqual(f.stock, ['boiler']);
  depart(f, 4, { a: 'store:boiler' });
  arrive(f, 5);
  assert.deepEqual(f.rack, ['boiler']);
  depart(f, 5, { a: 'clear:boiler:rack' });
  arrive(f, 6);
  assert.deepEqual(f.rack, []);
});
test('rack placement and belt direction affect arrival, and a long trip keeps its worker and part', () => {
  const near = floor(['a', 'b'], 1),
    far = floor(['a', 'b'], 1);
  near.rackLeft = true;
  near.rack = ['chassis'];
  far.rack = ['chassis'];
  for (const f of [near, far]) depart(f, 0, { a: 'fit:0:0:chassis:rack' });
  assert.equal(near.trips.a.arrival, 1);
  assert.equal(far.trips.a.arrival, 2);
  assert(near.trips.a.seconds < far.trips.a.seconds);
  arrive(far, 1);
  depart(far, 1, { a: 'make:body' });
  assert.equal(far.trips.a.key, 'fit:0:0:chassis:rack');
  assert.equal(far.bays[0].loaded.length, 0);
  arrive(far, 2);
  assert.deepEqual(far.bays[0].loaded, ['chassis']);
  const times = [false, true].map((reverse) => {
    const f = floor(['a', 'b'], 1);
    f.bays[0].product = 'cart';
    f.bays[0].ready = 0;
    f.positions.a = [0, -2.44];
    f.reversed[0] = reverse;
    depart(f, 0, { a: 'ship:0:0' });
    return f.trips.a.arrival;
  });
  assert(times[0] < times[1]);
});
test('shipping matches contents, settles simultaneous orders oldest first and never pays for an unwanted toy', () => {
  const f = floor(['a', 'b'], 1);
  Object.assign(f.bays[0], { product: 'boat', ready: 0 });
  Object.assign(f.bays[1], { product: 'cart', ready: 0 });
  depart(f, 0, { a: 'ship:0:0', b: 'ship:1:0' });
  arrive(f, 1);
  assert.equal(f.score, 12);
  assert.deepEqual(
    f.orders.map((t) => t.ticket),
    [3, 4, 5, 6],
  );
  const g = floor(['a', 'b'], 1);
  g.bays[0].loaded = ['boiler', 'wheels', 'chassis'];
  depart(g, 0, { a: 'build:0:0' });
  arrive(g, 1);
  assert.equal(g.bays[0].product, 'train');
  depart(g, 2, { a: 'ship:0:0' });
  arrive(g, 3);
  assert.equal(g.score, 0);
  assert.equal(g.orders[0].ticket, 1);
  assert.match(g.feedback.a, /No order/);
});
test('patience decays by simulation time, keeping base pay and priority after expiry', () => {
  const f = floor(['a', 'b'], 1);
  assert.equal(patience(f.orders[0], -1), 1);
  assert.deepEqual(
    [0, 9, 18].map((s) => payout(f, 0, s)),
    [6, 5, 4],
  );
  assert.equal(payout(f, 1, 22), 3);
});
test('counters accept arbitrary parts. Both workers can transfer, misassemble and recover them', () => {
  const f = floor(['a', 'b'], 1);
  f.stock = ['body', 'boiler'];
  depart(f, 0, { a: 'fit:2:0:body', b: 'fit:2:0:boiler' });
  arrive(f, 2);
  assert.deepEqual(new Set(f.bays[2].loaded), new Set(['body', 'boiler']));
  depart(f, 2, { b: 'fit:1:0:body:2', a: 'fit:1:0:boiler:2' });
  arrive(f, 4);
  assert.deepEqual(f.bays[2].loaded, []);
  depart(f, 4, { a: 'build:1:0', b: 'clear:boiler:1' });
  arrive(f, 6);
  assert.equal(f.bays[1].product, null);
  assert.equal(f.bays[1].loaded.length, 2);
  assert.match(f.feedback.a, /don’t fit/);
  depart(f, 6, { b: 'fit:3:0:boiler:1' });
  arrive(f, 8);
  assert.deepEqual(f.bays[3].loaded, ['boiler']);
  assert.equal(combine(['wheels', 'chassis']), 'cart');
  assert.equal(combine(['wheels', 'chassis', 'boiler']), 'train');
  assert.equal(combine(['wheels', 'wheels']), null);
});
test('each round has five distinct kits and equal work per active machine', () => {
  const kits = Object.values(recipes).map((r) => [...r.needs].sort().join('/'));
  assert.equal(new Set(kits).size, kits.length);
  for (const [i, set] of sets.entries()) {
    const counts: Record<string, number> = {};
    assert.equal(new Set(set.toys).size, 5);
    for (const toy of set.toys)
      for (const part of recipes[toy].needs) {
        const m = parts[part].machine;
        counts[m] = (counts[m] ?? 0) + 1;
      }
    assert.deepEqual(counts, i ? { Saw: 3, Press: 3, Lathe: 3, Bender: 3 } : { Saw: 4, Lathe: 4, Press: 4 });
  }
});
test('bending requires ordered work and unlocks with rescue orders', () => {
  assert(!choices(floor(seats, 1), 0).some((j) => j.to === 'Bender'));
  assert(choices(floor(seats, 1, 1), 0).some((j) => j.key === 'make:hook'));
  const key = 'make:hook',
    work = blueprint(key, 2)!.marks;
  assert.equal(checkWork(key, 2, work.join('')), 'ok');
  assert.equal(checkWork(key, 2, [...work].reverse().join('')), 'mistake');
});
test('lathe accepts matching repeated widths and distinguishes a miscut from malformed work', () => {
  assert.equal(checkWork('make:boiler', 1, '331'), 'ok');
  assert.equal(checkWork('make:boiler', 1, '232'), 'mistake');
  assert.equal(checkWork('make:body', 1, '234'), 'invalid');
  assert.equal(checkWork('make:wheels', 1, '111'), 'invalid');
});
test('bots can build the whole catalog', () => {
  for (const [index, set] of sets.entries()) {
    const f = floor(['a', 'b'], 72, index);
    const shipped = new Set();
    for (let s = 0; s < 50; s++) {
      arrive(f, s);
      for (const id of f.ids) {
        if (f.trips[id]) continue;
        const job = botChoice(f, s);
        if (!job) continue;
        if (job.to === 'Dock') shipped.add(f.bays[job.bay!].product);
        depart(f, s, { [id]: job.key });
      }
    }
    assert.deepEqual(shipped, new Set(set.toys));
  }
});
test('each recipe assembles, ships once and invalidates stale orders', () => {
  for (const product of Object.keys(recipes) as (keyof typeof recipes)[]) {
    const f = floor(['a', 'b'], 1);
    f.orders[0].product = product;
    f.stock = [...recipes[product].needs];
    let s = 0;
    for (const p of recipes[product].needs) {
      depart(f, s, { a: 'fit:0:0:' + p });
      assert(f.trips.a);
      while (f.trips.a) arrive(f, ++s);
    }
    assert(!choices(f, s).some((j) => j.to === 'Dock'));
    assert.equal(f.bays[0].product, null);
    depart(f, s, { a: 'build:0:0' });
    arrive(f, ++s);
    assert.equal(f.bays[0].product, product);
    assert(!choices(f, s).some((j) => j.to === 'Dock'));
    arrive(f, ++s);
    depart(f, s, { a: 'ship:0:0', b: 'ship:0:0' });
    assert.equal(f.score, 0);
    arrive(f, ++s);
    assert.equal(f.score, recipes[product].value + 1 + Math.ceil(patience({ product, ticket: 1, born: 0 }, s) * 2));
    depart(f, s, { a: 'ship:0:0' });
    assert.deepEqual(f.trips, {});
  }
});
test('series points follow each worker across teams', () => {
  const points: Record<string, number> = {};
  for (let m = 0; m < 3; m++) {
    const floors = lanes(seats, 2, true, m).map((ids) => floor(ids, m));
    if (m !== 2) floors[0].score = 100;
    award(floors, points);
  }
  assert.deepEqual(points, { a: 5, b: 3, c: 3, d: 1 });
});

function setup(humans = 0, minutes = 3, matches = 3, rotate: boolean | 'days' = true) {
  registerLab();
  MODULES.factory = { id: 'factory', create: (ctx) => new Factory(ctx) };
  const room = new Room('TEST', { emitTo() {} }, false, 123);
  room.gameId = 'factory';
  const players = seats.map((s, i) => room.addPlayer(s, i < humans ? s : null, i >= humans));
  room.host('setSettings', { minutes, matches, mode: rotate === 'days' ? 'days' : rotate ? 'rotate' : 'fixed' });
  room.start();
  return { room, players, view: () => room.snapshot(null).view as FactoryView };
}
test('private drafts, vote isolation, revision ordering and synchronized start', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const { room, players, view } = setup(4);
  const match = view().match;
  const edit = (i: number, key: string, revision = 1) =>
    room.action(players[i], 'factory:refit', { match, key, revision });
  const vote = (i: number, key: string, revision = 1) =>
    room.action(players[i], 'factory:vote', { match, key, revision });
  assert.throws(() => edit(1, '1000111'));
  edit(0, '1001-11', 2);
  assert.throws(() => edit(0, '0000-11'));
  edit(1, '0010-11');
  assert.equal(room.snapshot(players[0]).view.draft.key, '1001-11');
  assert.equal(room.snapshot(players[1]).view.draft.key, '0010-11');
  assert(!view().floors[0].rackLeft);
  assert.throws(() => vote(0, '1001-11'));
  t.mock.timers.tick(18000);
  assert.equal(view().phase, 'vote');
  assert.equal(room.snapshot(players[2]).view.ballots[0].length, 1);
  assert.throws(() => vote(2, '1001-11'));
  assert.throws(() => vote(0, '0000-11'));
  assert.throws(() => edit(1, '0000-11', 3));
  vote(0, '0010-11');
  vote(0, '1001-11', 2);
  vote(1, '1001-11');
  assert.throws(() => vote(0, '0010-11'));
  t.mock.timers.tick(10000);
  assert.equal(view().phase, 'shift');
  assert.equal(view().slot, -2);
  assert.equal(direction(view().floors[0], 0), -1);
  assert(view().floors[0].rackLeft);
  assert.equal(view().decisions[0]?.tie, false);
  assert(!view().floors[1].swapped);
  assert.throws(() => vote(0, '0010-11', 3));
  room.dispose();
});
test('split and empty ballots pick a tied proposal once, agreement skips voting', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  for (const mode of ['split', 'empty', 'agree']) {
    const { room, players, view } = setup(4);
    const match = view().match;
    const act = (seat: number, type: string, key: string) =>
      room.action(players[seat], type, { key, revision: 1, match });
    act(0, 'factory:refit', '1000-11');
    if (mode === 'agree') act(1, 'factory:refit', '1000-11');
    t.mock.timers.tick(18000);
    if (mode === 'agree') {
      assert.equal(view().phase, 'shift');
      assert(view().floors[0].swapped);
    } else {
      if (mode === 'split') {
        act(0, 'factory:vote', '1000-11');
        act(1, 'factory:vote', '0000-11');
      }
      t.mock.timers.tick(10000);
      const winner = view().decisions[0]!;
      assert(winner.tie);
      assert(players.slice(0, 2).some((p) => p.id === winner.winner));
      assert.equal(view().floors[0].swapped, winner.winner === players[0].id);
    }
    room.dispose();
  }
});
test('losing a spectator keeps the shift alive, losing a seat cancels without wins', () => {
  const { room, players } = setup(4);
  room.trackWins = true;
  const visitor = room.addPlayer('visitor', 'v');
  assert.equal(visitor.inGame, false);
  room.removePlayer(visitor.id);
  assert.equal(room.stage, 'playing');
  room.removePlayer(players[1].id);
  assert.equal(room.stage, 'lobby');
  assert.equal(room.wins.size, 0);
  room.dispose();
});
test('all 18 series configurations settle once with identical bot output and clean resets', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  for (const minutes of [3, 4, 5])
    for (const matches of [3, 4, 5])
      for (const rotate of [true, false]) {
        const { room, view } = setup(0, minutes, matches, rotate);
        const tokens = new Set<string>();
        for (let m = 0; m < matches; m++) {
          const v = view();
          tokens.add(v.match);
          t.mock.timers.tick(18000);
          assert(v.floors.every((f) => !f.score && !f.stock.length));
          assert.equal(v.round, m + 1);
          for (let i = 0; i < minutes * 10 + 2; i++) t.mock.timers.tick(6000);
          const end = view();
          assert.equal(end.phase, 'break');
          assert(end.floors[0].score > 0);
          assert.equal(end.floors[0].score, end.floors[1].score);
          t.mock.timers.tick(12000);
        }
        assert.equal(tokens.size, matches);
        assert.equal(room.stage, 'results');
        assert(room.results?.standings.every((s) => s.score === matches));
        room.toLobby();
        t.mock.timers.tick(60000);
        assert.equal(room.stage, 'lobby');
        room.dispose();
      }
});
test('a real Room executes delayed plans identically, pauses, resumes and rejects stale changes', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  for (const lag of [0, 250, 1000, 2000]) {
    const { room, players, view } = setup(4);
    t.mock.timers.tick(18000);
    const [a, b] = players;
    const match = view().match;
    const edit = (key: string, revision: number) =>
      room.action(a, 'factory:plan', { match, slot: 0, key, revision, work: proof(key) });
    t.mock.timers.tick(lag + 5500 + lag);
    edit('make:boiler', 1);
    edit('make:wheels', 2);
    edit('make:wheels', 2);
    assert.throws(() => edit('make:boiler', 2));
    assert.throws(() => edit('make:boiler', 1));
    assert.equal(room.snapshot(players[2]).view.plans.length, 0);
    room.action(b, 'factory:plan', {
      match,
      slot: 0,
      revision: 1,
      key: 'make:chassis',
      work: proof('make:chassis'),
    });
    room.host('pause', {});
    t.mock.timers.tick(30000);
    assert.throws(() => edit('', 3));
    room.host('resume', {});
    t.mock.timers.tick(6500 - 2 * lag);
    assert.equal(view().floors[0].trips[a.id].key, 'make:wheels');
    assert.throws(() => edit('', 3));
    room.disconnect('a');
    room.resume(a.id, a.token, 'new');
    assert.equal(room.snapshot(a).view.floors[0].trips[a.id].key, 'make:wheels');
    t.mock.timers.tick(180000);
    assert.equal(view().phase, 'break');
    t.mock.timers.tick(12000);
    assert.throws(() => edit('make:wheels', 4));
    room.dispose();
  }
});
test('opposing crews ship together with fast and slow connections swapped', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  for (const slow of [0, 2]) {
    const { room, players, view } = setup(4);
    t.mock.timers.tick(18000);
    const match = view().match;
    for (const [slot, key] of [
      [0, 'make:wheels'],
      [0, 'make:chassis'],
      [2, 'fit:0:0:chassis'],
      [2, 'fit:0:0:wheels'],
      [4, 'build:0:0'],
      [6, 'ship:0:0'],
    ] as const) {
      // Both phones decide one second after seeing the newly opened slot.
      for (const seat of [0, 2]) {
        const delay = seat === slow ? 2000 : 0;
        setTimeout(
          () =>
            room.action(players[seat + Number(key.endsWith('chassis'))], 'factory:plan', {
              match,
              slot,
              key,
              revision: 1,
              work: proof(key),
            }),
          slot * 6000 + delay + 1000 + delay,
        );
      }
    }
    for (let i = 0; i < 55; i++) t.mock.timers.tick(1000);
    assert.deepEqual(
      view().floors.map((f) => f.score),
      [6, 6],
    );
    room.dispose();
  }
});
test('the last scheduled shipment counts, a job after closing does not', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 2000 });
  const { room, players, view } = setup(4);
  t.mock.timers.tick(18000);
  const match = view().match;
  function job(slot: number, key: string, i = 0) {
    room.action(players[i], 'factory:plan', { match, slot, key, revision: 1, work: proof(key) });
  }
  job(0, 'make:wheels');
  job(0, 'make:chassis', 1);
  t.mock.timers.tick(12000);
  job(2, 'fit:0:0:chassis', 1);
  job(2, 'fit:0:0:wheels');
  t.mock.timers.tick(12000);
  job(4, 'build:0:0');
  t.mock.timers.tick(25 * 6000);
  job(29, 'ship:0:0');
  t.mock.timers.tick(12000);
  assert.equal(view().floors[0].score, 0);
  assert.throws(() => job(30, 'ship:0:0'));
  t.mock.timers.tick(6000);
  assert.equal(view().floors[0].score, 4);
  assert.equal(view().points[players[0].id], 2);
  room.dispose();
});
test('manual work rejects missing steps and a bad press setup loses a trip without consuming stock', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const { room, view, players } = setup(4);
  t.mock.timers.tick(18000);
  const key = 'make:wheels',
    match = view().match;
  const plan = { match, slot: 0, key, revision: 1 };
  const submit = (work?: string) => room.action(players[0], 'factory:plan', { ...plan, work });
  assert.throws(() => submit());
  assert.throws(() => submit('111'));
  submit(proof(key) === '123' ? '124' : '123');
  assert(!('mistake' in view().plans[0]));
  t.mock.timers.tick(12000);
  const f = view().floors[0];
  assert.match(f.notes[players[0].id], /Misfit/);
  assert.deepEqual(f.trips, {});
  assert.deepEqual(f.rack, []);
  room.dispose();
});
test('a revised blueprint rescues a mistake, and bolts must be tightened in order', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const { room, view, players } = setup(4);
  t.mock.timers.tick(18000);
  const key = 'make:boiler',
    match = view().match;
  const work = proof(key)!;
  const plan = { match, slot: 0, key, revision: 1 };
  room.action(players[0], 'factory:plan', { ...plan, work: [...work].reverse().join('') });
  assert(!('mistake' in view().plans[0]));
  room.action(players[0], 'factory:plan', { ...plan, revision: 2, work });
  t.mock.timers.tick(24000);
  assert.deepEqual(view().floors[0].stock, ['boiler']);
  assert.equal(checkWork('build:0:0', 1, [...proof('build:0:0')!].reverse().join('')), 'mistake');
  room.dispose();
});
test('next day carries production, refits and revenue, without leaking old commands', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const { room, players, view } = setup(4, 3, 3, 'days');
  t.mock.timers.tick(18000);
  const match = view().match;
  const refit = (i: number, key: string) => room.action(players[i], 'factory:refit', { match, key, revision: 1 });
  assert.throws(() => refit(0, 'swap'));
  const job = (slot: number, key: string, i = 0) =>
    room.action(players[i], 'factory:plan', { match, slot, key, revision: 1, work: proof(key) });
  job(0, 'make:wheels');
  job(0, 'make:chassis', 1);
  t.mock.timers.tick(12000);
  job(2, 'fit:0:0:chassis', 1);
  job(2, 'fit:0:0:wheels');
  t.mock.timers.tick(12000);
  job(4, 'build:0:0');
  t.mock.timers.tick(12000);
  job(6, 'ship:0:0');
  t.mock.timers.tick(23 * 6000);
  job(29, 'make:boiler');
  t.mock.timers.tick(18000);
  assert.equal(view().phase, 'break');
  refit(0, '1000111');
  refit(1, '0000011');
  t.mock.timers.tick(24000);
  assert.equal(view().phase, 'vote');
  room.action(players[1], 'factory:vote', { match, key: '1000111', revision: 1 });
  t.mock.timers.tick(10000);
  const f = view().floors[0];
  assert.equal(view().round, 2);
  assert.equal(f.swapped, true);
  assert.equal(f.driver, 1);
  assert.equal(f.score, 6);
  assert.equal(f.bays[0].serial, 1);
  assert.equal(f.featured, 'cart');
  assert.equal(f.running[0].ready, 1);
  assert.deepEqual(
    f.ids,
    players.slice(0, 2).map((p) => p.id),
  );
  assert.throws(() => refit(0, 'normal'));
  t.mock.timers.tick(18000);
  assert.deepEqual(view().floors[0].stock, ['boiler']);
  t.mock.timers.tick(174000);
  t.mock.timers.tick(24000);
  t.mock.timers.tick(192000);
  t.mock.timers.tick(12000);
  assert.equal(room.stage, 'results');
  assert.deepEqual(
    room.results?.standings.map((s) => s.score),
    [6, 6, 0, 0],
  );
  room.dispose();
});
test('the powered bench completes on delivery and the featured product pays an extra point', () => {
  const f = floor(['a', 'b'], 2);
  f.stock = ['chassis', 'wheels'];
  f.driver = 0;
  f.featured = 'cart';
  depart(f, 0, { a: 'fit:0:0:chassis', b: 'fit:0:0:wheels' });
  arrive(f, 1);
  arrive(f, 2);
  depart(f, 2, { b: 'build:0:0' });
  arrive(f, 3);
  assert.equal(f.bays[0].ready, 3);
  depart(f, 3, { b: 'ship:0:0' });
  arrive(f, 4);
  assert.equal(f.score, 7);
});
