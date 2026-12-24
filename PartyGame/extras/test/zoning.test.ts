import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DECK, GOAL_BY_ID, SPECIALS, canPlace, income, incomeByOwner, makeBoard, neighbors, place, placeable, plotPrice, preview, type Board, type Cell } from '../../game/shared/zoning-rules';
import { runGame } from './harness';

function board(rows: string[], lot: Cell['lot'] = 'roadside'): Board {
  const b = (card: string, owner: string): Cell => ({ kind: 'building', lot, card, owner, built: 1 });
  const key: Record<string, Cell> = {
    '.': { kind: 'plot', lot },
    H: b('house', 'a'),
    P: b('pigfarm', 'b'),
    D: b('diner', 'c'),
    K: b('park', 'a'),
    S: b('school', 'c'),
    B: b('butcher', 'a'),
    A: b('apartments', 'a'),
    C: b('cabin', 'a'),
    O: b('orchard', 'a'),
    M: b('mansion', 'a'),
    Y: b('community', 'c'),
  };
  return { w: rows[0].length, h: rows.length, round: 1, cells: rows.join('').split('').map((ch) => ({ ...key[ch] })) };
}

test('income: base, neighbor effects and per-neighbor bonus', () => {
  const b = board(['HP.', 'D..', 'K..']);
  assert.equal(income(b, 0), 4 - 1, 'house next to pig farm');
  assert.equal(income(b, 1), 8, 'pig farm unaffected by a house');
  assert.equal(income(b, 3), 2 + 2 * 2 + 2, 'diner: base 2, two neighbors ×2, park +2');
  const pv = preview(b, 4, 'factory', 'z');
  assert.ok(pv.changes.some((c) => c.cell === 1 && c.delta === -2), 'factory preview hurts the pig farm');
});

test('income: combos, plot-based pay, growth, crowd penalty', () => {
  assert.equal(income(board(['HS']), 0), 4 + 2 + 1, 'house likes a school (+2) and the school helps neighbors (+1)');
  assert.equal(income(board(['BP']), 0), 3 + 5 - 1, 'butcher loves a pig farm, still smells it');
  assert.equal(income(board(['C'], 'corner'), 0), 2);
  assert.equal(income(board(['C'], 'back'), 0), 7);
  const o = board(['O']);
  assert.equal(income(o, 0), 1, 'orchard the round it is built');
  o.round = 4;
  assert.equal(income(o, 0), 1 + 2 * 3, 'orchard after 3 more rounds');
  assert.equal(income(board(['HMH']), 1), 10 - 6, 'mansion hates neighbors');
});

test('board: roads, every plot within two of a road, 8 corners, every building has a plot', () => {
  for (const n of [3, 6, 12]) {
    const b = makeBoard(n);
    assert.equal(b.cells.filter((c) => c.lot === 'corner').length, 8, `${n} players: corners`);
    b.cells.forEach((c, i) => {
      if (c.kind !== 'plot') return;
      const nearRoad = neighbors(b, i).some((j) => b.cells[j].kind === 'road' || neighbors(b, j).some((k) => b.cells[k].kind === 'road'));
      assert.ok(nearRoad, `plot ${i} is within two of a road`);
    });
    for (const d of DECK) assert.ok(b.cells.filter((_, i) => canPlace(b, i, d.id)).length >= Math.min(n, 6), `${d.id} fits on a fresh board`);
  }
});

