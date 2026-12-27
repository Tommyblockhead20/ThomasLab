import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMEOS, CO_HOST, banterFor, hostsOf, type Exchange } from '../../game/src/narrator-guests';
import { GAME_HOST, NARRATORS } from '../../game/src/narrators';
import * as booth from '../../game/server/games/botched-booth';
import { EVENT_BY_ID, type EventId } from '../../game/shared/botched-rules';
import { Rng } from '../../game/shared/rng';
import type { GameId, NarrationCue } from '../../game/shared/types';

const asks = (game: string) => readFileSync(new URL(`../../game/server/games/${game}.ts`, import.meta.url), 'utf8');

test('co-hosts and guests only speak at moments their game has, briefly, and beside its own host', () => {
  const check = (game: GameId, cue: string, xs: Exchange[], own: string[]) => {
    assert.ok(asks(game).includes(`'${cue}'`), `${game} never has a "${cue}"`);
    assert.ok(NARRATORS[GAME_HOST[game]!].asides[cue as NarrationCue], `${game}: the host has nothing for "${cue}"`);
    for (const x of xs) {
      assert.ok(x.length >= 2 && x.some(([who]) => who === GAME_HOST[game]), `${game} ${cue}: the host answers`);
      for (const [who, text] of x) { assert.ok(text.length <= 90, text); assert.ok(who === 'zion' ? !own.includes(who) : who in NARRATORS); }
    }
    assert.equal(new Set(xs.map((x) => x[0][1])).size, xs.length, 'openers tell them apart');
  };
  for (const [game, c] of Object.entries(CO_HOST)) {
    assert.notEqual(c.who, GAME_HOST[game as GameId]);
    assert.deepEqual(hostsOf(game as GameId), [GAME_HOST[game as GameId], c.who]);
    for (const cue of Object.keys(c.banter)) check(game as GameId, cue, banterFor(c, cue as NarrationCue, 'adult'), []);
    for (const cue of Object.keys(c.dark) as NarrationCue[]) assert.equal(banterFor(c, cue, 'mature').length, c.banter[cue]?.length ?? 0, 'the dirty ones stay in 18+ rooms');
  }
  for (const [game, cues] of Object.entries(CAMEOS)) for (const [cue, xs] of Object.entries(cues)) check(game as GameId, cue, xs, []);
});

test('Botched: both hosts get about half of what is said', () => {
  const r = new Rng(4), said = { rita: 0, bob: 0 }, lines: string[] = [];
  for (const e of Object.keys(EVENT_BY_ID) as EventId[]) lines.push(booth.course(e, EVENT_BY_ID[e].name));
  for (let i = 0; i < 40; i++) lines.push(booth.rules(r), booth.negotiate(r, i % 2 ? 'Sumo, Relay or Mud Bog' : undefined), booth.tinker(r, 2, 'Sumo, Relay or Mud Bog'), booth.result(r, 'Ana wins the Sumo!', '', i % 2 ? ['Ben ran out of battery and gave up.'] : []), booth.through(r, 'Ana, Ben, Cy'));
  lines.push(booth.crownVote, booth.crownLast('Sumo, then Relay, then Mud Bog'), booth.heatTwo('Sumo'), booth.final('Sumo', 'Ana, Ben, Cy'), booth.remote('Sumo', 'Ana', false, true), booth.allTied('Sumo'));
  for (const l of lines) {
    assert.match(l, /^\[(rita|bob)\] /);
    assert.doesNotMatch(l, /undefined/);
    const bits = l.split(/\[(rita|bob)\] /).slice(1);
    assert.ok(bits.includes('rita') && bits.includes('bob'), l);
    for (let i = 0; i < bits.length; i += 2) said[bits[i] as 'rita' | 'bob'] += bits[i + 1].length;
  }
  const share = said.rita / (said.rita + said.bob);
  assert.ok(share > 0.42 && share < 0.58, `Rita has ${Math.round(share * 100)}%`);
});
