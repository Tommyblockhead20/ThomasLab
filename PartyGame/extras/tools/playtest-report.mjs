import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const directory = resolve(process.argv[2] || process.env.PARTY_PLAYTEST_DIR || 'playtests');
const files = existsSync(directory) ? readdirSync(directory).filter(name => name.endsWith('.jsonl')).sort() : [];
if (!files.length) {
  console.log(`No playtest logs in ${directory}. Start a game from SuperPack.bat or Seektopia.bat to create one.`);
  process.exit(0);
}

const totals = new Map();
const events = new Map();
let triviaRounds = 0, triviaOpinions = 0, triviaWanted = 0;
const said = new Map(), skill = new Map();
const fates = new Map(), problems = new Map(), refused = new Map();
/** Minions of Mordred: every quest and every finished game, with who was playing. */
const rides = [], wars = [];
let hidingRounds = 0;
let found = 0;
let drawings = 0;
let guessed = 0;
let eligible = 0;
let skippedRows = 0;
/** game/phase -> how long it was given and how often everyone needed all of it. Games with two or more people only. */
const phases = new Map();

for (const file of files) {
  const rows = [];
  for (const line of readFileSync(join(directory, file), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); }
    catch { skippedRows++; }
  }
  const start = rows.find(row => row?.event === 'start')?.data;
  if (!start || start.schema !== 1) continue;
  const total = totals.get(start.game) ?? { game: start.game, complete: 0, interrupted: 0, partial: 0, humansOnly: 0, withBots: 0, completedMinutes: 0 };
  totals.set(start.game, total);
  if (start.players.some(player => player.bot)) total.withBots++;
  else total.humansOnly++;
  const end = rows.find(row => row?.event === 'finish' || row?.event === 'interrupted');
  if (end?.event === 'finish') {
    total.complete++;
    total.completedMinutes += end.data.elapsedSeconds / 60;
  } else if (end?.event === 'interrupted') total.interrupted++;
  else total.partial++;

  if (start.players.filter(player => !player.bot).length >= 2) {
    const steps = rows.filter(row => row?.event === 'phase' || row?.event === 'finish').map(row => row.data);
    for (let i = 0; i + 1 < steps.length; i++) {
      const given = steps[i].scheduledSecondsLeft, took = steps[i + 1].elapsedSeconds - steps[i].elapsedSeconds;
      if (!given || !(took >= 0)) continue;
      const key = `${start.game} ${steps[i].phase}`, item = phases.get(key) ?? { phase: key, times: 0, given: 0, took: 0, ranOut: 0 };
      phases.set(key, item);
      item.times++;
      item.given += given;
      item.took += took;
      if (took >= given * 0.97) item.ranOut++;
    }
  }

  // Who Knew?: what became of each question people answered about themselves, as of the end of the game.
  const lastWord = new Map();
  for (const row of rows) {
    if (row?.event === 'hiding-round') {
      hidingRounds++;
      if (row.data.found) found++;
    } else if (row?.event === 'event-run') {
      const item = events.get(row.data.event) ?? { event: row.data.event, runs: 0, robots: 0, incidents: 0 };
      events.set(row.data.event, item);
      item.runs++;
      // Events driven by phone log final values instead of robot builds and incidents.
      item.robots += (row.data.robots ?? row.data.values ?? []).length;
      item.incidents += (row.data.incidents ?? []).length;
    } else if (row?.event === 'trivia-plan') {
      triviaRounds++;
      triviaOpinions += row.data.opinions;
      triviaWanted += row.data.wanted;
      for (const q of row.data.asked) lastWord.set(q.id, q.why);
    } else if (row?.event === 'trivia-answers') {
      for (const q of row.data.questions) {
        const x = said.get(q.id) ?? { id: q.id, kind: q.kind, answers: [], skipped: 0, na: 0 };
        said.set(q.id, x);
        x.answers.push(...q.answers); x.skipped += q.skipped; x.na += q.na;
      }
    } else if (row?.event === 'skill-question' && row.data.id && row.data.kind !== 'closest') {
      const x = skill.get(row.data.id) ?? { id: row.data.id, asked: 0, answers: 0, wrong: [] };
      skill.set(row.data.id, x);
      x.asked++; x.answers += row.data.submitted; x.wrong.push(...(row.data.wrong ?? []));
    } else if (row?.event === 'screen-problem') {
      const key = `${row.data.on} | ${start.game} ${row.data.phase ?? ''} | ${row.data.kind}`;
      problems.set(key, { times: (problems.get(key)?.times ?? 0) + 1, detail: row.data.detail });
    } else if (row?.event === 'refused') {
      // Taps the game turned away. Soon after the screen moved on means they came in too late.
      const key = `${start.game} | ${row.data.phase} | ${row.data.action}`, x = refused.get(key) ?? { times: 0, late: 0 };
      refused.set(key, { times: x.times + 1, late: x.late + (row.data.afterChangeMs < 3000 ? 1 : 0) });
    } else if (row?.event === 'quest-result' && start.game === 'mordred') rides.push(row.data);
    else if (row?.event === 'game-result' && start.game === 'mordred') wars.push(row.data);
    else if (row?.event === 'drawing-result') {
      drawings++;
      guessed += row.data.correct;
      eligible += row.data.eligible;
    }
  }
  for (const [id, why] of lastWord) {
    const x = fates.get(why) ?? { why, questions: 0, ids: new Set() };
    fates.set(why, x);
    x.questions++;
    x.ids.add(id);
  }
}

