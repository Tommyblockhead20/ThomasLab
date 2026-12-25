import assert from 'node:assert/strict';
import test from 'node:test';
import { energyOf, notesOf, pitch, THEMES, VOICES } from '../../game/src/music';
import { sayable } from '../../game/src/audio';
import { GAMES } from '../../game/shared/games';

test('music: every game has a theme whose bars add up', () => {
  assert.deepEqual(Object.keys(THEMES).filter((k) => k !== 'lobby').sort(), GAMES.map((g) => g.id).sort());
  const marks = (s: string) => s.trim().split(/\s+/);
  for (const [id, t] of Object.entries(THEMES)) {
    assert.equal(t.tune.length, 16, `${id}: sixteen bars`);
    assert.equal(t.chords.length, 16, `${id}: a chord a bar`);
    for (const bar of [...t.tune, ...t.walk, t.comp]) assert.equal(marks(bar).length, t.beats, `${id}: "${bar}"`);
    for (const row of Object.values(t.drums)) assert.equal(row!.length, t.beats * 2, `${id}: "${row}"`);
    for (const bar of t.tune) for (const [, step] of notesOf(bar)) { const m = pitch(t, step, t.lead.oct); assert.ok(m >= 52 && m <= 96, `${id}: ${m}`); }
    for (const v of [t.lead, t.chord, t.low]) assert.ok(VOICES[v.voice]);
  }
});

test('music: held notes sit well on their chords', () => {
  for (const [id, t] of Object.entries(THEMES)) {
    let strong = 0, fits = 0;
    const harsh: string[] = [];
    t.tune.forEach((bar, b) => {
      const chord = [0, 2, 4, ...(t.seventh ? [6] : [])].map((k) => (((pitch(t, t.chords[b] + k) % 12) + 12) % 12));
      for (const [at, step, n] of notesOf(bar)) {
        const pc = ((pitch(t, step) % 12) + 12) % 12, on = chord.includes(pc);
        if (at === 0 || at === t.beats / 2) { strong++; if (on) fits++; }
        // A long note a half step above a chord tone grates.
        if (n >= 2 && !on && chord.some((c) => (pc - c + 12) % 12 === 1)) harsh.push(`bar ${b + 1} step ${step}`);
      }
    });
    assert.ok(fits / strong >= 0.6, `${id}: only ${Math.round((100 * fits) / strong)}% of strong notes fit`);
    assert.deepEqual(harsh, [], id);
  }
});

test('music: it steps back while people talk and fills in for titles and scores', () => {
  assert.equal(energyOf('lobby', undefined), 'full');
  assert.equal(energyOf('results', undefined), 'full');
  assert.equal(energyOf('playing', 'scores'), 'full');
  assert.equal(energyOf('playing', 'defense'), 'hush');
  assert.equal(energyOf('playing', 'write'), 'low');
  assert.equal(energyOf('playing', 'run'), 'mid');
});

test('narrator: captions are tidied up for the voice', () => {
  assert.equal(sayable('Ana scored 7/10. +250!'), 'Ana scored 7. plus 250!');
  assert.equal(sayable('“Let’s go” … 3× points vs. the TRUE witness'), 'Let’s go, 3 times points versus the True witness');
  assert.equal(sayable('🎉 Rock & roll · #1'), 'Rock and roll, number 1');
  assert.equal(sayable('The TV is on.'), 'The TV is on.');
});
