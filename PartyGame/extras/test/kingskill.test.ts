import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BANK, CATEGORIES, hiloTruth, normalize, typedMatches } from '../../game/shared/kingskill-rules';
import { STEPS, TOPICS, deal, fits, topicsFor, type Level } from '../../game/shared/king-of-the-skill/runs';
import { winners } from '../../game/server/framework/game';
import { KingSkill } from '../../game/server/games/kingskill';
import { Rng } from '../../game/shared/rng';
import { runGame } from './harness';

test('bank loads all 26 categories with every difficulty', () => {
  assert.equal(CATEGORIES.length, 26);
  for (const c of CATEGORIES) for (const d of ['easy', 'medium', 'hard']) assert.ok(BANK[c].filter((q) => q.difficulty === d).length >= 2, `${c} ${d}`);
});

test('typed answers: aliases, typos, exact spelling', () => {
  assert.ok(typedMatches({ answers: ['Clutch', 'The clutch'] }, 'the CLUTCH'));
  assert.ok(typedMatches({ answers: ['Mississippi'] }, 'Missisippi'));
  assert.ok(!typedMatches({ answers: ['Mississippi'], exact: true }, 'Missisippi'));
  assert.ok(!typedMatches({ answers: ['Cat'] }, 'Cot'));
  const cat = BANK.language.find((q) => q.id === 'language-066');
  assert.ok(cat?.type === 'typed');
  assert.ok(typedMatches(cat, 'ねこ'));
  assert.ok(typedMatches(cat, '猫'));
  assert.ok(!typedMatches(cat, '犬'));
});

test('typed answers: a wrong answer one letter from the right one is still wrong', () => {
  const at = (id: string) => Object.values(BANK).flat().find((q) => q.id === id) as any;
  for (const [id, wrong, right] of [['business-074', 'inflation', 'deflaton'], ['science-032', 'reflection', 'refracton'], ['science-013', 'photon', 'protn'], ['science-044', 'proton', 'photn'], ['sports-013', 'biathlon', 'triathalon']]) {
    assert.ok(!typedMatches(at(id), wrong), `${id} took ${wrong}`);
    assert.ok(typedMatches(at(id), right), `${id} refused ${right}`);
  }
});

test('typed answers: every one fits the box on the phone, and none is given away by its own question', () => {
  for (const q of Object.values(BANK).flat()) {
    if (q.type !== 'typed') continue;
    assert.ok(Math.min(...q.answers.map((a) => a.length)) <= 30, q.id);
    for (const a of q.answers) assert.ok(!` ${normalize(q.q)} `.includes(` ${normalize(a)} `), `${q.id}: “${a}” is in the question`);
  }
});

for (const n of [3, 6, 10]) {
  test(`plays through with ${n} players, auto turns each, no answer leaks`, () => {
    const solos: string[] = [];
    let last = '';
    const seen = new Set<string>();
    const res = runGame({
      game: 'kingskill',
      players: n,
      seed: n * 7,
      inspect: ({ room, phase, players, screen }) => {
        const g = room.game as any;
        seen.add(phase);
        if (phase === 'handoff' && g.phaseSeq + g.solo !== last) (last = g.phaseSeq + g.solo), solos.push(g.solo);
        if (phase === 'question') {
          const blob = JSON.stringify([...players.values()].map((s: any) => s.view).filter((v: any) => !v?.answered)) + JSON.stringify((screen as any).view);
          if (g.q.type === 'typed') assert.ok(!blob.toLowerCase().includes(JSON.stringify(g.q.answers[0].toLowerCase())), `answer leaked: ${g.q.answers[0]}`);
          assert.ok(!/"(answer|answers|answerPt)"/.test(blob), 'answer field leaked');
        }
      },
    });
    assert.deepEqual(res.errors, []);
    assert.ok(res.results);
    assert.equal(solos.length, n * (n <= 5 ? 3 : n <= 8 ? 2 : 1), 'auto turns each');
    for (const id of new Set(solos)) assert.equal(solos.filter((s) => s === id).length, n <= 5 ? 3 : n <= 8 ? 2 : 1);
    assert.ok(seen.has('reveal'));
  });
}

// ---------- timing: grace (default) vs read lock, and closest ties ----------
test('read mode still plays through with 5 players', () => {
  const res = runGame({ game: 'kingskill', players: 5, seed: 11, settings: { timing: 'read', grace: 2 } });
  assert.deepEqual(res.errors, []);
  assert.ok(res.results);
});

