import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../game/shared/rng';
import { BLOCK_KEYS, DECOY, EVENTS, PARTS, PART_BY_ID, SINK_DEPTH, blocks, lowDrag, ringAt, rumbleWidth, sinkRate, TINKER_HANDS, applyTinker, bars, rebase, BASE_IDS, BASE_SLOTS, partsOf, cannotAdd, closeBox, dealStartingHand, dealTinkerHand, openBox, pickEventCandidates, potatoFuse, simulate, stats, liveRun, liveTime, HOT_KINDS, surfaceTrial, stickToArena, POTATO, type HotRun, type Robot } from '../../game/shared/botched-rules';
import { makeRoom, runGame } from './harness';
import type { Botched } from '../../game/server/games/botched';

test('part rules: slots, duplicates, wheel upgrades, part limit', () => {
  assert.equal(cannotAdd({}, 'booster', 'rear'), null);
  assert.ok(cannotAdd({}, 'booster', 'front'), 'boosters cannot face forward');
  assert.ok(cannotAdd({ rear: 'booster' }, 'booster', 'under'), 'one of each part');
  assert.ok(cannotAdd({ wheels: 'grippy' }, 'bigWheels', 'wheels'));
  assert.ok(cannotAdd({ front: 'armor', rear: 'wedge', under: 'battery' }, 'motor', 'topFront', 3));
});

test('simulations are deterministic and every event ranks robots', () => {
  const rs: Robot[] = [{}, { rear: 'booster', wheels: 'grippy' }, { under: 'floats' }, { topFront: 'hammer', front: 'wedge' }];
  for (const e of EVENTS) {
    const a = simulate(e.id, rs, 99, 1),
      b = simulate(e.id, rs, 99, 1);
    assert.deepEqual(a.value, b.value, `${e.id} deterministic`);
    assert.equal(a.value.length, 4);
    assert.ok(a.frames.length > 3, `${e.id} has frames`);
    assert.ok(a.value.every(Number.isFinite), `${e.id} finite values`);
  }
});

test('combined boosters use the winning part’s thrust, placement and drain', () => {
  const both = stats({ under: 'booster', rear: 'nitro', lv: { under: 2 } });
  assert.deepEqual([both.boost, both.boostSlot, both.boostDrain], [120, 'rear', 16]);
  const booster = stats({ under: 'booster', lv: { under: 2 } });
  assert.deepEqual([booster.boost, booster.boostSlot, booster.boostDrain], [90, 'under', 16]);
});

test('new parts follow hand rarity, slot rules and their advertised stats', () => {
  const opening = new Set(Array.from({ length: 40 }, (_, seed) => dealStartingHand(new Rng(seed))).flat());
  assert.ok(opening.has('riserBlocks') && opening.has('waterJet'));
  assert.ok(!opening.has('flywheel'));
  const third = new Set(Array.from({ length: 40 }, (_, seed) => dealTinkerHand(new Rng(seed), TINKER_HANDS(3), {}, [])).flat());
  assert.ok(third.has('flywheel'));

  const expected = [
    ['riserBlocks', 'common', 'under', 'rear'],
    ['waterJet', 'uncommon', 'rear', 'under'],
    ['flywheel', 'rare', 'under', 'rear'],
  ] as const;
  for (const [part, rarity, slot, wrongSlot] of expected) {
    assert.equal(PART_BY_ID[part].rarity, rarity);
    assert.ok(cannotAdd({}, part, wrongSlot));
    assert.deepEqual(applyTinker({}, { removes: [], add: { part, slot } }, [part]), {
      robot: { [slot]: part },
      label: `added ${PART_BY_ID[part].name}`,
    });
  }

  const stock = stats({});
  const risers = stats({ under: 'riserBlocks' });
  assert.ok(Math.abs(risers.clearance - stock.clearance - 0.2) < 1e-9);
  assert.ok(Math.abs(stock.stability - risers.stability - 0.1) < 1e-9);
  const jet = stats({ rear: 'waterJet' });
  assert.deepEqual([jet.drain, jet.waterJetDrain, jet.paddle - stock.paddle], [stock.drain, 2, 20]);
  assert.equal(jet.buoy - stock.buoy, 5);
  const flywheel = stats({ under: 'flywheel' });
  assert.deepEqual([stock.depletedDrive, flywheel.depletedDrive, flywheel.mass - stock.mass], [0.25, 0.5, 3]);
});

test('a Water jet can float on its own and Booster plus Flotation is faster', () => {
  const float: Robot = { under: 'floats' };
  const swim = simulate('water', [{ rear: 'booster' }, { rear: 'waterJet' }, { ...float, rear: 'booster' }], 1, 0);
  assert.ok(swim.value[0] < 900 && swim.value[1] > 900);
  assert.ok(swim.value[1] > swim.value[0]);
  assert.ok(swim.value[2] > swim.value[1]);
});

