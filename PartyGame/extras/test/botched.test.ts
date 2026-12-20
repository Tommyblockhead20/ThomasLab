import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng } from '../../game/shared/rng';
import { EVENTS, HAND, PART_BY_ID, TINKER_HANDS, applyTinker, bars, cannotAdd, dealHand, simulate, stats, type Robot } from '../../game/shared/botched-rules';
import { runGame } from './harness';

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
  assert.deepEqual([both.boost, both.boostSlot, both.boostDrain], [140, 'rear', 18]);
  const booster = stats({ under: 'booster', lv: { under: 2 } });
  assert.deepEqual([booster.boost, booster.boostSlot, booster.boostDrain], [82.5, 'under', 14]);
});

test('new parts follow hand rarity, slot rules and their advertised stats', () => {
  const opening = new Set(Array.from({ length: 40 }, (_, seed) => dealHand(new Rng(seed), HAND)).flat());
  assert.ok(opening.has('riserBlocks') && opening.has('waterJet'));
  assert.ok(!opening.has('flywheel'));
  const third = new Set(Array.from({ length: 40 }, (_, seed) => dealHand(new Rng(seed), TINKER_HANDS(3))).flat());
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
  assert.ok(Math.abs(stock.stability - risers.stability - 0.15) < 1e-9);
  const jet = stats({ rear: 'waterJet' });
  assert.deepEqual([jet.drain, jet.waterJetDrain, jet.waterJetThrust], [stock.drain, 2, 20]);
  assert.equal(jet.buoy - stock.buoy, 5);
  assert.ok(jet.waterJetThrust < stats({ rear: 'booster' }).boost);
  const flywheel = stats({ under: 'flywheel' });
  assert.deepEqual([stock.depletedDrive, flywheel.depletedDrive, flywheel.mass - stock.mass], [0.25, 0.4, 3]);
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
  assert.equal(stock.flotation, 0);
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

test('heats off: 12 robots all race at once, five events', () => {
  const events = new Set<string>();
  const res = runGame({ game: 'botched', players: 12, seed: 3, settings: { heats: 'off' }, inspect: ({ room, phase }) => {
    const g = room.game as any;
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