function stubGame(settings: Record<string, unknown> = {}) {
  const ids = ['k', 'a', 'b'];
  const scores = new Map(ids.map((id) => [id, 0]));
  const ctx: any = {
    rng: new Rng(1), settings, global: {}, ids: () => ids, activeIds: () => ids, name: (id: string) => id, isBot: () => false,
    scores, addScore: (id: string, p: number) => scores.set(id, (scores.get(id) ?? 0) + p),
    timer() {}, fixedTimer() {}, clearTimer() {}, retime() {}, after: () => () => {}, update() {}, narrate() {}, sfx() {}, finish() {}, used: () => new Set<string>(),
  };
  const g = new KingSkill(ctx) as any;
  g.solo = 'k';
  g.cat = CATEGORIES[0];
  return g;
}
test('map questions: pins land furthest first, nothing names the winner until they have, and a tied game shares the crown', () => {
  const g = stubGame(), at = (lat: number) => ({ value: { lat, lng: 0 }, ms: 1000 });
  g.q = { id: 't-map', type: 'closest', kind: 'location', difficulty: 'easy', q: 'Where?', answer: { lat: 0, lng: 0 } };
  for (const [id, a] of Object.entries({ a: at(20), k: at(2), b: at(50) })) g.answers.set(id, { ...a, at: Date.now() });
  g.phase = 'question';
  g.resolve();
  const v = g.screenView();
  assert.equal(v.phase, 'measure');
  assert.ok(!v.outcome);
  assert.deepEqual(v.pins.map((p: any) => p.id), ['b', 'a', 'k']);
  assert.deepEqual(v.results.map((r: any) => r.id), ['k', 'a', 'b']);
  assert.ok(v.drops[0] < v.drops[1] && v.drops[1] < v.drops[2]);
  g.resolve();
  const w = g.screenView();
  assert.equal(w.phase, 'reveal');
  assert.equal(w.outcome.kind, 'survived');
  assert.deepEqual([w.pins, w.drops, w.scene, w.results.map((r: any) => r.id)], [v.pins, v.drops, v.scene, v.results.map((r: any) => r.id)], 'the same map stays up');
  const ctx = (s: number[]) => ({ ids: () => s.map((_, i) => 'abcd'[i]), name: (id: string) => id.toUpperCase(), scores: new Map(s.map((n, i) => ['abcd'[i], n])) });
  assert.deepEqual([winners(ctx([5, 9, 9])), winners(ctx([5, 9])), winners(ctx([1, 1, 1, 1]))], [{ who: 'B and C', tied: true }, { who: 'B', tied: false }, { who: '4 people', tied: true }]);
});

const choiceQ = { id: 't-choice', type: 'choice', difficulty: 'easy', q: 'Pick B', options: ['A', 'B', 'C', 'D'], answer: 1 };
const numberQ = { id: 't-num', type: 'closest', kind: 'number', difficulty: 'easy', q: 'How many?', min: 0, max: 100, answer: 50, unit: '' };
function play(g: any, q: any, answers: Record<string, { value: any; ms: number }>) {
  g.q = q;
  g.qSeq++;
  g.answers.clear();
  g.results = [];
  g.phase = 'question';
  g.readMs = 0;
  g.openMs = 20000;
  for (const [id, a] of Object.entries(answers)) g.answers.set(id, { ...a, at: Date.now(), correct: q.type === 'choice' ? a.value === q.answer : undefined });
  g.resolve();
  return g.outcome.kind as string;
}

test('read mode: the mob must be strictly faster', () => {
  assert.equal(play(stubGame({ timing: 'read' }), choiceQ, { k: { value: 1, ms: 4000 }, a: { value: 1, ms: 3000 } }), 'dethroned');
  assert.equal(play(stubGame({ timing: 'read' }), choiceQ, { k: { value: 1, ms: 3000 }, a: { value: 1, ms: 3500 } }), 'survived');
});

test('grace mode: mob times get the grace added, shown as a penalty', () => {
  const g = stubGame({ timing: 'grace', grace: 3 });
  assert.equal(play(g, choiceQ, { k: { value: 1, ms: 4000 }, a: { value: 1, ms: 2000 } }), 'survived');
  assert.equal(g.results.find((r: any) => r.id === 'a').penaltyMs, 3000);
  assert.match(g.outcome.text, /3-second handicap/);
  assert.equal(play(stubGame({ timing: 'grace', grace: 3 }), choiceQ, { k: { value: 1, ms: 6000 }, a: { value: 1, ms: 2000 } }), 'dethroned');
});

