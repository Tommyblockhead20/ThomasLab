// Summarize .game-times.jsonl: actual vs expected minutes per game and player count.
// Usage (from PartyGame/): node extras/game-times.mjs [path/to/.game-times.jsonl]
import { readFileSync } from 'node:fs';
const file = process.argv[2] || '.game-times.jsonl';
const rows = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const groups = new Map();
for (const r of rows) {
  const k = `${r.gameId} @ ${r.players}p`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(r);
}
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
console.log('game @ players'.padEnd(26), 'plays', 'actual', 'expected');
for (const [k, rs] of [...groups].sort()) {
  const act = avg(rs.map((r) => r.minutes));
  const exp = avg(rs.filter((r) => r.expected != null).map((r) => r.expected));
  console.log(k.padEnd(26), String(rs.length).padStart(5), act.toFixed(1).padStart(6), (isNaN(exp) ? '-' : exp.toFixed(1)).padStart(8));
}
