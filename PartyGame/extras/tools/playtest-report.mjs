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
let hidingRounds = 0;
let found = 0;
let drawings = 0;
let guessed = 0;
let eligible = 0;
let skippedRows = 0;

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

  for (const row of rows) {
    if (row?.event === 'hiding-round') {
      hidingRounds++;
      if (row.data.found) found++;
    } else if (row?.event === 'event-run') {
      const item = events.get(row.data.event) ?? { event: row.data.event, runs: 0, robots: 0, incidents: 0 };
      events.set(row.data.event, item);
      item.runs++;
      item.robots += row.data.robots.length;
      item.incidents += row.data.incidents.length;
    } else if (row?.event === 'drawing-result') {
      drawings++;
      guessed += row.data.correct;
      eligible += row.data.eligible;
    }
  }
}

console.log(directory);
console.table([...totals.values()].map(({ completedMinutes, ...total }) => ({
  ...total, averageCompletedMinutes: total.complete ? (completedMinutes / total.complete).toFixed(1) : '—',
})));
if (hidingRounds) console.log(`Seektopia: seekers found the hider in ${found} of ${hidingRounds} resolved rounds.`);
if (drawings) console.log(`Barely Drawn: ${guessed} correct out of ${eligible} guessing opportunities across ${drawings} drawings.`);
if (events.size) console.table([...events.values()]);
if (skippedRows) console.warn(`Skipped ${skippedRows} unreadable journal rows.`);
