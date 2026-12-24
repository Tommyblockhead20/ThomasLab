import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SECRETS, TEMPLATES, slotsOf } from '../../game/server/games/sayless-content';
import { runGame } from './harness';

test('content: every secret has hints, templates use known slots', () => {
  const keys = new Set<string>();
  for (const s of SECRETS) {
    assert.ok(!keys.has(s.name.toLowerCase()), `duplicate ${s.name}`);
    keys.add(s.name.toLowerCase());
    assert.ok(Object.keys(s.hints).length >= 3, `${s.name} needs more hints`);
  }
  for (const t of TEMPLATES) for (const s of slotsOf(t.text)) assert.ok('anpvfwtrgsklc'.includes(s), `${t.id} ${s}`);
  assert.ok(SECRETS.filter((s) => s.cat === 'afterdark').length >= 150);
});

for (const [n, rating] of [[3, 'family'], [6, 'mature'], [10, 'mature']] as const) {
  test(`plays through with ${n} players (${rating}), no secret leaks to guessers or the TV`, () => {
    const turns: string[][] = [];
    let seq = -1;
    let spicy = false;
    let refs = false;
    const res = runGame({
      game: 'sayless',
      players: n,
      seed: n * 11,
      rating,
      inspect: ({ room, phase, players, screen }) => {
        const g = room.game as any;
        if (phase === 'talk' && g.phaseSeq !== seq) (seq = g.phaseSeq), turns.push(g.t.talkers);
        if (g.t?.offered?.some((x: any) => x.cat === 'afterdark')) spicy = true;
        if (phase === 'talk') {
          if (g.t.sentences.some((s: any) => s.text.includes('“'))) refs = true;
          const name = JSON.stringify(g.t.secret.name.toLowerCase());
          const blob = JSON.stringify([...players.entries()].filter(([id]) => !g.t.talkers.includes(id)).map(([, s]: any) => s.view)) + JSON.stringify((screen as any).view);
          assert.ok(!blob.toLowerCase().includes(name), `secret leaked: ${name}`);
          for (const id of g.t.talkers) {
            const tv = (players.get(id) as any).view;
            assert.equal(tv.mySecret, g.t.secret.name);
            assert.ok(!(tv.options?.s ?? []).some((x: string) => x.toLowerCase() === g.t.secret.name.toLowerCase()), 'secret offered as its own comparison');
          }
        }
      },
    });
    assert.deepEqual(res.errors, []);
    assert.ok(res.results);
    assert.equal(spicy, rating === 'mature', 'After Dark only in mature rooms');
    if (n >= 6) assert.ok(refs, 'talkers can point at a guess');
    if (n >= 7) {
      assert.ok(turns.every((t) => t.length >= 2), 'tag teams at 7+');
      assert.equal(turns.length, Math.floor(n / 2));
    } else assert.equal(turns.length, n * (n <= 4 ? 2 : 1));
  });
}