test('flywheels help when the battery runs out', () => {
  const powerHungry: Robot = { front: 'motor', rear: 'booster' };
  const tug = simulate('tug', [{ ...powerHungry, under: 'suspension' }, { ...powerHungry, under: 'flywheel' }], 1, 0);
  assert.ok(tug.value[1] > tug.value[0]);
});

test('water bars distinguish staying afloat from moving faster', () => {
  const measure = (r: Robot) => Object.fromEntries(bars(r).map(({ key, value }) => [key, value]));
  const stock = measure({});
  const floats = measure({ under: 'floats' });
  const jet = measure({ rear: 'waterJet' });
  assert.equal(stock.flotation, 1, 'nearly floats');
  assert.equal(measure({ rear: 'armor', front: 'battery' }).flotation, 0);
  assert.ok(floats.flotation > stock.flotation);
  assert.ok(jet.flotation > stock.flotation && jet.flotation < floats.flotation);
  assert.equal(floats.waterSpeed, stock.waterSpeed);
  assert.ok(jet.waterSpeed > floats.waterSpeed);
});

test('engineering matters: floats win the water, a booster wins the drag race', () => {
  const water = simulate('water', [{}, { under: 'floats' }], 1, 0);
  assert.ok(water.value[1] > water.value[0]);
  const drag = simulate('drag', [{}, { rear: 'booster' }], 1, 0);
  assert.ok(drag.value[1] > drag.value[0]);
});

for (const n of [3, 7, 12]) {
  test(`plays through with ${n} players`, () => {
    const events = new Set<string>();
    const stages: string[] = [];
    let finalSize = 0;
    const res = runGame({
      game: 'botched',
      players: n,
      seed: n * 13,
      inspect: ({ room, phase }) => {
        const g = room.game as any;
        // Manual Mode is played live, in a phase of its own.
        if (phase === 'live') events.add('manual');
        if (phase === 'run') {
          events.add(g.sim.event);
          if (g.sim.stage && stages.at(-1) !== `${g.sim.event}:${g.sim.stage}`) stages.push(`${g.sim.event}:${g.sim.stage}`);
          if (g.sim.stage === 'final') finalSize = g.sim.ids.length;
        }
        assert.equal(g.robots.size, n, 'one robot each by default');
      },
    });
    assert.deepEqual(res.errors, []);
    assert.ok(res.results);
    if (n >= 9) {
      // Two heats + a final per event, and two fewer events to pay for it.
      assert.equal(events.size, 3, `three events with heats (${[...events]})`);
      assert.deepEqual(stages.map((s) => s.split(':')[1]), ['heat1', 'heat2', 'final', 'heat1', 'heat2', 'final', 'heat1', 'heat2', 'final']);
      assert.equal(finalSize, 6, 'top 3 from each heat');
    } else {
      assert.equal(events.size, 5, `five different events (${[...events]})`);
      assert.deepEqual(stages, []);
    }
  });
}

test('tied winners get equal points and both receive a win', () => {
  let leaders: string[] = [];
  let checked = false;
  const run = runGame({ game: 'botched', players: 3, seed: 16, inspect: ({ room, phase }) => {
    const game = room.game as Botched;
    if (phase === 'run' && leaders.length === 0) {
      leaders = game.sim!.ids.slice(0, 2);
      game.sim!.value = [10, 10, 5];
    } else if (phase === 'results' && !checked) {
      const first = game.results.filter(result => result.place === 1);
      assert.deepEqual(first.map(result => result.id), leaders);
      // A sponsor pays its own robot on top.
      assert.equal(first[0].points - (first[0].sponsor ?? 0), first[1].points - (first[1].sponsor ?? 0));
      assert.deepEqual(leaders.map(id => game.stats.get(id)?.wins), [1, 1]);
      checked = true;
    }
  } });
  assert.deepEqual(run.errors, []);
  assert.ok(checked);
});

test('heats off: 12 robots all race at once, five events', () => {
  const events = new Set<string>();
  const res = runGame({ game: 'botched', players: 12, seed: 3, settings: { heats: 'off' }, inspect: ({ room, phase }) => {
    const g = room.game as any;
    if (phase === 'live') events.add('manual'); // played live, in a phase of its own
    if (phase === 'run') { events.add(g.sim.event); assert.equal(g.sim.ids.length, 12); }
  } });
  assert.deepEqual(res.errors, []);
  assert.equal(events.size, 5);
});