for (const n of [3, 6, 10]) {
  test(`plays through with ${n} players, every dealt card placeable`, () => {
    let builds = 0,
      paydays = 0,
      onces = 0,
      seen = -1;
    const perRound = new Map<number, number>();
    const res = runGame({
      game: 'zoning',
      players: n,
      seed: n * 7,
      inspect: ({ room, phase }) => {
        const g = room.game as any;
        if (phase === 'payday') paydays = g.round;
        if (phase === 'build') onces = Math.max(onces, g.built.filter((b: any) => b.once).length);
        if (phase === 'build') perRound.set(g.round, g.built.length);
        // At the start of each round's calls, every card in every hand has a legal open plot.
        if (phase === 'call' && g.round !== seen && g.plans.size === 0) {
          seen = g.round;
          for (const [id, hand] of g.hands) for (const card of hand) assert.ok(g.board.cells.some((_: any, i: number) => placeable(g.board, i, card, id)), `${id} got unplaceable ${card}`);
        }
      },
    });
    assert.deepEqual(res.errors, []);
    assert.ok(res.results);
    const rounds = n <= 4 ? 6 : n <= 8 ? 5 : 4;
    assert.equal(paydays, rounds, 'every round paid out');
    builds = [...perRound.values()].reduce((a, x) => a + x, 0);
    assert.equal(builds, n * rounds, `one building per player per round (${builds})`);
  });
}

test('no player is ever stuck with no placeable card (many seeds, 12 players)', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const res = runGame({
      game: 'zoning',
      players: 12,
      seed,
      inspect: ({ room, phase }) => {
        const g = room.game as any;
        if (phase !== 'call') return;
        for (const id of g.ctx.activeIds()) {
          if (g.plans.has(id) || g.caller !== id) continue;
          const ok = (g.hands.get(id) ?? []).some((card: string) => g.options(id, card).length > 0);
          assert.ok(ok, `seed ${seed}: ${id} has no placeable card`);
        }
      },
    });
    assert.deepEqual(res.errors, []);
  }
});


test('plot prices: corner 3, road 2, back 1; laws change them; upgrades are free', () => {
  const b = board(['..'], 'corner');
  assert.equal(plotPrice(b, 0, 'house', 'a'), 3);
  b.cells[1].lot = 'back';
  assert.equal(plotPrice(b, 1, 'house', 'a'), 1);
  b.mods = ['landrush'];
  assert.equal(plotPrice(b, 0, 'house', 'a'), 6);
  b.mods = ['firesale'];
  assert.equal(plotPrice(b, 0, 'house', 'a'), 0);
  const u = board(['H.']);
  assert.equal(plotPrice(u, 0, 'house', 'a'), 0, 'upgrade');
  assert.equal(plotPrice(u, 1, 'house', 'a'), 2, 'roadside');
});

test('upgrades: only your own matching building, combos still count', () => {
  const b = board(['HS']);
  assert.ok(placeable(b, 0, 'house', 'a'), 'own house');
  assert.ok(!placeable(b, 0, 'house', 'c'), "someone else's house");
  assert.ok(!placeable(b, 0, 'park', 'a'), 'different card');
  const pv = preview(b, 0, 'house', 'a');
  assert.equal(pv.was, 4 + 2 + 1);
  assert.equal(pv.income, 8 + 2 + 1, 'townhouses still like the school');
  assert.equal(place(b, 1, 'school', 'c'), 'upgrade');
  assert.equal(b.cells[1].card, 'college');
  assert.equal(income(b, 0), 4 + 2 + 2, 'house likes a college as a school, college aura +2');
});

test('sabotage: shutdown preview, raccoon aura', () => {
  const b = board(['H.P']);
  const pv = preview(b, 1, 'demolition', 'z');
  assert.ok(pv.changes.some((c) => c.cell === 0 && c.delta === -4), 'house shut down');
  assert.ok(pv.changes.some((c) => c.cell === 2 && c.delta === -8), 'pig farm shut down');
  b.cells[0].off = 1;
  assert.equal(income(b, 0), 0);
  b.round = 2;
  assert.equal(income(b, 0), 4, 'only for that round');
  assert.equal(preview(board(['H.']), 1, 'raccoon', 'z').changes[0].delta, -2);
});

test('laws and headlines change income for the round', () => {
  const b = board(['HP']);
  b.mods = ['festival'];
  assert.equal(income(b, 0), 4 - 1 + 1);
  b.mods = ['crash'];
  assert.equal(income(b, 0), 4 - 2);
  b.mods = ['smellban'];
  assert.equal(income(b, 1), 0, 'pig farm hurts neighbors');
  b.mods = ['roadwork'];
  assert.equal(income(b, 0), 4 - 1 - 1);
});

