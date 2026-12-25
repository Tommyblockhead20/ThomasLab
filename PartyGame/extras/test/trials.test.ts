// The developer test menu: every final round starts on its own, plays to the end and gives nothing away early.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TRIALS } from '../../game/shared/trials';
import { GROUP, howMany, splitOf } from '../../game/server/games/whoknew-group-content';
import { groupAnswers, solves } from '../../game/server/games/whoknew-shows';
import { BANK_BY_ID, bankKey } from '../../game/shared/whoknew-bank';
import { makeRoom, runGame } from './harness';

/** The phase that proves it got going. */
const PROOF: Record<string, string> = { letters: 'letTell', board: 'boardTell', survey: 'surveyTell', doors: 'doorsTell', line: 'lineTell', split: 'splitTell', seats: 'seatReveal', prove: 'proveTell', dollhouse: 'dayReveal', map: 'mapReveal', forgery: 'forgeReveal', bets: 'betReveal', capsule: 'capReveal', hot: 'hotreveal', crown: 'results', oneline: 'lineupReveal', blind: 'lineupReveal' };

for (const t of TRIALS)
  for (const n of new Set([Math.max(t.min, 4), 7, 10]))
    for (const churn of [false, true])
      test(`trial ${t.name}: ${n} players${churn ? ', phones dropping out' : ''}`, () => {
        const leaks: string[] = [], runs = new Set<string>(), res = runGame({
          game: t.game, players: n, seed: 11 + n, churn, maxSteps: 6000,
          setup: (room) => { room.dev = true; room.trial = t; },
          inspect: ({ room, phase, screen, players }) => {
            const g = room.game as any, views = [screen, ...players.values()].map((s) => (s.view as any)?.special).filter(Boolean);
            if (phase === 'run' && t.id === 'crown') runs.add(g.event.id);
            for (const s of views) {
              if (phase === 'letPlay' && s.words.flat().some((c: string | null) => c && !s.called.includes(c))) leaks.push('letters');
              if (phase === 'boardAsk' && 'right' in s) leaks.push('board');
              if (phase === 'surveyPlay' && s.boards.flat().some((x: any) => !x.found && ('text' in x || 'by' in x))) leaks.push('survey');
              if (phase === 'doorsAsk' && 'said' in s) leaks.push('doors');
            }
          },
        });
        assert.deepEqual(res.errors, []);
        assert.deepEqual(leaks, []);
        if (!churn && !['line', 'seats'].includes(t.id)) assert.ok(res.phases.includes(PROOF[t.id]), `played: ${res.phases}`);
        if (t.id === 'crown' && !churn) assert.equal(res.phases.filter((p) => p === 'results').length, 3, 'three courses back to back');
      });

test('trials only start for developers with enough players, and the lobby ends them', () => {
  const { room } = makeRoom(3, 1);
  room.dev = true;
  const survey = TRIALS.find((t) => t.id === 'survey')!;
  assert.throws(() => room.startTrial(survey), /at least 4/);
  room.addPlayer('Four', null, true);
  room.startTrial(survey);
  assert.equal((room.game as any).ctx.trial, 'survey');
  room.host('restart', {});
  assert.equal((room.game as any).ctx.trial, 'survey', 'play again repeats it');
  room.toLobby();
  assert.equal(room.trial, null);
  room.dispose();
});

test('Missing Letters: small typos pass, wrong numbers and words don’t', () => {
  assert.ok(solves('two of us would adopt a capybarra', 'TWO OF US WOULD ADOPT A CAPYBARA'));
  assert.ok(solves('Two of us would adopt a capybara!', 'TWO OF US WOULD ADOPT A CAPYBARA'));
  assert.ok(!solves('ten of us would adopt a capybara', 'TWO OF US WOULD ADOPT A CAPYBARA'));
  assert.ok(!solves('two of us would adopt a', 'TWO OF US WOULD ADOPT A CAPYBARA'));
});

test('every way of describing the room belongs to a real question and answer', () => {
  for (const [id, t] of Object.entries(GROUP)) {
    assert.ok(BANK_BY_ID[id], id);
    for (const o of Object.keys(t.say)) assert.ok(BANK_BY_ID[id].options!.includes(o), `${id}: ${o}`);
  }
  const people = ['Flying', 'Flying', 'Invisibility'].map((v, i) => ({ id: String(i), name: `P${i}`, p: { [bankKey('power')]: v } as any })), s = splitOf(people, BANK_BY_ID.power)!;
  assert.equal(s.top, 'Flying');
  assert.equal(howMany(s, 'Flying'), 'How many of us would pick flying?');
});

test('Room Survey: the same answer in different words is one line, most popular first', () => {
  const b = groupAnswers([{ by: 'a', text: 'my cat' }, { by: 'a', text: 'phone' }, { by: 'b', text: 'Phones' }, { by: 'c', text: 'the phone' }]);
  assert.deepEqual(b.map((s) => [s.text, s.by.length]), [['phone', 3], ['my cat', 1]]);
});