test('pairs setting: 11 players build 5 robots', () => {
  let robots = 0;
  const res = runGame({ game: 'botched', players: 11, seed: 5, settings: { teamBuild: 'pairs' }, inspect: ({ room }) => void (robots = (room.game as any).robots.size) });
  assert.deepEqual(res.errors, []);
  assert.ok(res.results);
  assert.equal(robots, 5);
});

test('Hot Potato: one blast per robot bar the winner, always on whoever is last, inside 45 seconds', () => {
  const kits: Robot[] = [{}, { rear: 'booster', wheels: 'grippy' }, { under: 'battery' }, { wheels: 'treads' }, { front: 'magnet' }, { under: 'suspension', wheels: 'bigWheels' }];
  assert.deepEqual([2, 3, 5, 12, 40].map((n) => +potatoFuse(n).toFixed(2)), [20, 20, 10.5, 3.82, 3]);
  for (const n of [2, 3, 6, 12]) for (let seed = 0; seed < 25; seed++) {
    const rs = Array.from({ length: n }, (_, i) => kits[i % kits.length]);
    const r = simulate('potato', rs, seed, 1);
    const hot: HotRun = r.extra.hot;
    assert.ok(r.frames.length * r.dt <= 45, 'the whole race fits in 45 s');
    assert.equal(hot.blasts.length, n - 1);
    assert.equal(new Set(hot.blasts.map((b) => b.i)).size, n - 1, 'nobody blows up twice');
    assert.equal(new Set(r.value).size, n, 'survival order leaves no ties');
    assert.equal(r.value.filter((v) => v === 1000).length, 1);
    hot.blasts.forEach((b, k) => assert.ok(Math.abs(b.t - hot.fuse * (k + 1)) < 0.11, 'on the fuse'));
    // Whoever goes up was last. Frames are 0.2 s apart, and a side belt can throw a robot back 3 m in between.
    for (const b of hot.blasts) {
      const f = r.frames[Math.floor(b.t / r.dt)];
      const still = f.map((_, i) => i).filter((i) => !hot.blasts.some((o) => o.t < b.t && o.i === i));
      assert.ok(f[b.i][0] <= Math.min(...still.map((i) => f[i][0])) + 3.6, 'last place');
    }
    // After each gate the pack is close together again, in the same order as before.
    for (const g of hot.gates) {
      const before = r.frames[Math.floor(g.t / r.dt)], after = r.frames[Math.min(r.frames.length - 1, Math.floor((g.t + POTATO.gate) / r.dt))];
      const alive = before.map((_, i) => i).filter((i) => !hot.blasts.some((b) => b.t <= g.t + POTATO.gate + r.dt && b.i === i));
      const line = alive.slice().sort((a, b) => before[b][0] - before[a][0]);
      line.slice(1).forEach((i, k) => {
        // Frames are 0.2 s apart and a side belt can throw a robot back 3 m, so close pairs may swap just before the gate.
        if (before[line[k]][0] - before[i][0] < 4) return;
        assert.ok(after[i][0] <= after[line[k]][0] + 0.02, 'the gate never changes places');
      });
      if (alive.length === n) assert.ok(after[line[0]][0] - after[line.at(-1)!][0] <= POTATO.gateGap * (n - 1) + 1.5, 'gaps close up');
    }
    hot.surfaces.slice(1).forEach((g, k) => {
      const gap = g.at - hot.surfaces[k].at;
      assert.ok(gap >= 6.98 && gap <= 11.02, `surface lasts 7 to 11 s (${gap})`);
      assert.notEqual(g.kind, hot.surfaces[k].kind);
    });
  }
});

test('remote control: the stick steers in screen directions, and hands-off fights match the autopilot', () => {
  const up = stickToArena(0, 1);
  assert.ok(Math.abs(up.x + up.y * 0.42) < 1e-9 && up.y > 0, 'straight up on the TV');
  assert.ok(Math.hypot(up.x, up.y) <= 1 + 1e-9);
  assert.deepEqual(stickToArena(1, 0), { x: 1, y: 0 });
  const rs: Robot[] = [{ topFront: 'remote', rear: 'booster' }, { front: 'wedge' }, { topFront: 'hammer' }, {}];
  const auto = liveRun('battle', rs, 5, 1);
  auto.step(120);
  assert.deepEqual(auto.done()!.value, simulate('battle', rs, 5, 1).value);
  const driven = liveRun('moat', rs, 5, 1);
  const from = driven.frame()[0];
  driven.steer[0] = { x: 1, y: 0, boost: true };
  driven.step(1.5);
  assert.ok(driven.frame()[0][0] !== from[0] && Math.cos(driven.frame()[0][2]) > 0.95, 'turns to face where the stick points');
  driven.step(6);
  assert.ok([3, 7].includes(driven.frame()[0][3]), 'and will happily drive into the moat');
});

