import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BANK, CATEGORIES, typedMatches } from '../../game/shared/kingskill-rules';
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