test('specials get built and their rounds happen (vote, headline) across seeds', () => {
  const phases = new Set<string>();
  const built = new Set<string>();
  for (let seed = 1; seed <= 12; seed++) {
    const res = runGame({
      game: 'zoning',
      players: 4 + (seed % 5),
      seed,
      inspect: ({ room, phase }) => {
        const g = room.game as any;
        phases.add(phase);
        for (const k of g.specials.keys()) built.add(k);
        if (g.vote) assert.equal(g.vote.options.length, 2);
        if (phase === 'call') for (const [id, hand] of g.hands) assert.ok(hand.filter((c: string) => SPECIALS.some((s) => s.id === c)).length <= 1, id);
      },
    });
    assert.deepEqual(res.errors, [], 'seed ' + seed);
    for (const p of res.phases) phases.add(p);
  }
  assert.ok(built.size >= 5, 'most specials show up: ' + [...built].join(','));
  for (const p of ['goal', 'vote', 'news', 'call', 'auction', 'reveal']) assert.ok(phases.has(p), p + ' missing: ' + [...phases].join(','));
});

test('live auctions: challenger must outbid, ties go to the defender, plot locks, loser re-picks', () => {
  let fights = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const res = runGame({
      game: 'zoning',
      players: 6,
      seed,
      inspect: ({ room, phase }) => {
        const g = room.game as any;
        const a = g.auction;
        if (phase !== 'auction' || !a?.winner || a._seen) return;
        a._seen = true;
        fights++;
        assert.ok(g.locked.has(a.plot));
        const p = g.plans.get(a.winner);
        assert.equal(p.plot, a.plot);
        assert.equal(p.price, a.bid);
        const loser = a.winner === a.defender ? a.challenger : a.defender;
        assert.ok(!g.plans.get(loser) || g.plans.get(loser).plot !== a.plot);
        if (a.winner === a.challenger) assert.equal(g.queue[0], a.defender, 'defender picks again next');
      },
    });
    assert.deepEqual(res.errors, [], 'seed ' + seed);
  }
  assert.ok(fights > 0, 'bots start some fights');
});

test('blind bids and secret goals', () => {
  let blind = 0;
  const res = runGame({
    game: 'zoning',
    players: 6,
    seed: 3,
    settings: { bidStyle: 'blind' },
    inspect: ({ room, phase }) => {
      const g = room.game as any;
      if (phase === 'auction' && g.auction?.blind && g.auction.winner && !g.auction._seen) {
        g.auction._seen = true;
        blind++;
      }
      // Goals stay private: other players' views never contain them.
      if (phase === 'call') for (const id of g.ctx.ids()) assert.equal(JSON.stringify(g.playerView(id)).includes('goalChoices'), false);
    },
  });
  assert.deepEqual(res.errors, []);
  assert.ok(blind > 0);
});

test('community center: +$2 per different rival next door; goals', () => {
  const b = board(['HYK']);
  const one = income(b, 1);
  b.cells[2].owner = 'b';
  assert.equal(income(b, 1), one + 2, 'second different rival');
  assert.equal(GOAL_BY_ID.social.check(b, 'c', ['a', 'b', 'c']), true, 'next to 2 rivals with 3 players');
  assert.equal(GOAL_BY_ID.road.check(b, 'c', ['a', 'b', 'c']), false);
});
test('final standings preserve the ordering of negative cash balances', () => {
  const run = runGame({ game: 'zoning', players: 2, seed: 14, inspect: ({ room, phase }) => {
    if (phase !== 'reveal') return;
    const game = room.game as import('../../game/server/games/zoning').Zoning;
    const [first, second] = room.snapshot(null).players;
    game.cash.set(first.id, -2);
    game.cash.set(second.id, -7);
  } });
  assert.deepEqual(run.errors, []);
  assert.deepEqual(run.results.standings.map(entry => ({ score: entry.score, rank: entry.rank })), [{ score: -200, rank: 1 }, { score: -700, rank: 2 }]);
});