test('remote control: a fight with a human driver is played live and still scores everyone', () => {
  const { room, players } = makeRoom(4, 3, 'botched');
  players[0].bot = false;
  room.start();
  const g = room.game as any;
  for (const p of players) g.robots.set(p.id, p === players[0] ? { base: 'box', topFront: 'remote', rear: 'booster' } : { base: 'box' });
  g.round = 1;
  g.candidates = [EVENTS.find((e) => e.id === 'sumo')];
  g.phase = 'vote';
  g.advance();
  assert.equal(g.phase, 'fight');
  assert.equal(room.snapshot(players[0]).view.driving, true);
  assert.equal(room.snapshot(players[1]).view.driving, false);
  room.action(players[0], 'steer', { x: 1, y: 0, boost: false });
  assert.throws(() => room.action(players[1], 'steer', { x: 1, y: 0 }), /no remote/);
  assert.throws(() => room.action(players[0], 'steer', { x: 'left', y: 0 }), /stick/);
  const view = room.snapshot(null).view;
  assert.equal(view.sim.live, true);
  assert.ok(view.sim.frames.length >= 1);
  room.host('advance', {});
  assert.equal(g.phase, 'results');
  assert.equal(g.results.length, 4);
  room.dispose();
});

test('bots only vote for events a person has voted for, and follow a change of heart', () => {
  const { room, players } = makeRoom(4, 9, 'botched');
  room.start();
  const g = room.game as any;
  for (const p of players) p.bot = p !== players[0];
  players[0].connected = true;
  players[0].inGame = true;
  for (let i = 0; i < 20 && g.phase !== 'vote'; i++) g.advance();
  assert.equal(g.phase, 'vote');
  const [one, two] = g.candidates.map((c: any) => c.id);
  const bots = () => { for (const p of players.slice(1)) g.botAct(p.id); };
  bots();
  assert.equal(g.votes.size, 0, 'they wait for a person');
  g.action(players[0].id, 'vote', { event: one });
  bots();
  assert.deepEqual([...g.votes.values()], [one, one, one, one]);
  g.action(players[0].id, 'vote', { event: two });
  assert.equal(g.votes.size, 1);
  bots();
  assert.ok([...g.votes.values()].every((e) => e === two));
  room.dispose();
});

test('a plow makes a stock robot much faster through mud', () => {
  const at = (r: Robot) => parseFloat(simulate('mud', [r], 3, 0).label[0]);
  assert.ok(at({ base: 'box', front: 'plow' }) < at({ base: 'box' }) * 0.8);
});

test('remote control in races: hold to go, boost by hand, and every event still finishes', () => {
  const far = (go: boolean, boost: boolean, secs = 5) => {
    const A = liveRun('drag', [{ rear: 'booster', topFront: 'remote' }, {}], 5, 0);
    A.hands[0] = { go, boost };
    A.step(secs);
    return { x: A.frame()[0][0], charge: A.charge(0) };
  };
  assert.equal(far(false, false).x, 0, 'nobody on the pedal: it sits on the line');
  assert.ok(far(true, true, 3).x > far(true, false, 3).x + 3, 'the booster is worth using');
  assert.ok(far(true, true).charge < far(true, false).charge, 'and costs battery');
  const rs: Robot[] = [{ topFront: 'remote', rear: 'booster' }, { wheels: 'bigWheels' }, { under: 'floats' }, { front: 'plow' }];
  for (const e of EVENTS) {
    if (e.id === 'manual') continue;
    const opts = e.id === 'relay' ? { teams: [[0, 1], [2, 3]] } : {};
    const auto = liveRun(e.id, rs, 9, 1, opts);
    auto.step(liveTime(e.id) + 1);
    assert.deepEqual(auto.done()!.value, simulate(e.id, rs, 9, 1, opts).value, `${e.id}: hands off matches the autopilot`);
    if (['sumo', 'battle', 'icesumo', 'moat', 'mudbrawl'].includes(e.id)) continue;
    const lazy = liveRun(e.id, rs, 9, 1, opts);
    lazy.hands[0] = { go: false, boost: false };
    lazy.step(liveTime(e.id) + 1);
    assert.ok(lazy.done(), `${e.id} ends even if nobody drives`);
    assert.ok(lazy.done()!.value[0] <= auto.done()!.value[0], `${e.id}: standing still never pays`);
  }
});

