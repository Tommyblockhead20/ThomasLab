import { clockwork } from '../tools/factory-upgrades';
import { split } from '../../game/shared/factory/crews';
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
  manualChoices,
  rawStock,
  machinesFor,
  legacySets,
  manualBotChoice,
  rotationFor,
  closeOrders,
  layoutKey,
  performLocal,
  stationInfo,
  nextDay,
  perkInfo,
  perkOffers,
  destinations,
  type Floor,
} from '../../game/shared/factory/sim';
import { center, defaultPlace, type Cell } from '../../game/shared/factory/travel';
import { registerLab } from '../../game/shared/factory/lab';
import { Room } from '../../game/server/framework/room';
import { MODULES } from '../../game/server/games';
import { Factory, type FactoryView } from '../../game/server/games/factory';
import { GAMES } from '../../game/shared/games';

const seats = ['a', 'b', 'c', 'd'];
const K = (o: { rack?: Cell; swap?: boolean; rev?: [boolean, boolean]; driver?: number }) =>
  layoutKey({
    place: {
      ...defaultPlace,
      ...(o.rack ? { Rack: o.rack } : {}),
      ...(o.swap ? { belt0: defaultPlace.belt1, belt1: defaultPlace.belt0 } : {}),
    },
    reversed: o.rev ?? [false, false],
    driver: o.driver ?? null,
  });
const A = K({ rack: [3, 4], rev: [true, false] }),
  B = K({ rev: [false, true] }),
  D = K({}),
  S = K({ swap: true });
