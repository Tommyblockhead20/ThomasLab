// Balance lab for Botched. `npx tsx extras/tools/botched-lab.ts` prints how each Hot Potato surface ranks the same robots,
// what each part does on it, and how often robots carrying a part win each event.
import { Rng } from '../../game/shared/rng';
import * as B from '../../game/shared/botched-rules';

const rng = new Rng(5);
/** A random legal robot with n parts, rarer parts less often, like the ones people end up with. */
export function robot(n: number): B.Robot {
  const r: B.Robot = { base: rng.pick(B.BASE_IDS) };
  for (let k = 0; k < 200 && B.extras(r) < n; k++) {
    const p = rng.pick(B.PARTS);
    if (rng.next() > { common: 1, uncommon: 0.55, rare: 0.3 }[p.rarity]) continue;
    const s = rng.pick(p.slots);
    if (!B.cannotAdd(r, p.id, s)) r[s] = p.id;
  }
  return B.openBox(r, rng);
}
/** Metres a second over `secs` from a standing start on one Hot Potato surface, averaged over a few goes. */
export function surfaceSpeed(g: Omit<B.HotSurface, 'at'>, r: B.Robot, secs = 9): number {
  let sum = 0;
  for (let seed = 1; seed <= 3; seed++) sum += B.surfaceTrial(g, r, secs, seed) / secs / 3;
  return sum;
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
const ranks = (a: number[]) => { const r: number[] = []; a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]).forEach(([, i], k) => (r[i] = k)); return r; };
/** Rank correlation: 1 = the same robots are fast on both, 0 = unrelated. */
export function alike(a: number[], b: number[]) {
  const x = ranks(a), y = ranks(b), m = (x.length - 1) / 2;
  let s = 0, t = 0;
  x.forEach((v, i) => { s += (v - m) * (y[i] - m); t += (v - m) ** 2; });
  return s / t;
}
/** How often a robot carrying each part wins, in fields of six with four parts each. */
export function winRates(event: B.EventId, games = 1500, size = 4, field = 6) {
  const win = new Map<B.PartId, [number, number]>();
  for (let g = 0; g < games; g++) {
    const rs = Array.from({ length: field }, () => robot(size));
    const v = B.simulate(event, rs, rng.int(1e9), 1, event === 'relay' ? { teams: rs.map((_, i) => [i]) } : {}).value;
    const best = v.indexOf(Math.max(...v));
    rs.forEach((r, i) => { for (const p of new Set(r.box ? [...B.partsOf({ ...r, [r.box]: undefined }), 'mystery' as const] : B.partsOf(r))) { const w = win.get(p) ?? [0, 0]; w[1]++; if (i === best) w[0]++; win.set(p, w); } });
  }
  return new Map([...win].map(([p, [a, b]]) => [p, (100 * a) / b]));
}
export const NAME = (g: { kind: string; p?: number }) => (g.kind === 'belt' ? (g.p! > 0 ? 'belt+' : 'belt-') : g.kind);

if (process.argv[1]?.includes('botched-lab')) {
  const S = B.HOT_KINDS, rs = Array.from({ length: 500 }, () => robot(4));
  const M = S.map((g) => rs.map((r) => surfaceSpeed(g, r)));
  const pad = (s: string | number, n = 8) => String(s).padStart(n);
  console.log('HOW ALIKE (1 = same robots fast)\n' + pad('', 14) + S.map((g) => pad(NAME(g))).join(''));
  S.forEach((g, i) => console.log(NAME(g).padEnd(14) + S.map((_, j) => pad(alike(M[i], M[j]).toFixed(2))).join('')));
  const off = S.flatMap((_, i) => S.map((_, j) => (i < j ? alike(M[i], M[j]) : NaN))).filter((x) => !Number.isNaN(x));
  console.log(`average ${mean(off).toFixed(2)}`);
  console.log('avg m/s'.padEnd(14) + M.map((m) => pad(mean(m).toFixed(1))).join(''));
  console.log('slow/fast 10%'.padEnd(14) + M.map((m) => { const o = m.slice().sort((a, b) => a - b); return pad(`${o[50].toFixed(0)}-${o[450].toFixed(0)}`); }).join(''));
  // How each part changes speed, in percent of that surface's average.
  for (const p of B.PARTS) {
    const has = rs.map((r) => B.partsOf(r).includes(p.id));
    console.log(p.id.padEnd(14) + M.map((m) => pad(Math.round((100 * (mean(m.filter((_, i) => has[i])) - mean(m.filter((_, i) => !has[i])))) / mean(m)) + '%')).join(''));
  }
  for (const e of (process.argv[2]?.split(',') ?? ['potato', 'marathon', 'maze', 'magnet', 'lava']) as B.EventId[]) {
    const w = [...winRates(e)].sort((a, b) => b[1] - a[1]);
    console.log(`\n${e} (even 17%): ` + w.map(([p, v]) => `${p} ${v.toFixed(0)}`).join(', '));
  }
}