test('remote control in races: driven live from the phone, and the autopilot takes over an abandoned one', () => {
  let ms = 0;
  const { room, players } = makeRoom(4, 3, 'botched');
  players[0].bot = false;
  room.start();
  const g = room.game as any;
  g.clock = () => ms;
  for (const p of players) g.robots.set(p.id, p === players[0] ? { base: 'box', topFront: 'remote', rear: 'booster' } : { base: 'box' });
  g.round = 1;
  g.candidates = [EVENTS.find((e) => e.id === 'marathon')];
  g.phase = 'vote';
  g.advance();
  assert.equal(g.phase, 'fight');
  const view = room.snapshot(players[0]).view;
  assert.equal(view.driving && view.pedals, true);
  const run = (secs: number) => { for (let i = 0; i < secs * 10; i++) { ms += 100; g.tickFight(g.phaseSeq); } };
  players[0].connected = true;
  players[0].inGame = true;
  g.fight.started = true;
  run(3);
  const x = () => g.fight.A.frame()[0][0];
  assert.equal(x(), 0);
  room.action(players[0], 'steer', { x: 1, y: 0, boost: false });
  run(3);
  const at = x();
  assert.ok(at > 5);
  room.action(players[0], 'steer', { x: 0, y: 0, boost: false });
  run(9);
  const stopped = x();
  run(1);
  assert.ok(x() - stopped < 0.5, 'rolled to a stop');
  run(4);
  assert.ok(x() > stopped + 5, 'left alone: the autopilot drives on');
  room.dispose();
});

test('a solar panel is a big help in the Endurance Run, but a flat battery is still not full power', () => {
  const A = liveRun('marathon', [{ base: 'box', topFront: 'solar' }, { base: 'box' }], 3, 0);
  const speed = () => { const x = A.frame()[0][0]; A.step(1); return A.frame()[0][0] - x; };
  A.step(5);
  const fresh = speed();
  A.step(12);
  assert.ok(A.charge(0) < 0.01, 'the battery is flat');
  assert.ok(speed() < fresh * 0.8, 'so it slows down');
  A.step(10);
  assert.ok(A.frame()[0][0] > A.frame()[1][0] + 20, 'but it leaves a robot without a panel behind');
});

test('Hot Potato surfaces suit different robots', () => {
  const v = (kind: string, r: Robot) => { const g = HOT_KINDS.find((k) => k.kind === kind)!; return [1, 2, 3].reduce((a, s) => a + surfaceTrial(g, { base: 'box', ...r }, 9, s) / 27, 0); };
  const beats = (kind: string, good: Robot, bad: Robot) => assert.ok(v(kind, good) > v(kind, bad) * 1.1, `${kind}: ${JSON.stringify(good)} ${v(kind, good).toFixed(1)} beats ${JSON.stringify(bad)} ${v(kind, bad).toFixed(1)}`);
  const quick: Robot = { under: 'motor' };
  beats('flat', quick, { wheels: 'treads' });
  beats('belt', { wheels: 'treads' }, quick);
  beats('lava', { wheels: 'treads' }, { wheels: 'grippy' });
  beats('magnet', {}, quick);
  beats('ramp', { rear: 'armor', front: 'battery', under: 'motor' }, { rear: 'armor', front: 'battery' });
  beats('water', { under: 'floats' }, quick);
  beats('log', { under: 'springLegs' }, quick);
  beats('mud', { front: 'plow' }, quick);
  beats('sidebelt', { under: 'counterweight', rear: 'armor' }, {});
  beats('kicker', { under: 'springLegs' }, { under: 'counterweight' });
});

test('every part and body is whole blocks, and the simulation gets the same numbers', () => {
  for (const base of BASE_IDS) for (const p of PARTS) for (const slot of p.slots) for (const lv of [undefined, { [slot]: 2 as const }]) {
    const r: Robot = { base, [slot]: p.id, lv };
    const b = blocks(r);
    for (const k of BLOCK_KEYS) assert.ok(Number.isInteger(b[k]), `${base} ${p.id} ${k}: ${b[k]}`);
    assert.equal(stats(r).mass, b.weight);
  }
  assert.ok(bars({ rear: 'nitro', wheels: 'bigWheels' }).every((x) => Number.isInteger(x.value)));
});

test('floating is gradual: nearly buoyant robots sink slowly, barely buoyant ones ride low and slow', () => {
  assert.ok(SINK_DEPTH / sinkRate(0.95) > 6 && SINK_DEPTH / sinkRate(0.5) < 1.1);
  assert.equal(lowDrag(1.25), 1);
  assert.ok(lowDrag(1) > lowDrag(1.1) && lowDrag(1.1) > 1);
  const sinksAt = (r: Robot) => simulate('water', [r], 1, 0).value[0];
  assert.ok(sinksAt({ base: 'box' }) > sinksAt({ base: 'box', rear: 'armor' }) + 5, 'nearly floating gets further');
  // One part heavier than its float: a rocket carries it over a short pond that sinks it without.
  const river = (r: Robot) => simulate('river', [r], 1, 0).value[0];
  assert.ok(river({ rear: 'booster' }) > river({ rear: 'battery' }));
});

