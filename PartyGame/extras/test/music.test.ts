import assert from 'node:assert/strict';
import test from 'node:test';
import { energyOf, notesOf, pitch, THEMES, VOICES } from '../../game/src/music';
import { sayable } from '../../game/src/audio';
import { readFileSync } from 'node:fs';
import { GAMES } from '../../game/shared/games';
import type { GameId, NarrationCue } from '../../game/shared/types';
import { GAME_HOST, NARRATORS, NARRATOR_IDS } from '../../game/src/narrators';
import { AFTER_DARK, BOLD, NOT_FAMILY, rated } from '../../game/src/narrators-rated';
import { STORIES } from '../../game/src/narrator-stories';
import { StoryStore } from '../../game/server/stories';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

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
  assert.equal(sayable('You have 10s. Saved by 1 s!'), 'You have 10 seconds. Saved by 1 second!');
  assert.equal(sayable('200 m at 70°F, 2.5 km/h, 12 lb'), '200 meters at 70 degrees, 2.5 kilometers an hour, 12 pounds');
  assert.equal(sayable('The 90s, the 60s and 1980s songs, 4 in a row'), 'The 90s, the 60s and 1980s songs, 4 in a roe');
});

test('hosts: every game that asks for a word gets one from its own host', () => {
  const files: Partial<Record<GameId, string>> = { whoknew: 'whoknew', kingskill: 'kingskill', chain: 'chain', sketchyalibi: 'sketchyalibi', silentwitness: 'silentwitness', barelydrawn: 'barelydrawn', sayless: 'sayless', plothand: 'plothand', seektopia: 'seektopia', factory: 'factory', botched: 'botched', mordred: 'mordred' };
  const cues = ['start', 'build', 'search', 'talk', 'vote', 'tie', 'last', 'good', 'nobody', 'win', 'lose', 'caught', 'escaped', 'usurped', 'fall', 'greed'];
  for (const [game, file] of Object.entries(files)) {
    const code = readFileSync(new URL(`../../game/server/games/${file}.ts`, import.meta.url), 'utf8'), host = NARRATORS[GAME_HOST[game as GameId]!];
    const used = new Set(code.split(/(?=ctx\.narrate(?:\?\.)?\(|this\.say\()/).slice(1).flatMap((c) => [...c.split(/\);/)[0].matchAll(/(?<!== )'([a-z]+)'/g)].map((m) => m[1]).filter((w) => cues.includes(w))));
    assert.ok(used.size, game);
    for (const cue of [...used, 'over']) assert.ok(host.asides[cue as NarrationCue]?.length, `${host.name} has nothing for "${cue}"`);
  }
  // No two share a first-choice voice, and nobody rambles.
  const all = Object.values(NARRATORS);
  assert.equal(new Set(all.map((n) => n.voices[0])).size, all.length);
  for (const n of all) for (const l of Object.values(n.asides).flat()) assert.ok(l!.length <= 90, l);
});

test('hosts: everyone has a full story, short enough to fit where it is told', () => {
  for (const id of NARRATOR_IDS) {
    assert.equal(STORIES[id].length, 8, id);
    STORIES[id].forEach((c, i) => {
      assert.equal(!c.open, i === 0, `${id} ${i + 1}: only the first chapter opens with the hello`);
      assert.ok(c.open.length <= 95 && c.close && c.close.length <= 260, `${id} ${i + 1}`);
    });
  }
});

test('hosts: their place in the story survives a restart, and only moves forwards', () => {
  const dir = mkdtempSync(join(tmpdir(), 'stories-')), file = join(dir, 's.json');
  try {
    const a = new StoryStore(file);
    a.hear('king', 1); a.hear('king', 2); a.hear('king', 1); a.hear('__proto__', 3); a.hear('nora', 'x'); a.hear('nora', 1e9);
    assert.deepEqual(new StoryStore(file).view(), { king: 2 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('hosts: family rooms get clean lines, 18+ rooms get the others, and nobody is ever left with nothing to say', () => {
  const all = new Set(NARRATOR_IDS.flatMap((id) => [...NARRATORS[id].back, ...Object.values(NARRATORS[id].asides).flat()]));
  for (const l of NOT_FAMILY) assert.ok(all.has(l), `no host says "${l}"`);
  for (const id of NARRATOR_IDS) {
    const n = NARRATORS[id], dark = AFTER_DARK[id];
    for (const lines of [n.back, ...Object.values(n.asides)]) { const clean = rated(lines!, ['bold'], ['dark'], 'family', 0); assert.ok(clean.length && !clean.includes('bold') && !clean.includes('dark'), id); }
    for (const [cue, lines] of [...Object.entries(dark?.asides ?? {}), ...Object.entries(BOLD[id] ?? {})]) {
      assert.ok(n.asides[cue as NarrationCue], `${id} is never asked for "${cue}"`);
      for (const l of lines!) assert.ok(l.length <= 110, l);
    }
    for (const [k, l] of Object.entries(dark?.story ?? {})) assert.ok(STORIES[id][+k - 1] && l.length <= 260, `${id} ${k}`);
  }
  assert.deepEqual(rated(['a'], ['b'], ['c'], 'adult', 0.5), ['c']);
  // Nothing filthy in a mixed room, whatever the dice say.
  assert.deepEqual(rated(['a'], ['b'], ['c'], 'mature', 0), ['a', 'b']);
});