console.log(directory);
console.table([...totals.values()].map(({ completedMinutes, ...total }) => ({
  ...total, averageCompletedMinutes: total.complete ? (completedMinutes / total.complete).toFixed(1) : '—',
})));
if (hidingRounds) console.log(`Seektopia: seekers found the hider in ${found} of ${hidingRounds} resolved rounds.`);
if (drawings) console.log(`Barely Drawn: ${guessed} correct out of ${eligible} guessing opportunities across ${drawings} drawings.`);
if (events.size) console.table([...events.values()]);
if (triviaRounds) {
  console.log(`Who Knew?: ${triviaOpinions} of ${triviaWanted} questions were opinion votes. What became of the questions people answered about themselves:`);
  console.table([...fates.values()].sort((a, b) => b.questions - a.questions).map(({ ids, ...x }) => ({ ...x, examples: [...ids].slice(0, 6).join(', ') })));
}
const common = (list) => { const n = new Map(); for (const v of list) { const k = String(v).trim().toLowerCase(); n.set(k, (n.get(k) ?? 0) + 1); } return [...n].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([v, times]) => times > 1 ? `${v} (${times})` : v).join(', '); };
if (said.size) {
  console.log('Who Knew?: what people said, by question (nobody can be told apart):');
  console.table([...said.values()].sort((a, b) => b.answers.length - a.answers.length).map((q) => ({
    question: q.id, answers: q.answers.length, skipped: q.skipped, 'not for me': q.na, different: new Set(q.answers.map((v) => String(v).trim().toLowerCase())).size,
    middle: typeof q.answers[0] === 'number' ? [...q.answers].sort((a, b) => a - b)[q.answers.length >> 1] : '', 'most common': common(q.answers),
  })));
}
// Minions of Mordred: is it fair? Real people and games with bots in them are never added together.
const percent = (n, of) => (of ? `${Math.round((100 * n) / of)}%` : '—');
const grouped = (list, key) => { const out = new Map(); for (const x of list) out.set(key(x), [...(out.get(key(x)) ?? []), x]); return [...out].sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([, all]) => all); };
const crowd = (x) => (x.bots ? 'with bots' : 'people');
const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
if (wars.length) {
  console.log('Minions of Mordred: how often the true knights won the whole game:');
  console.table(grouped(wars, (x) => `${crowd(x)} ${x.players} ${x.settings.level}`).map((all) => ({
    who: crowd(all[0]), players: all[0].players, roads: all[0].settings.level || 'auto', games: all.length, 'Good won': percent(all.filter((x) => x.winner === 'good').length, all.length), quests: (sum(all, (x) => x.outcomes.length) / all.length).toFixed(1),
  })));
}
if (rides.length) {
  const row = (all) => ({
    quests: all.length, 'Good won': percent(all.filter((x) => x.won).length, all.length), 'lost at the end': all.filter((x) => x.late).length,
    'votes into a trap': percent(sum(all, (x) => x.turns.filter((t) => t.hit).length), sum(all, (x) => x.turns.length)),
    'Good voted right': percent(sum(all, (x) => sum(x.turns, (t) => t.goodRight)), sum(all, (x) => sum(x.turns, (t) => t.goodRight + t.goodWrong))),
    'scouts wrong': percent(sum(all, (x) => sum(x.turns, (t) => t.scoutsWrong)), sum(all, (x) => sum(x.turns, (t) => t.scoutsRight + t.scoutsWrong))),
    'disguises met': `${sum(all, (x) => x.disguisesMet)} of ${sum(all, (x) => x.disguises)}`, 'seen through': sum(all, (x) => x.disguisesCaught ?? 0), 'roamers cut off': sum(all, (x) => sum(x.turns, (t) => t.cutOff)),
  });
  console.log('Minions of Mordred: quests, by how hard the map was meant to be (30 is hardest for Good) and traps it took to lose:');
  console.table(grouped(rides, (x) => `${crowd(x)} ${x.players} ${x.level} ${x.lives}`).map((all) => ({ who: crowd(all[0]), players: all[0].players, map: all[0].level, traps: all[0].lives, ...row(all) })));
  console.log('Minions of Mordred: what the automatic difficulty did, and how the quest went:');
  console.table(grouped(rides, (x) => `${crowd(x)} ${x.quest} ${x.why}`).map((all) => ({ who: crowd(all[0]), quest: all[0].quest, why: all[0].why, map: all[0].level, quests: all.length, 'Good won': percent(all.filter((x) => x.won).length, all.length) })));
  console.log('Minions of Mordred: map by map:');
  console.table(grouped(rides, (x) => `${crowd(x)} ${x.players} ${x.level} ${x.map}`).map((all) => ({ who: crowd(all[0]), players: all[0].players, level: all[0].level, map: all[0].map, quests: all.length, 'Good won': percent(all.filter((x) => x.won).length, all.length), 'got as far as stop': (sum(all, (x) => x.stop) / all.length).toFixed(1), 'old snares hit': `${sum(all, (x) => x.snaresSprung)} of ${sum(all, (x) => x.snares)}` })));
}
const hard = [...skill.values()].filter((q) => q.wrong.length).sort((a, b) => b.wrong.length - a.wrong.length);
if (hard.length) { console.log('King of the Skill: wrong answers, by question (a right one in here means the question should accept it):'); console.table(hard.map((q) => ({ question: q.id, asked: q.asked, answers: q.answers, wrong: q.wrong.length, 'they said': common(q.wrong) }))); }
if (refused.size) { console.log('Taps that did not count:'); console.table([...refused].map(([where, x]) => ({ where, times: x.times, 'within 3 s of a new screen': x.late }))); }
if (problems.size) { console.log('Things that broke on a screen:'); console.table([...problems].map(([where, x]) => ({ where, times: x.times, detail: String(x.detail).slice(0, 120) }))); }
if (skippedRows) console.warn(`Skipped ${skippedRows} unreadable journal rows.`);
// Reveals and scores always run their full time; what to look for is a step people act in that keeps running out.
const slow = [...phases.values()].filter(item => item.times > 1).sort((a, b) => a.phase.localeCompare(b.phase));
if (slow.length) console.table(slow.map(item => ({ phase: item.phase, times: item.times, given: (item.given / item.times).toFixed(0), took: (item.took / item.times).toFixed(0), ranOut: item.ranOut })));