test('Sumo rings close in, and no seat is picked on', () => {
  assert.equal(ringAt('sumo', 10, 8), 10);
  assert.ok(Math.abs(ringAt('sumo', 10, 30) - 4) < 1e-9);
  assert.equal(ringAt('battle', 10, 40), 10);
  const wins = [0, 0, 0, 0, 0, 0];
  let left = 0;
  for (let seed = 0; seed < 600; seed++) {
    const v = simulate('sumo', Array.from({ length: 6 }, () => ({ base: 'box' as const })), seed, 1).value;
    wins[v.indexOf(Math.max(...v))]++;
    left += v.filter((x) => x >= 1000).length;
  }
  assert.ok(Math.min(...wins) > 50 && Math.max(...wins) < 160, wins.join(' '));
  assert.ok(left / 600 < 3.5, `most are pushed out (${left / 600} left)`);
});

test('Rumble Run lines everyone up side by side and stays inside the lane', () => {
  const wins = [0, 0, 0, 0, 0, 0];
  for (let seed = 0; seed < 600; seed++) {
    const s = simulate('rumble', Array.from({ length: 6 }, () => ({ base: 'box' as const })), seed, 1);
    wins[s.value.indexOf(Math.max(...s.value))]++;
    if (seed > 40) continue;
    assert.ok(new Set(s.frames[0].map((f) => Math.round(f[0]))).size === 1, 'nobody starts ahead');
    for (const fr of s.frames) for (const f of fr) assert.ok(Math.abs(f[5]) <= rumbleWidth(f[0], 6) + 0.12, 'in the lane');
  }
  assert.ok(Math.min(...wins) > 50 && Math.max(...wins) < 160, wins.join(' '));
});

test('riser blocks roll over every log', () => {
  const logs = (r: Robot) => simulate('obstacle', [r], 1, 0).frames.filter((f) => f[0][3] === 7).length;
  assert.equal(logs({ base: 'lowrider', under: 'riserBlocks' }), 0);
  assert.ok(logs({ base: 'lowrider' }) > 0);
});

test('upgrades add effect but no weight', () => {
  const plain = stats({ under: 'motor' }), up = stats({ under: 'motor', lv: { under: 2 } });
  assert.equal(up.mass, plain.mass);
  assert.ok(up.drive > plain.drive);
});

test('battery life counts drain and sunshine, not just size', () => {
  const life = (r: Robot) => bars(r).find((b) => b.key === 'battery')!.value;
  assert.ok(life({ under: 'motor' }) < life({}));
  assert.ok(life({ under: 'battery' }) > life({}));
  assert.equal(life({ topRear: 'solar' }), 10);
  const left = (r: Robot) => { const A = liveRun('hill', [r], 1, 0); A.step(12); return A.charge(0); };
  assert.ok(left({ topRear: 'solar' }) > left({}) + 0.3);
});

test('a decoy moves between its robot and trouble, breaks when its health runs out, and helps', () => {
  let wins = 0, plain = 0, moved = 0, broke = 0;
  for (let seed = 0; seed < 300; seed++) {
    const field = (r: Robot): Robot[] => [r, { topFront: 'hammer' }, { front: 'spikes' }, { front: 'wedge' }];
    const s = simulate('battle', field({ rear: 'decoy' }), seed, 1);
    const left = s.frames.map((f) => f[0][7]);
    assert.ok(left.every((v, i) => v >= 0 && v <= DECOY.hp && (!i || v <= left[i - 1])));
    if (left.at(-1) === 0) broke++;
    if (Math.hypot(s.frames.at(-1)![0][5] - s.frames[0][0][5], s.frames.at(-1)![0][6] - s.frames[0][0][6]) > 1) moved++;
    assert.equal(s.frames[0][1].length, 5, 'robots without one send nothing extra');
    wins += +(s.value[0] === Math.max(...s.value));
    const p = simulate('battle', field({}), seed, 1);
    plain += +(p.value[0] === Math.max(...p.value));
  }
  assert.ok(moved > 250 && broke > 60, `${moved} moved, ${broke} broke`);
  assert.ok(wins > plain, `${wins} wins against ${plain}`);
});