test('by default nobody waits: the king gets a margin over the fastest of the mob, and the time to use it', () => {
  const { g } = askFor(['choice']);
  assert.equal(g.readMs, 0);
  assert.equal(g.playerView('a').question.graceMs, 4000);
  g.qStart -= 9000; // The mob gets it late: the question may not close before the king has had the margin.
  g.action('a', 'answer', { seq: g.qSeq, ms: 9000, value: g.q.answer });
  assert.ok(g.closeAt - g.qStart >= 13000, `${g.closeAt - g.qStart}`);
  g.action('k', 'answer', { seq: g.qSeq, ms: 12900, value: g.q.answer });
  g.resolve();
  assert.equal(g.outcome.kind, 'survived');
  // Bigger mobs, typing and longer runs each add to it.
  g.q = { ...choiceQ, type: 'typed', answers: ['x'] };
  assert.equal(g.graceMs, 5000);
  g.ctx.activeIds = () => Array.from({ length: 10 }, (_, i) => 'p' + i);
  assert.equal(g.graceMs, 7000);
});

test('a long typed answer keeps the question open longer, and leaves more time after somebody has it', () => {
  const time = (answer: string, timing: string) => {
    const g = stubGame({ timing });
    g.draw = () => ({ id: 't', type: 'typed', difficulty: 'easy', q: 'Who?', answers: [answer] });
    g.ask('easy');
    const all = g.readMs + g.openMs;
    g.qStart -= 14000;
    g.action('k', 'answer', { seq: g.qSeq, ms: 14000, value: answer });
    return { all, left: g.closeAt - g.qStart - 14000 };
  };
  for (const timing of ['grace', 'read']) {
    const short = time('Paris', timing), long = time('Octavia E. Butler', timing);
    assert.equal(long.all - short.all, 5000);
    assert.ok(Math.abs(long.left - short.left - 5000) < 50);
  }
});

test('closest: a tie is a race with the grace added to the mob (before: king always won)', () => {
  assert.equal(play(stubGame(), numberQ, { k: { value: 50, ms: 9000 }, a: { value: 50, ms: 7000 } }), 'survived');
  assert.equal(play(stubGame(), numberQ, { k: { value: 50, ms: 9000 }, a: { value: 50, ms: 4000 } }), 'dethroned');
  assert.equal(play(stubGame(), numberQ, { k: { value: 40, ms: 1000 }, a: { value: 50, ms: 9000 } }), 'dethroned');
  assert.equal(play(stubGame(), numberQ, { k: { value: 51, ms: 9000 }, a: { value: 40, ms: 1000 } }), 'survived');
});

test('a fall plays its own scene first, without the answer, then the results', () => {
  const g = stubGame();
  let timeUp = () => {};
  g.ctx.fixedTimer = (_s: number, next: () => void) => (timeUp = next);
  play(g, choiceQ, { k: { value: 0, ms: 4000 }, a: { value: 1, ms: 3000 } });
  assert.equal(g.phase, 'dethrone');
  const scene = g.screenView();
  assert.equal(scene.outcome.by, 'a');
  assert.ok(scene.outcome.anim);
  assert.ok(!('answer' in scene) && !('results' in scene));
  timeUp();
  assert.equal(g.phase, 'reveal');
  // Surviving goes straight to the results.
  const s = stubGame();
  play(s, choiceQ, { k: { value: 1, ms: 2000 }, a: { value: 1, ms: 3000 } });
  assert.equal(s.phase, 'reveal');
});

/** A game with one bot ('b') in the mob, whose timers are kept instead of run. */
function botGame() {
  const g = stubGame();
  const timers: { ms: number; fn: () => void }[] = [];
  g.ctx.isBot = (id: string) => id === 'b';
  g.ctx.after = (ms: number, fn: () => void) => {
    const t = { ms, fn };
    timers.push(t);
    return () => void timers.splice(timers.indexOf(t), 1);
  };
  g.ask('easy');
  return { g, timers };
}
/** Asks until the question is one of these types. */
function askFor(types: string[]) {
  for (let k = 0; k < 200; k++) {
    const x = botGame();
    for (let j = 0; j < 40; j++) {
      if (types.includes(x.g.q.type)) return x;
      x.g.cat = CATEGORIES[(k + j) % CATEGORIES.length];
      x.timers.length = 0;
      x.g.botTimers = [];
      x.g.ask('easy');
    }
  }
  throw new Error('no such question');
}

