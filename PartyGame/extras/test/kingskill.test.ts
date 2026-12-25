import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BANK, CATEGORIES, typedMatches } from '../../game/shared/kingskill-rules';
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

// ---------- timing: read lock (default) vs grace, and closest ties ----------
test('grace mode plays through with 5 players', () => {
  const res = runGame({ game: 'kingskill', players: 5, seed: 11, settings: { timing: 'grace', grace: 2 } });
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
  assert.equal(play(stubGame(), choiceQ, { k: { value: 1, ms: 4000 }, a: { value: 1, ms: 3000 } }), 'dethroned');
  assert.equal(play(stubGame(), choiceQ, { k: { value: 1, ms: 3000 }, a: { value: 1, ms: 3500 } }), 'survived');
});

test('grace mode: mob times get the grace added, shown as a penalty', () => {
  const g = stubGame({ timing: 'grace', grace: 3 });
  assert.equal(play(g, choiceQ, { k: { value: 1, ms: 4000 }, a: { value: 1, ms: 2000 } }), 'survived');
  assert.equal(g.results.find((r: any) => r.id === 'a').penaltyMs, 3000);
  assert.match(g.outcome.text, /\+3 s/);
  assert.equal(play(stubGame({ timing: 'grace', grace: 3 }), choiceQ, { k: { value: 1, ms: 6000 }, a: { value: 1, ms: 2000 } }), 'dethroned');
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
  g.qStart -= g.readMs + 1000;
  const wrong = g.q.type === 'choice' ? (g.q.answer + 1) % 4 : 'zzzzzz';
  for (const id of ['k', 'a']) g.action(id, 'answer', { seq: g.qSeq, ms: g.readMs + 900, value: wrong });
  assert.ok(timers.at(-1)!.ms < 1500, `${timers.at(-1)!.ms}`);
});

test('one right answer from the mob does not end the question for everyone else', () => {
  const { g } = askFor(['choice', 'typed']);
  const value = g.q.type === 'choice' ? g.q.answer : g.q.answers[0];
  g.qStart -= g.readMs + 500;
  g.action('a', 'answer', { seq: g.qSeq, ms: g.readMs + 500, value });
  assert.equal(g.phase, 'question');
  assert.ok(g.closeAt - Date.now() >= 1900, 'at least two more seconds');
  assert.ok(g.closeAt >= g.qStart + g.readMs + g.windowMs, 'and never less than the mob window');
  assert.equal(g.windowMs, g.q.type === 'choice' ? 3000 : 6000);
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
