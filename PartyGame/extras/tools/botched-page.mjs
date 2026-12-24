// Turns BOTCHED_STATS.md into BOTCHED_STATS.html, a phone-friendly lookup page. Run botched-stats.ts first.
import { readFileSync, writeFileSync } from 'node:fs';
const at = (p) => new URL(p, import.meta.url);
const md = readFileSync(at('../../BOTCHED_STATS.md'), 'utf8');
const sec = md.split(/^## \d\. .*$/m).slice(1);
const plain = (s) => s.replace(/\*\*/g, '').trim();
const rows = (t) => t.split('\n').filter((l) => l.startsWith('|') && !l.startsWith('|--')).map((l) => l.slice(1, -1).split('|').map(plain));
const list = (t) => t.split('\n').filter((l) => l.startsWith('- ')).map((l) => plain(l.slice(2)));
const [wh, ...w] = rows(sec[0]), [sh, ...s] = rows(sec[1]), [rh, box, ...raw] = rows(sec[2]), [, ...bodies] = rows(sec[3]), [, ...how] = rows(sec[4]);
const notes = list(sec[2]), PART = { 'Solar panel': 'Solar panel', Flywheel: 'Flywheel', Grappler: 'Grappler', Boosters: 'Booster', Plow: 'Plow blade', Bumper: 'Bumper cage', Decoy: 'Decoy', 'Mini-bot': 'Mini-bot', Gyro: 'Gyro', Counterweight: 'Counterweight', 'Riser blocks': 'Riser blocks', 'Water jet': 'Water jet', 'Spring legs': 'Spring legs', 'Ballast tank': 'Ballast tank', Flotation: 'Flotation', Armor: 'Armor', 'Overclock chip': 'Overclock chip', 'Remote control': 'Remote control', Spikes: 'Spikes', Balloon: 'Balloon', 'Slipstream sail': 'Slipstream sail', 'Oil dropper': 'Oil dropper', 'Spike shooter': 'Spike shooter', 'Auto repair': 'Auto repair', 'Sponsor ad': 'Sponsor ad', 'Mystery box': 'Mystery box' };
const extra = {}, stack = [];
for (const n of notes) { const [k, ...v] = n.split(':'); if (PART[k]) extra[PART[k]] = v.join(':').trim().replace(/^./, (c) => c.toUpperCase()); else stack.push(n); }
extra.Nitro = extra.Booster;
const D = {
  events: wh.slice(2), avg: Object.fromEntries(w.map((r) => [r[0], +r[1]])), wins: Object.fromEntries(w.map((r) => [r[0], r.slice(2).map(Number)])),
  surfaces: sh.slice(1), speed: Object.fromEntries(s.map((r) => [r[0], r.slice(1).map((v) => parseInt(v))])),
  cols: rh.slice(2), box: box.slice(2), raw, bodies, how, extra, stack, deal: list(sec[5]), potato: sec[4].split('\n').find((l) => l.startsWith('Hot Potato')),
};
writeFileSync(at('../../BOTCHED_STATS.html'), readFileSync(at('./botched-page.html'), 'utf8').replace('/*DATA*/null', () => JSON.stringify(D).replace(/</g, '\\u003c')));