test('bots hold back until the last second on multiple choice and typed questions, or until every person is in', () => {
  const { g, timers } = askFor(['choice', 'typed']);
  const end = g.readMs + g.openMs;
  assert.equal(timers.length, 1);
  assert.ok(timers[0].ms > end - 1000 && timers[0].ms < end, `${timers[0].ms} of ${end}`);
  // Both people wrong: the bot goes shortly afterwards instead of stalling to the end.
  g.qStart -= g.readEst + 1000;
  const wrong = g.q.type === 'choice' ? (g.q.answer + 1) % 4 : 'zzzzzz';
  for (const id of ['k', 'a']) g.action(id, 'answer', { seq: g.qSeq, ms: g.readEst + 900, value: wrong });
  assert.ok(timers.at(-1)!.ms < 1500, `${timers.at(-1)!.ms}`);
});

test('a pause mid-question takes nothing off the mob: the question picks up where it stopped', () => {
  const { g } = askFor(['typed']);
  let now = 1000;
  g.ctx.now = () => now; // The room's clock, which stands still while paused.
  g.ask('easy');
  now += 2000;
  assert.equal(g.playerView('a').question.asked, 2000, 'a phone that reloads knows how far along it is');
  const real = Date.now;
  Date.now = () => real() + 60_000;
  try {
    g.closeBy(now + 5000);
    assert.equal(g.closeAt, now + 5000);
    assert.equal(g.playerView('a').question.asked, 2000);
  } finally { Date.now = real; }
});

test('one right answer from the mob does not end the question for everyone else', () => {
  const { g } = askFor(['choice', 'typed']);
  const value = g.q.type === 'choice' ? g.q.answer : g.q.answers[0];
  g.qStart -= g.readMs + 500;
  g.action('a', 'answer', { seq: g.qSeq, ms: g.readMs + 500, value });
  assert.equal(g.phase, 'question');
  assert.ok(g.closeAt - Date.now() >= 1900, 'at least two more seconds');
  assert.ok(g.closeAt >= g.qStart + g.readMs + g.windowMs, 'and never less than the mob window');
  assert.equal(g.windowMs, g.q.type === 'choice' ? 3000 : 7000);
});

test('bots never land a closest question exactly', () => {
  const g = stubGame();
  for (const [q, exact, moved] of [
    [numberQ, 50, (v: any) => v !== 50 && v >= 0 && v <= 100],
    [{ ...numberQ, answer: 100 }, 100, (v: any) => v === 99],
    [{ id: 'p', type: 'closest', kind: 'location', difficulty: 'easy', q: '', answer: { lat: 89.9, lng: 0 } }, { lat: 89.9, lng: 0 }, (v: any) => v.lat < 89],
  ] as [any, any, (v: any) => boolean][]) assert.ok(moved(g.nudge(q, exact)));
  g.qShuffle = [2, 0, 1];
  assert.notDeepEqual(g.nudge({ type: 'closest', kind: 'order', items: ['a', 'b', 'c'] }, [1, 2, 0]), [1, 2, 0]);
});

test('whoever takes the hill on the last turn of a round starts the next one', () => {
  const g = stubGame();
  g.rounds = 2;
  g.gone = new Set(['k', 'a', 'b']);
  g.nextSolo(['b', 'a']);
  assert.equal(g.round, 2);
  assert.equal(g.solo, 'b');
  assert.match(g.why, /Round 2: b got it first/);
});

test('more turns than categories: they come round again instead of running out', () => {
  const r = runGame({ game: 'kingskill', players: 10, seed: 24, settings: { rounds: 3 }, maxSteps: 9000 });
  assert.deepEqual(r.errors, []);
});