test('factory is in the regular picker with manual controls by default', () => {
  const meta = GAMES.find((g) => g.id === 'factory');
  assert.deepEqual(meta?.players, [2, 16]);
});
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
  f.place = { ...f.place, Rack: [7, 0] };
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
  f.place = { ...f.place, Rack: defaultPlace.Rack };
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
  near.place = { ...near.place, Rack: [3, 4] };
  far.place = { ...far.place, Rack: [7, 0] };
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
    f.positions.a = center(3, 1);
    f.reversed[0] = reverse;
    depart(f, 0, { a: 'ship:0:0' });
    return f.trips.a.seconds;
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
test('each round has distinct kits supported by the available machines', () => {
  const kits = Object.values(recipes).map((r) => [...r.needs].sort().join('/'));
  assert.equal(new Set(kits).size, kits.length);
  for (const [i, set] of sets.entries()) {
    const counts: Record<string, number> = {};
    assert.equal(new Set(set.toys).size, set.toys.length);
    for (const toy of set.toys)
      for (const part of recipes[toy].needs) {
        const m = parts[part].machine;
        counts[m] = (counts[m] ?? 0) + 1;
      }
    assert(Object.keys(counts).every((m) => machinesFor(i).some((machine) => machine === m)));
  }
  assert.equal(rawStock.length, 5);
  assert.equal(machinesFor(4).length, 6);
  assert.equal(new Set(sets.flatMap((set) => set.toys)).size, 15);
});
test('orders arrive on a shared seeded schedule and expiration costs revenue once', () => {
  const a = floor(['a', 'b'], 123, 0, true, 40);
  const b = floor(['c', 'd'], 123, 0, true, 40);
  assert.deepEqual(
    a.orders.map((t) => t.product),
    ['sled'],
  );
  const due = a.orders[0].due!;
  const next = a.nextOrder;
  assert(next >= 12 && next <= 14);
  for (let slot = 1; slot <= next; slot++) {
    arrive(a, slot);
    arrive(b, slot);
  }
  assert.deepEqual(a.orders, b.orders);
  assert.deepEqual(
    a.orders.map((t) => t.product),
    ['sled', 'cart'],
  );
  b.held.c = 'sled';
  depart(b, due - 1, { c: 'deliver:Dock:sled' });
  assert.equal(b.trips.c.arrival, due);
  arrive(a, due);
  arrive(b, due);
  assert.equal(a.score, -2);
  assert.equal(b.score, -2);
  assert.equal(
    a.orders.some((t) => t.ticket === 1),
    false,
  );
  arrive(a, due + 1);
  assert.equal(a.missed, 1);
  assert.equal(a.score, -2);
  const open = a.orders.length;
  assert(open > 0);
  // Orders still inside their timer at closing leave without a fee.
  closeOrders(a);
  assert.equal(a.orders.length, 0);
  assert.equal(a.score, -2);
  assert.equal(a.missed, 1);
});
test('difficulty controls initial equipment and pools ramp up by round', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((r) => machinesFor(rotationFor(r, 'starter')).length),
    [2, 3, 4, 5, 6],
  );
  assert.equal(machinesFor(rotationFor(0, 'standard')).length, 4);
  assert.equal(machinesFor(rotationFor(0, 'expert')).length, 6);
  assert.deepEqual(sets[0].toys, ['sled', 'cart']);
  assert.equal(blueprint('run:Press:wheels', 1, 2)?.marks.length, 2);
  // Simple jigs leave one step in every tool there is, and the work that sends is accepted.
  for (const key of ['run:Saw:chassis', 'run:Press:wheels', 'run:Bender:track', 'build:0:0']) {
    const p = blueprint(key, 1, 1)!;
    assert.equal(p.marks.length - (p.given ?? 0), 1, key);
    assert.equal(checkWork(key, 1, p.marks.join(''), 1), 'ok', key);
  }
  assert.equal(blueprint('make:boiler', 1, 1)!.given, 2);
  assert.equal(blueprint('run:Press:wheels', 1)?.marks.length, 3);
});
test('two manual bots ship the opening sled and avoid recycling supply', () => {
  const f = floor(['a', 'b'], 123, 0, true, 40);
  let shipped = 0;
  for (let slot = 0; slot < 40; slot++) {
    arrive(f, slot);
    shipped += Object.values(f.feedback).filter((s) => s.startsWith('Shipped')).length;
    for (const id of f.ids) {
      if (f.trips[id]) continue;
      const job = manualBotChoice(f, id, slot);
      if (!job) continue;
      assert(job.op !== 'trash' || (f.held[id] ?? '') in recipes);
      depart(f, slot, { [id]: job.key });
    }
  }
  assert(shipped >= 2, String(shipped));
});
test('station bots split parts of one order and ship on the live controller path', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  const room = new Room('TEST', { emitTo() {} }, false, 7);
  room.gameId = 'factory';
  for (let i = 0; i < 4; i++) room.addPlayer('Bot ' + i, null, true);
  room.host('setGlobal', { rules: 'never' });
  room.start();
  await Promise.resolve();
  const v = () => room.snapshot(null).view as FactoryView;
  assert.equal(v().phase, 'layout', 'no tour when the rules are switched off');
  t.mock.timers.tick(18000);
  // The two parts of a cart can be worked in parallel at different tools.
  const f = floor(['a', 'b'], 1, 0, true);
  f.orders[0].product = 'cart';
  const first = manualBotChoice(f, 'a', 0)!;
  const second = manualBotChoice(f, 'b', 0, [first])!;
  assert.notEqual(first.from, second.from);
  assert.deepEqual(new Set([first.cargo, second.cargo]), new Set(['Timber', 'Metal']));
  f.held.a = 'cart';
  assert.equal(manualBotChoice(f, 'b', 0), undefined);
  assert.equal(manualBotChoice(f, 'a', 0)?.op, 'deliver');
  for (let i = 0; i < 206; i++) t.mock.timers.tick(350);
  assert(v().floors.every((f) => f.score > 0));
  room.dispose();
});
test('manual pickup, loading and tool operation are individually resolved', () => {
  const f = floor(seats, 1, 0, true);
  const take = (slot: number, op: string, station: string, cargo?: string, part?: string) => {
    const j = manualChoices(f, 'a', slot).find(
      (j) => j.op === op && j.from === station && (!cargo || j.cargo === cargo) && (!part || j.part === part),
    );
    assert(j);
    depart(f, slot, { a: j.key });
    const arrival = f.trips.a.arrival;
    arrive(f, arrival);
    return arrival;
  };
  assert(manualChoices(f, 'a', 0).every((j) => j.op === 'pick'));
  let slot = take(0, 'pick', 'Metal');
  assert.equal(f.held.a, 'Metal');
  assert.equal(f.stock.length, 0);
  slot = take(slot, 'place', 'Saw');
  assert.equal(f.held.a, undefined);
  assert.equal(f.inputs.Saw, 'Metal');
  assert(!manualChoices(f, 'a', slot).some((j) => j.op === 'run' && j.from === 'Saw'), 'metal gives the saw nothing to make');
  slot = take(slot, 'pick', 'Saw', 'Metal');
  slot = take(slot, 'place', 'Press');
  slot = take(slot, 'run', 'Press', undefined, 'wheels');
  assert.equal(f.stock.length, 0);
  arrive(f, ++slot);
  assert.deepEqual(f.stock, ['wheels']);
  slot = take(slot, 'pick', 'Press', 'wheels');
  take(slot, 'place', 'Left belt');
  assert.deepEqual(f.bays[0].loaded, ['wheels']);
  f.bays[0].loaded.push('chassis');
  const build = manualChoices(f, 'a', slot + 5).find((j) => j.key.startsWith('build:0:'))!;
  depart(f, slot + 5, { a: build.key });
  arrive(f, slot + 9);
  assert.equal(f.bays[0].product, 'cart');
  assert.equal(f.score, 0);
  slot = take(slot + 10, 'pick', 'Left belt out', 'cart');
  assert.equal(f.score, 0);
  take(slot, 'deliver', 'Dock', 'cart');
  assert(f.score > 0);
});
test('the normal registry starts five and six with two complete manual crews', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 });
  for (const n of [5, 6]) {
    const room = new Room('TEST', { emitTo() {} }, false, 456);
    room.gameId = 'factory';
    const people = Array.from({ length: n }, (_, i) => room.addPlayer(String(i), 'Player ' + i, false));
    room.start();
    // The tour acts out one order from start to finish: by its last steps a sled has been made and sold.
    let v = room.snapshot(null).view as FactoryView, sold = 0;
    assert.equal(v.phase, 'intro');
    await Promise.resolve();
    for (let s = 0; s < 600 && v.phase === 'intro'; s++) {
      t.mock.timers.tick(500);
      v = room.snapshot(null).view as FactoryView;
      if (v.phase === 'intro') sold = Math.max(sold, v.floors[1].shipped.length);
    }
    assert.equal(sold, 1);
    assert.equal(v.phase, 'layout');
    assert(v.floors.every((f) => !f.score && !f.shipped.length), 'and none of it counts');
    assert.deepEqual(
      v.floors.map((f) => f.ids.length),
      [3, 3],
    );
    assert(v.floors.every((f) => f.manual));
    assert.equal(v.seats.includes('factory-relief'), n === 5);
    assert(people.every((p) => v.seats.includes(p.id)));
    t.mock.timers.tick(18000);
    const first = people[0];
    const msg = { match: v.match };
    assert.throws(() => room.action(first, 'factory:interact', { ...msg, key: 'pick:Metal:Metal' }), /unavailable/);
    assert.throws(
      () => room.action(first, 'factory:plan', { ...msg, key: 'pick:Metal:Metal', slot: 0 }),
      /Choose a station/,
    );
    room.action(first, 'factory:walk', { ...msg, key: 'Metal' });
    // A walk can be redirected mid-move; station actions still wait for arrival.
    room.action(first, 'factory:walk', { ...msg, key: 'Timber' });
    assert.equal((room.snapshot(null).view as FactoryView).floors.find((f) => f.trips[first.id])?.trips[first.id].to, 'Timber');
    assert.throws(
      () => room.action(first, 'factory:interact', { ...msg, key: 'pick:Metal:Metal' }),
      /Finish walking/,
    );
    room.action(first, 'factory:walk', { ...msg, key: 'Metal' });
    room.disconnect('0');
    room.resume(first.id, first.token, 'returned');
    const late = room.addPlayer('Latecomer', 'late', false);
    assert.equal(late.inGame, false);
    assert(room.snapshot(first).view.floors[0].trips[first.id]);
    t.mock.timers.tick(4500);
    assert.equal(room.snapshot(first).view.location, 'Metal');
    room.action(first, 'factory:interact', { ...msg, key: 'pick:Metal:Metal' });
    assert.equal(room.snapshot(first).view.held, 'Metal');
    assert.throws(() => room.action(first, 'factory:interact', { ...msg, key: 'place:Press:Metal' }), /unavailable/);
    room.dispose();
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
  for (const [index, set] of legacySets.entries()) {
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
  MODULES.factory = { id: 'factory', create: (ctx) => new Factory(ctx, false) };
  const room = new Room('TEST', { emitTo() {} }, false, 123);
  room.gameId = 'factory';
  const players = seats.map((s, i) => room.addPlayer(s, i < humans ? s : null, i >= humans));
  room.host('setSettings', {
    minutes,
    matches,
    mode: rotate === 'days' ? 'days' : rotate ? 'rotate' : 'fixed',
  });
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
  assert.throws(() => edit(1, K({ driver: 1 })));
  edit(0, A, 2);
  assert.throws(() => edit(0, D));
  edit(1, B);
  assert.equal(room.snapshot(players[0]).view.draft.key, A);
  assert.equal(room.snapshot(players[1]).view.draft.key, B);
  assert.deepEqual(view().floors[0].place.Rack, defaultPlace.Rack);
  assert.throws(() => vote(0, A));
  t.mock.timers.tick(18000);
  assert.equal(view().phase, 'vote');
  assert.equal(room.snapshot(players[2]).view.ballots[0].length, 1);
  assert.throws(() => vote(2, A));
  assert.throws(() => vote(0, D));
  assert.throws(() => edit(1, D, 3));
  vote(0, B);
  vote(0, A, 2);
  vote(1, A);
  assert.throws(() => vote(0, B));
  t.mock.timers.tick(10000);
  assert.equal(view().phase, 'shift');
  assert.equal(view().slot, -2);
  assert.equal(direction(view().floors[0], 0), -1);
  assert.deepEqual(view().floors[0].place.Rack, [3, 4]);
  assert.equal(view().decisions[0]?.tie, false);
  assert.deepEqual(view().floors[1].place.belt0, defaultPlace.belt0);
  assert.throws(() => vote(0, B, 3));
  room.dispose();
});
test('split and empty ballots pick a tied proposal once, agreement skips voting', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  for (const mode of ['split', 'empty', 'agree']) {
    const { room, players, view } = setup(4);
    const match = view().match;
    const act = (seat: number, type: string, key: string) =>
      room.action(players[seat], type, { key, revision: 1, match });
    act(0, 'factory:refit', S);
    if (mode === 'agree') act(1, 'factory:refit', S);
    t.mock.timers.tick(18000);
    if (mode === 'agree') {
      assert.equal(view().phase, 'shift');
      assert.deepEqual(view().floors[0].place.belt0, defaultPlace.belt1);
    } else {
      if (mode === 'split') {
        act(0, 'factory:vote', S);
        act(1, 'factory:vote', D);
      }
      t.mock.timers.tick(10000);
      const winner = view().decisions[0]!;
      assert(winner.tie);
      assert(players.slice(0, 2).some((p) => p.id === winner.winner));
      assert.equal(view().floors[0].place.belt0[0] === defaultPlace.belt1[0], winner.winner === players[0].id);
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
  refit(0, K({ swap: true, driver: 1 }));
  refit(1, K({ driver: 1 }));
  // The shop: six cards for each crew, bought together with the crew's gears, and returned without loss.
  const shop = () => view().shops[0]!;
  assert.equal(shop().cards.length, 6);
  const purse = view().floors[0].gears, card = [...shop().cards].sort((a, b) => perkInfo(a).cost - perkInfo(b).cost)[0];
  const tap = (i: number, on: boolean, key = card) => room.action(players[i], 'factory:perk', { match, key, on });
  tap(0, true);
  tap(1, true);
  assert.equal(shop().bought.length, 1, 'two taps at once are one purchase');
  assert.equal(view().floors[0].gears, purse - perkInfo(card).cost);
  tap(1, false);
  assert.equal(view().floors[0].gears, purse);
  assert.throws(() => tap(0, true, 'nonsense'));
  t.mock.timers.tick(50000);
  assert.equal(view().phase, 'vote');
  room.action(players[1], 'factory:vote', { match, key: K({ swap: true, driver: 1 }), revision: 1 });
  t.mock.timers.tick(10000);
  const f = view().floors[0];
  assert.equal(view().round, 2);
  assert.deepEqual(f.place.belt0, defaultPlace.belt1);
  assert.equal(f.driver, 1);
  assert.equal(f.score, 6);
  assert.equal(f.bays[0].serial, 1);
  assert.equal(f.featured, 'racer');
  assert.equal(f.running[0].ready, 1);
  assert.deepEqual(
    f.ids,
    players.slice(0, 2).map((p) => p.id),
  );
  assert.throws(() => refit(0, 'normal'));
  t.mock.timers.tick(18000);
  assert.deepEqual(view().floors[0].stock, ['boiler']);
  t.mock.timers.tick(174000);
  t.mock.timers.tick(50000);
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
test('next day upgrades: three different directions, and each one changes the workshop', async () => {
  const { perkOffers, payout: pay, price: cost } = await import('../../game/shared/factory/sim');
  const { buyPerk, refundPerk, stillReady } = await import('../../game/shared/factory/upgrades');
  const { journey: trip } = await import('../../game/shared/factory/travel');
  const f = floor(['a', 'b'], 7, 2, true);
  const cards = perkOffers(f, 2, 99);
  assert.deepEqual(cards.map((k) => perkInfo(k).shelf), ['tools', 'tools', 'crew', 'crew', 'shop', 'shop']);
  assert.equal(buyPerk(f, 'line:boat'), null, 'nothing is free');
  const applyPerk = (x: Floor, key: string) => { x.gears = 9; return assert.ok(buyPerk(x, key), key); };
  const before = cost(f, 'boat');
  applyPerk(f, 'line:boat');
  assert.equal(cost(f, 'boat'), before + 3);
  assert(!perkOffers(f, 2, 99).includes('line:boat'));
  const slow = floor(['a', 'b'], 7, 2, true);
  const fast = floor(['a', 'b'], 7, 2, true);
  applyPerk(fast, 'shoes');
  const job = manualChoices(slow, 'a', 0)[0];
  assert(trip(fast, 'a', job, 0).seconds < trip(slow, 'a', job, 0).seconds);
  fast.orders.push({ ticket: 1, product: 'cart', born: 0, due: 20 });
  slow.orders.push({ ticket: 1, product: 'cart', born: 0, due: 20 });
  applyPerk(fast, 'wrap');
  assert.equal(pay(fast, 0, 0), pay(slow, 0, 0) + 2);
  // Second steps wait for the first, and go back with it.
  fast.gears = 9;
  assert.equal(buyPerk(fast, 'chute'), null);
  const twin = buyPerk(fast, 'twin')!;
  assert(buyPerk(fast, 'chute'));
  refundPerk(fast, twin);
  assert(!stillReady(fast, 'chute'));
});

test('night shop machines: feeders load themselves, twin tooling doubles up, and a chute ships what was ordered', () => {
  const f = floor(seats.slice(0, 2), 1, 1, true);
  f.perks = ['feed:Saw', 'turbo:Saw', 'double', 'twin', 'chute', 'window'];
  arrive(f, 0);
  assert.equal(f.inputs.Saw, 'Timber');
  performLocal(f, 'a', manualChoices(f, 'a', 0).find((j) => j.op === 'run' && j.part === 'chassis')!, 0);
  assert.deepEqual(f.stock, ['chassis', 'chassis'], 'one job, two parts, straight away');
  assert.equal(f.inputs.Saw, undefined, 'and no room for more until one is taken');
  f.orders = [{ ticket: 9, product: 'sled', born: 0, due: 99 }];
  f.bays[0].loaded = ['chassis', 'skids'];
  performLocal(f, 'b', manualChoices(f, 'b', 0).find((j) => j.key.startsWith('build:0'))!, 0);
  assert.equal(f.shipped[0].by, 'b');
  assert.equal(f.bays[0].product, null);
  const before = f.score;
  f.held.a = 'rocket';
  performLocal(f, 'a', manualChoices(f, 'a', 0).find((j) => j.op === 'deliver')!, 0);
  assert.equal(f.score, before + 2, 'nobody ordered it, but it still sells');
});

test('a machine has two spots: load the next material while the first part is made, then it is full', () => {
  const f = floor(seats.slice(0, 2), 1, 0, true);
  const act = (id: string, op: string, slot = 0) => {
    const j = manualChoices(f, id, slot).find((j) => j.op === op && j.from === 'Saw');
    if (j) performLocal(f, id, j, slot);
    return Boolean(j);
  };
  const bring = () => (f.held.a = 'Timber');
  bring();
  assert(act('a', 'place'));
  assert(manualChoices(f, 'a', 0).every((j) => j.op !== 'run' || parts[j.part!].source === 'Timber'), 'only what timber can become');
  assert(act('a', 'run'));
  assert.equal(stationInfo(f, 'a', 'Saw', 0).making, f.running[0].part);
  bring();
  assert(act('a', 'place'), 'the second spot is open while the saw runs');
  assert(!act('a', 'run'), 'but only one part is cut at a time');
  arrive(f, 1);
  assert(act('a', 'run', 1), 'the second job can start with the first part still there');
  arrive(f, 2);
  assert.equal(f.stock.length, 2);
  bring();
  assert(!act('a', 'place', 2));
  const info = stationInfo(f, 'a', 'Saw', 2);
  assert(info.full && /full/.test(info.text));
});

test('an open tool belongs to whoever opened it, and bots leave a working person alone', () => {
  const f = floor(seats.slice(0, 2), 1, 0, true);
  f.orders = [{ ticket: 1, product: 'sled', born: 0, due: 99 }];
  f.inputs.Saw = 'Timber';
  const jobs = (id: string) => manualChoices(f, id, 0).filter((j) => j.from === 'Saw');
  assert(jobs('b').some((j) => j.op === 'run'));
  // Standing at the saw is enough to keep a bot off the job.
  assert.equal(manualBotChoice(f, 'b', 0)?.op, 'run');
  assert.notEqual(manualBotChoice(f, 'b', 0, [], ['Saw'])?.from, 'Saw');
  // With the tool open nobody else can finish it or take the material, person or bot.
  f.using.a = 'Saw';
  assert.deepEqual(jobs('b'), []);
  assert(jobs('a').some((j) => j.op === 'run'));
  assert.equal(stationInfo(f, 'b', 'Saw', 0).user, 'a');
  performLocal(f, 'a', jobs('a').find((j) => j.op === 'run')!, 0);
  assert.equal(f.using.a, undefined);
});

test('the shift report lists what sold and starts empty the next day', () => {
  const f = floor(seats.slice(0, 2), 1, 0, true);
  f.held.a = 'sled';
  performLocal(f, 'a', manualChoices(f, 'a', 0).find((j) => j.op === 'deliver')!, 0);
  assert.equal(f.shipped.length, 1);
  assert.equal(f.shipped[0].paid, f.score);
  assert.equal(f.shipped[0].by, 'a');
  nextDay(f, 40, 1);
  assert.deepEqual(f.shipped, []);
});

test('crews: every group from two to sixteen splits into equal crews of up to four, with at most one relief bot each', () => {
  for (let n = 2; n <= 16; n++)
    for (const want of ['auto', 2, 3, 4]) {
      const s = split(n, want);
      assert(s.crews >= 2 && s.crews <= 4 && s.size >= (n < 5 ? 1 : 2) && s.size <= 4 && s.bots >= 0 && s.bots <= s.crews && s.crews * s.size === n + s.bots, `${n} ${want}`);
    }
  assert.deepEqual([2, 3, 4, 5, 6, 8, 9, 12, 16].map((n) => split(n)).map((s) => s.crews + 'x' + s.size), ['2x1', '3x1', '2x2', '2x3', '2x3', '4x2', '3x3', '4x3', '4x4']);
  assert.equal(split(8, 2).size, 4, 'a host can ask for two big crews');
});
test('two or three people each run a workshop alone: what they make lands in their hands at once, and orders are easier going', () => {
  const solo = floor(['a'], 9, 0, true, 60), pair = floor(['a', 'b'], 9, 0, true, 60);
  assert.equal(solo.orders[0].product, pair.orders[0].product);
  assert.ok(solo.orders[0].due! > pair.orders[0].due!);
  assert.ok(solo.nextOrder > pair.nextOrder);
  assert.ok(!destinations(solo).some((d) => d.endsWith(' out')) && destinations(pair).some((d) => d.endsWith(' out')));
  const act = (key: string) => performLocal(solo, 'a', manualChoices(solo, 'a', 0).find((j) => j.key === key)!, 0);
  solo.inputs.Saw = 'Timber';
  act('run:Saw:skids');
  assert.equal(solo.held.a, 'skids');
  assert.ok(!manualChoices(solo, 'a', 0).some((j) => j.key.startsWith('place:Saw')), 'and the saw does not ask for it back');
  act('place:0:skids');
  solo.bays[0].loaded.push('chassis');
  act('build:0:0');
  assert.equal(solo.held.a, 'sled');
  assert.equal(solo.bays[0].product, null);
  act('deliver:Dock:sled');
  assert.equal(solo.shipped.length, 1);
  // Nothing on sale speeds up what is already instant, and the upgrades behind those are open from the first night.
  const cards = new Set(Array.from({ length: 60 }, (_, s) => perkOffers(solo, 1, s)).flat());
  assert.ok(!cards.has('twin') && ![...cards].some((k) => k.startsWith('turbo')));
  assert.ok(cards.has('double') && cards.has('chute'));
  solo.perks = ['double', 'chute'];
  solo.inputs.Saw = 'Timber';
  act('run:Saw:chassis');
  assert.deepEqual([solo.held.a, solo.stock], ['chassis', ['chassis']]);
});
test('two and three people play every mode through, tour included', async () => {
  for (const ids of [['a', 'b'], ['a', 'b', 'c']])
    for (const mode of ['fixed', 'rotate', 'days'])
      for (const difficulty of ['starter', 'expert']) {
        const w = clockwork(5, { mode, difficulty }, ids), g = w.game as any;
        await Promise.resolve();
        let toured = 0;
        w.run(() => (g.phase === 'intro' && (toured = g.floors.filter((f: any) => f.shipped.length).length), g.phase === 'break'));
        assert.equal(toured, ids.length, 'the tour sells a sled in every workshop');
        assert.deepEqual(g.floors.map((f: any) => f.ids.length), ids.map(() => 1));
        w.run(() => !!w.result);
        assert.ok(w.result, `${ids.length} ${mode}`);
      }
});
test('skip ahead closes the shift early, charges nobody, and the next one runs its full length', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: 10000 });
  const { room, view } = setup(4);
  t.mock.timers.tick(18000 + 20000);
  assert.equal(view().phase, 'shift');
  const full = view().limit, scores = view().floors.map((f) => f.score);
  room.host('advance', {});
  assert.equal(view().phase, 'break');
  assert.deepEqual(view().floors.map((f) => f.score), scores);
  for (let i = 0; i < 90 && view().phase !== 'shift'; i++) t.mock.timers.tick(1000);
  assert.equal(view().phase, 'shift');
  assert.equal(view().limit, full);
  assert.ok(view().remaining > (full - 3) * 6000);
  room.dispose();
});
test('next day: a crew that was behind on the last night and wins has burned the midnight oil', (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 10000 });
  const { room, players } = setup(4, 3, 2, 'days');
  const g = room.game as any, [a, b] = g.floors;
  a.score = 3;
  b.score = 9;
  g.openShops();
  a.perks = ['hopper', 'shoes', 'skates', 'cover', 'wrap'];
  for (const p of players) g.points[p.id] = a.ids.includes(p.id) ? 12 : 10;
  let got: any;
  g.ctx.finish = (x: any) => { got = x.achievements; };
  g.finish();
  assert.deepEqual(got[a.ids[0]].map((x: any) => x.id ?? x), ['fc_foreman', 'fc_shop', 'fc_comeback']);
  assert.deepEqual(got[b.ids[0]], []);
  room.dispose();
});
