// The questions behind Who Knew?'s final bets. Always a total for the whole room, so nobody can simply know it.
import { bankKey, type BankQ } from '../../shared/whoknew-bank';
import { miles, type Place } from '../places';
import type { Rng } from '../../shared/rng';
import { KM_PER_MILE, metric, type Units } from '../../shared/units';
import type { Question, Person } from './whoknew';

const nice = (n: number) => n.toLocaleString('en-US');
/** Up to `count` of them, all about different things, never ones in `used`. */
export function makeBets(people: Person[], bank: BankQ[], rng: Rng, today: Date, count: number, used: Set<string>, units?: Units): Question[] {
  const si = metric(units), foot = si ? 100 : 30.48, feet = si ? 'meters' : 'feet', mi = si ? 'kilometers' : 'miles';
  const need = Math.max(3, Math.ceil(people.length * 0.6)), out: { q: Question; basic: boolean }[] = [];
  const who = (n: number) => (n === people.length ? 'everyone here' : `the ${n} of you who answered`), from = (n: number) => (n === people.length ? 'everyone here' : `${n} of you`);
  const nums = (key: string) => people.flatMap((x) => (typeof x.p[key] === 'number' ? [{ x, v: x.p[key] as number }] : []));
  const add = (basic: boolean, key: string, text: string, total: number, unit: string, max: number, fact: string, parts: { x: Person; v: number }[], show = (v: number) => nice(v)) => {
    if (used.has(key)) return;
    const top = Math.max(1, ...parts.map((p) => p.v));
    out.push({ basic, q: { key, category: 'math', input: 'number', text, about: [], correct: Math.round(total), unit, min: 0, max, fact, botGuess: [total * 0.6, total * 1.4], chart: [...parts].sort((a, b) => b.v - a.v).map((p) => ({ label: p.x.name, value: p.v, display: show(p.v), player: p.x.id, hit: p.v === top })) } });
  };
  const sum = (l: { v: number }[]) => l.reduce((n, p) => n + p.v, 0);

  const ages = nums('birthYear').map(({ x, v }) => {
    const b = x.p.birthday as { m: number; d: number } | undefined, before = b && (today.getMonth() + 1 < b.m || (today.getMonth() + 1 === b.m && today.getDate() < b.d));
    return { x, v: today.getFullYear() - v - (before ? 1 : 0) };
  });
  if (ages.length >= need) add(true, 'bet-ages', `How old ${ages.length === people.length ? 'is' : 'are'} ${who(ages.length)}, all added together?`, sum(ages), 'years', 2000, `${nice(sum(ages))} years between you.`, ages);
  const tall = nums('height');
  if (tall.length >= need) add(true, 'bet-height', `If ${who(tall.length)} lay down head to toe, how many ${feet} long would the line be?`, sum(tall) / foot, feet, si ? 125 : 400, `${nice(Math.round(sum(tall) / foot))} ${feet} of people.`, tall.map(({ x, v }) => ({ x, v: Math.round((v / foot) * 10) / 10 })), (v) => `${v} ${si ? 'm' : 'ft'}`);
  const trips = people.flatMap((x) => (x.p.birthplace && x.p.home ? [{ x, v: Math.round(miles(x.p.birthplace as Place, x.p.home as Place) * (si ? KM_PER_MILE : 1)) }] : []));
  if (trips.length >= need && sum(trips) > 50) add(true, 'bet-trips', `If ${who(trips.length)} went back to where they were born, how many ${mi} would you cover in total, one way?`, sum(trips), mi, si ? 325000 : 200000, `${nice(sum(trips))} ${mi} as the crow flies.`, trips, (v) => `${nice(v)} ${si ? 'km' : 'mi'}`);
  for (const q of bank) {
    const list = nums(bankKey(q.id));
    if (list.length < need || new Set(list.map((p) => p.v)).size < 2) continue;
    if (q.kind === 'num' && q.sum) add(false, `bet-${q.id}`, `${q.ask.replace(/\?$/, '')}? Add up the answers from ${from(list.length)}.`, sum(list), q.unit ?? '', Math.max(100, (q.max ?? 1000) * people.length), `${nice(sum(list))}${q.unit ? ` ${q.unit}` : ''} in total.`, list);
    if (q.kind === 'scale' && q.rate) add(false, `bet-${q.id}`, `Out of 10: ${q.rate}. What do the ratings from ${from(list.length)} add up to?`, sum(list), 'points', people.length * 10, `${sum(list)} out of a possible ${list.length * 10}.`, list, (v) => `${v}/10`);
  }
  // What people said about themselves tonight first, then one of the basics to finish on.
  const said = rng.shuffle(out.filter((o) => !o.basic)), basics = rng.shuffle(out.filter((o) => o.basic));
  const picked = said.slice(0, Math.max(0, count - 1)), last = basics.shift();
  while (picked.length < count - (last ? 1 : 0) && (said.length > picked.length || basics.length)) picked.push(said[picked.length] ?? basics.shift()!);
  return [...picked, ...(last ? [last] : [])].map((o) => o.q);
}