// ---------- higher or lower ----------
const LEVELS: Level[] = ['easy', 'medium', 'hard'];
test('higher or lower: every category has a topic on every level, and every chain dealt is a fair one', () => {
  for (const c of CATEGORIES) for (const l of LEVELS) assert.ok(topicsFor(c, l).length >= 2, `${c} ${l}`);
  assert.equal(new Set(TOPICS.map((t) => t.id)).size, TOPICS.length, 'topic ids');
  for (const t of TOPICS) {
    assert.equal(new Set(t.items.map((x) => x[0])).size, t.items.length, `${t.id}: listed twice`);
    for (const [name, v] of t.items) assert.ok(name && Number.isFinite(v) && !/NaN|undefined/.test(t.show(v)), `${t.id}: ${name}`);
    for (const l of LEVELS.filter((x) => t.gaps[x])) {
      const r = new Rng(7), seen = new Set<string>();
      let up = 0, n = 0;
      for (let i = 0; i < 70; i++) {
        const run = deal(t, l, r);
        assert.ok(run, `${t.id} ${l}: no chain`);
        assert.equal(run.items.length, STEPS[l] + 1);
        assert.equal(new Set(run.items).size, run.items.length);
        for (let k = 1; k < run.items.length; k++) {
          const [a, b] = [run.items[k - 1][1], run.items[k][1]];
          assert.ok(fits(t, l, a, b), `${t.id} ${l}: ${run.items[k - 1][0]} next to ${run.items[k][0]}`);
          assert.notEqual(t.show(a), t.show(b));
          n++;
          if (b > a) up++;
        }
        seen.add(run.items.map((x) => x[0]).join());
      }
      assert.ok(seen.size > 30, `${t.id} ${l}: only ${seen.size} different chains`);
      assert.ok(up / n > 0.25 && up / n < 0.75, `${t.id} ${l}: always the same button (${up}/${n})`);
    }
  }
});

const runQ = { id: 'run-t', type: 'closest', kind: 'hilo', difficulty: 'medium', q: 'More?', up: 'More', down: 'Fewer', items: [10, 20, 5, 40].map((value, k) => ({ name: `N${k}`, value, text: `T${value}` })) };
function askRun(g: any) {
  g.draw = () => runQ;
  g.ask('medium');
}
const step = (g: any, id: string, k: number, up: boolean, ms: number) => g.action(id, 'step', { seq: g.qSeq, k, up, ms });
const guess = (g: any, id: string, ups: boolean[], ms: number) => ups.forEach((up, k) => step(g, id, k, up, ms - (ups.length - 1 - k) * 1000));

test('higher or lower: each number shows only on the phone that guessed at it', () => {
  const g = stubGame();
  askRun(g);
  assert.deepEqual(hiloTruth(runQ as any), [true, false, true]);
  assert.ok(!/T20|T5|T40/.test(JSON.stringify([g.screenView(), ...['k', 'a', 'b'].map((id) => g.playerView(id))])));
  step(g, 'a', 0, true, 2000);
  assert.match(JSON.stringify(g.playerView('a')), /T20/);
  assert.deepEqual(g.playerView('a').question.marks, [true]);
  assert.ok(!/T5|T40/.test(JSON.stringify(g.playerView('a'))));
  assert.ok(!/T20/.test(JSON.stringify([g.screenView(), g.playerView('k'), g.playerView('b')])));
  assert.throws(() => step(g, 'a', 0, false, 2500), /already/);
  assert.throws(() => g.action('a', 'answer', { seq: g.qSeq, ms: 3000, value: [true, true, true] }), /answered/);
  assert.equal(g.answers.size, 0);
});

test('higher or lower: the longest right run wins, speed breaks a tie, and an unfinished run keeps what it got', () => {
  const play = (runs: Record<string, [boolean[], number]>) => {
    const g = stubGame();
    askRun(g);
    for (const [id, [ups, ms]] of Object.entries(runs)) guess(g, id, ups, ms);
    if (g.phase === 'question') g.advance();
    return g;
  };
  const all = [true, false, true], two = [true, false, false];
  assert.equal(play({ k: [all, 9000], a: [two, 5000], b: [two, 5000] }).outcome.kind, 'survived');
  assert.equal(play({ k: [two, 5000], a: [all, 15000], b: [two, 5000] }).outcome.by, 'a');
  assert.equal(play({ k: [all, 9000], a: [all, 7000], b: [two, 5000] }).outcome.kind, 'survived', 'the mob needs to be 5 s faster on a run of three');
  assert.equal(play({ k: [all, 9000], a: [all, 3500], b: [two, 5000] }).outcome.by, 'a');
  const g = play({ k: [two, 9000], a: [[true, false], 4000] });
  assert.equal(g.outcome.kind, 'survived', 'an unfinished run loses the tie on time');
  assert.equal(play({ k: [two, 9000], a: [two, 3500], b: [[true], 1000] }).outcome.by, 'a', 'the same score is a race, perfect or not');
  assert.deepEqual(g.results.find((r: any) => r.id === 'a').miss, '2 of 3');
  assert.match(JSON.stringify(g.screenView().question.run), /T40/);
});