test('a grappler hooks the fastest robot just ahead and keeps up with it', () => {
  const rs: Robot[] = [{ front: 'grappler' }, { rear: 'booster', under: 'motor' }];
  const gap = (r: Robot[]) => { const f = simulate('drag', r, 2, 0).frames[15]; return f[1][0] - f[0][0]; };
  assert.ok(gap(rs) < gap([{ front: 'plow' }, rs[1]]) - 1);
  assert.ok(simulate('drag', rs, 2, 0).notes.some(([i, t]) => i === 0 && t.includes('grappled')));
});

test('gadgets reach other robots: oil spins the next one through, spikes puncture tires but not treads, and pop balloons', () => {
  const log = (rs: Robot[], e: 'drag' | 'marathon' = 'marathon') => { const s = simulate(e, rs, 4, 0); return { s, g: s.extra.gadgets }; };
  const oily = log([{ rear: 'oil', under: 'motor' }, {}]);
  assert.ok(oily.g.slicks.some((q: any) => q.on?.[0] === 1 && q.on[1] > q.t), 'the robot behind finds it');
  assert.ok(oily.g.slicks.every((q: any) => q.on?.[0] !== 0), 'never its own');
  assert.ok(oily.s.frames.some((f) => f[1][3] === 8), 'and spins');
  const last = (r: Robot, rival: Robot) => { const f = simulate('marathon', [r, rival], 4, 0).frames; return f[Math.min(40, f.length - 1)][1][0]; };
  assert.ok(last({ front: 'spikeGun' }, { under: 'motor' }) < last({ front: 'plow' }, { under: 'motor' }));
  assert.equal(last({ front: 'spikeGun' }, { under: 'motor', wheels: 'treads' }), last({ front: 'plow' }, { under: 'motor', wheels: 'treads' }));
  const pop = log([{ front: 'spikeGun' }, { topRear: 'balloon', under: 'motor' }]);
  assert.deepEqual(pop.g.pops.map((q: any) => q[1]), [1], 'pops once');
  assert.equal(stats({ topRear: 'balloon' }).mass, stats({}).mass - 3);
});

test('a slipstream sail only pushes a robot with rivals just ahead', () => {
  const at = (rs: Robot[]) => { const f = simulate('drag', rs, 2, 0).frames; return f[Math.min(35, f.length - 1)][0][0]; };
  const fast: Robot = { rear: 'booster', under: 'motor' };
  assert.ok(at([{ topRear: 'sail' }, fast, fast]) > at([{ topRear: 'solar' }, fast, fast]) + 1);
  assert.ok(Math.abs(at([{ topRear: 'sail' }]) - at([{ topRear: 'solar' }])) < 0.01, 'nobody to follow');
});

test('auto repair rights a wobbly robot, and spikes hurt whoever rams them', () => {
  let saved = 0, hurt = 0, plain = 0;
  for (let seed = 0; seed < 150; seed++) {
    const wobbly: Robot = { base: 'tower', topFront: 'hammer' };
    const f = (r: Robot) => simulate('battle', [r, { front: 'wedge' }, { front: 'wedge' }], seed, 1);
    saved += +(f({ ...wobbly, rear: 'repair' }).value[0] > f(wobbly).value[0]);
    const left = (r: Robot) => f(r).value.slice(1).filter((v) => v < 1000).length;
    hurt += left({ rear: 'spikes' });
    plain += left({ rear: 'bumper' });
  }
  assert.ok(saved > 60, `${saved}`);
  assert.ok(hurt > plain, `${hurt} against ${plain}`);
});

test('mystery boxes open into a legal uncommon or rare, and close again', () => {
  const r: Robot = { base: 'box', rear: 'mystery', topRear: 'wings' };
  const got = new Set<string>();
  for (let seed = 0; seed < 200; seed++) {
    const o = openBox(r, new Rng(seed));
    assert.equal(o.box, 'rear');
    const p = PART_BY_ID[o.rear!];
    assert.ok(p.rarity !== 'common' && p.slots.includes('rear') && !['mystery', 'overclock', 'remote', 'wings'].includes(p.id));
    got.add(p.id);
    assert.deepEqual(closeBox(o), r);
  }
  assert.ok(got.size >= 6);
});

test('in a game: the box opens before the vote and rerolls, and sponsors pay the top half', () => {
  const { room, players } = makeRoom(6, 3, 'botched');
  room.start();
  const g = room.game as any;
  g.advance();
  for (const p of players) g.robots.set(p.id, { base: 'box', rear: 'mystery', front: 'sponsor' });
  g.advance();
  assert.equal(g.phase, 'lobby');
  const boxed = [...g.robots.values()];
  assert.ok(boxed.every((r: any) => r.box === 'rear' && r.rear !== 'mystery'));
  assert.match(room.snapshot(null).view.changed[players[0].id], /mystery box/);
  for (let i = 0; i < 9 && g.phase !== 'results'; i++) g.advance();
  assert.equal(g.phase, 'results');
  for (const x of g.results) {
    assert.equal(x.sponsor, x.place === 1 ? 150 : x.place <= 3 ? 75 : undefined);
    assert.equal(room.snapshot(null).players.find((p: any) => p.id === x.id)!.score, x.points);
  }
  g.advance();
  assert.equal(g.phase, 'modify');
  assert.ok([...g.robots.values()].every((r: any) => r.rear === 'mystery' && !r.box));
  room.dispose();
});

