import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAMEOS, CO_HOST, banterFor, hostsOf, type Exchange } from '../../game/src/narrator-guests';
import { GAME_HOST, NARRATORS } from '../../game/src/narrators';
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
    for (const cue of [...c.leads, ...Object.keys(c.banter)]) check(game as GameId, cue, banterFor(c, cue as NarrationCue, 'adult'), []);
    for (const cue of Object.keys(c.dark) as NarrationCue[]) assert.equal(banterFor(c, cue, 'mature').length, c.banter[cue]?.length ?? 0, 'the dirty ones stay in 18+ rooms');
  }
  for (const [game, cues] of Object.entries(CAMEOS)) for (const [cue, xs] of Object.entries(cues)) check(game as GameId, cue, xs, []);
});