// ---------- wrong guesses from the mob ----------
/** One multiple-choice question, answered in the order given: [who, option, when it goes off, when it was tapped]. */
function mobPlay(...answers: [string, number, number, number?][]) {
  const g = stubGame({ timing: 'read' });
  g.ctx.activeIds = g.ctx.ids = () => ['k', 'a', 'b', 'c', 'd'];
  for (const id of ['c', 'd']) g.stats.set(id, { best: 0, dethrones: 0, donWins: 0 });
  g.draw = () => choiceQ;
  g.ask('easy');
  const read = g.readMs;
  for (const [id, value, ms, tap] of answers) g.action(id, 'answer', { seq: g.qSeq, ms: read + ms, tap: tap === undefined ? undefined : read + tap, value });
  if (g.phase === 'question') g.advance();
  return { g, read, of: (id: string) => g.results.find((r: any) => r.id === id) };
}
test('a wrong guess costs a little, even when nobody gets it; the king and closest questions cost nothing', () => {
  const { g, of } = mobPlay(['k', 1, 500], ['a', 0, 900], ['b', 1, 3000]);
  assert.equal(of('a').points, -50);
  assert.equal(g.ctx.scores.get('a'), -50);
  const none = mobPlay(['k', 0, 500], ['a', 0, 900]);
  assert.equal(none.g.outcome.kind, 'redraw');
  assert.deepEqual([none.g.ctx.scores.get('a'), none.g.ctx.scores.get('k')], [-50, 0]);
});
test('answers locked in under the ice go off at the thaw in the order they were tapped, and can still take the crown', () => {
  // a freezes everyone at 1000; c taps before b, though b's answer arrives first.
  const { g, read, of } = mobPlay(['a', 0, 1000], ['b', 1, 2650, 1800], ['c', 1, 2620, 1300]);
  assert.equal(g.outcome.by, 'c');
  assert.ok(of('c').ms < of('b').ms && of('c').ms >= read + 2600);
  // Tapped before the phone had heard about the ice: held back just the same.
  assert.equal(mobPlay(['a', 0, 1000], ['b', 1, 1200], ['k', 1, 2000]).g.outcome.kind, 'survived');
  assert.match(mobPlay(['a', 0, 1000], ['b', 1, 1200], ['k', 1, 2000]).g.outcome.note, /b was about to take the crown, but a’s wrong guess/);
  assert.equal(mobPlay(['a', 0, 1000], ['b', 1, 1200], ['k', 1, 3500]).g.outcome.by, 'b');
});
test('ice only catches people who had not locked in yet', () => {
  // c and b both locked in under a's ice. c was first but wrong, which freezes d, not b.
  const { read, of, g } = mobPlay(['a', 0, 1000], ['c', 2, 2620, 1300], ['b', 1, 2650, 1800], ['d', 1, 2700]);
  assert.equal(g.outcome.by, 'b');
  assert.ok(of('b').ms < read + 2700 && of('d').ms > read + 4000);
});
test('an answer can arrive a moment after the clock ran out', () => {
  const g = stubGame(), waits: number[] = [];
  g.ctx.after = (ms: number) => (waits.push(ms), () => {});
  g.draw = () => choiceQ;
  g.ask('easy');
  g.qStart -= g.readMs + 10000;
  g.action('a', 'answer', { seq: g.qSeq, ms: g.readMs + 10000, value: 1 });
  assert.ok(waits.at(-1)! >= 2900, 'two seconds of last call and one of grace');
  g.action('b', 'answer', { seq: g.qSeq, ms: g.readMs + g.openMs + 1900, value: 1 });
});

test('closest: the closest wins, however close, and every tie is a race', () => {
  assert.equal(play(stubGame(), numberQ, { k: { value: 40, ms: 5000 }, a: { value: 41, ms: 5000 } }), 'dethroned');
  assert.equal(play(stubGame(), numberQ, { k: { value: 40, ms: 9000 }, a: { value: 60, ms: 7000 } }), 'survived');
  assert.equal(play(stubGame(), numberQ, { k: { value: 40, ms: 9000 }, a: { value: 60, ms: 4000 } }), 'dethroned');
});

test('closest: with the edge turned on, the result says when it kept the king on', () => {
  const near = stubGame({ edge: true });
  assert.equal(play(near, numberQ, { k: { value: 40, ms: 5000 }, a: { value: 41, ms: 5000 } }), 'survived');
  assert.match(near.outcome.text, /Close calls go to the king/);
  const clear = stubGame({ edge: true });
  assert.equal(play(clear, numberQ, { k: { value: 49, ms: 5000 }, a: { value: 41, ms: 5000 } }), 'survived');
  assert.doesNotMatch(clear.outcome.text, /Close calls/);
});