test('gadgets work on Hill Climb: oil sends a robot sliding back down', () => {
  const s = simulate('hill', [{ rear: 'oil', wheels: 'grippy' }, { wheels: 'grippy', rear: 'armor' }], 3, 0);
  const x = s.frames.map((f) => f[1]);
  assert.ok(s.extra.gadgets.slicks.some((q: any) => q.on?.[0] === 1));
  assert.ok(x.some((f, i) => i > 0 && f[3] === 8 && f[0] < x[i - 1][0]), 'slides while spinning');
});

test('Manual Mode is never offered; driving belongs to the Remote control part', () => {
  const seen = new Set<string>();
  for (let seed = 0; seed < 300; seed++)
    for (const e of pickEventCandidates(new Rng(seed), { round: 1, totalRounds: 5, history: [], rejectedCount: new Map(), lastRejectedRound: new Map(), players: 6 })) seen.add(e.id);
  assert.ok(!seen.has('manual'));
  assert.equal(seen.size, EVENTS.length - 1, 'everything else still comes up');
});

test('a TV that stalls while loading a race gets that time back, 40 seconds at most', () => {
  const { room } = makeRoom(4, 5, 'botched');
  room.start();
  for (let i = 0; i < 20 && (room.game as any).phase !== 'run'; i++) room.host('advance', {});
  assert.equal((room.game as any).phase, 'run');
  const left = () => room.scheduler.phaseView()!.endsAt - Date.now(), before = left();
  room.screenLate(5);
  room.screenLate(5);
  assert.ok(Math.abs(left() - before - 5000) < 200);
  room.screenLate(500);
  assert.ok(Math.abs(left() - before - 40000) < 200);
  room.toLobby();
});

test('each body has its own spots: no underside on the Lowrider, a mast on the Tower, a chin on the Dome, a keel on the Skiff, four on the Hauler', () => {
  for (const b of BASE_IDS) assert.equal(BASE_SLOTS[b].length, b === 'hauler' ? 4 : 6, b);
  assert.ok(cannotAdd({ base: 'tower' }, 'wings', 'topRear'));
  assert.ok(cannotAdd({ base: 'dome' }, 'wings', 'topRear'));
  assert.ok(cannotAdd({ base: 'skiff' }, 'wings', 'topFront'));
  assert.ok(cannotAdd({ base: 'lowrider' }, 'suspension', 'under'));
  assert.ok(!cannotAdd({ base: 'lowrider' }, 'wings', 'roofMid'));
  assert.ok(!cannotAdd({ base: 'tower' }, 'balloon', 'mast'));
  assert.ok(cannotAdd({ base: 'box' }, 'balloon', 'mast'));
  assert.ok(!cannotAdd({ base: 'dome' }, 'plow', 'chin'));
  assert.ok(!cannotAdd({ base: 'skiff', under: 'magnet' }, 'floats', 'keel'));
  // Up high tips you more; floats on the keel count as underneath.
  assert.ok(blocks({ base: 'tower', mast: 'battery' }).stability < blocks({ base: 'tower', topFront: 'battery' }).stability);
  assert.ok(stats({ base: 'skiff', keel: 'floats', topRear: 'floats' }).waterTip < stats({ base: 'skiff', topRear: 'floats' }).waterTip);
  // The Hauler starts stronger and holds less.
  const bare = blocks({ base: 'hauler' }), box = blocks({});
  assert.ok(bare.drive > box.drive && bare.tough > box.tough && bare.stability > box.stability);
  const six: Robot = { front: 'armor', topFront: 'hammer', topRear: 'wings', rear: 'booster', under: 'suspension', wheels: 'treads' };
  const hauled = rebase(six, 'hauler');
  assert.equal(partsOf(hauled).length, 4);
  assert.ok(cannotAdd({ base: 'hauler' }, 'suspension', 'under'));
  // Switching bodies moves parts to a spot that fits, or takes them off.
  const moved = rebase({ base: 'skiff', under: 'magnet', keel: 'floats' }, 'lowrider');
  assert.equal(moved.under, undefined);
  assert.ok(Object.values(moved).includes('floats') && !Object.values(moved).includes('magnet'));
});
