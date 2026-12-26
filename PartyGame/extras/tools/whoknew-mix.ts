// What Who Knew? asks, over many simulated games: how many questions are about age, how many are opinions, which formats come up.
//   npx tsx extras/tools/whoknew-mix.ts [games per size]
import { runGame } from '../test/harness';
import { botProfile } from '../../game/server/games/whoknew-profile';
import { natureOfQ } from '../../game/server/games/whoknew';
import { seen as asked } from '../../game/server/seen';
import { Rng } from '../../game/shared/rng';

const games = Number(process.argv[2]) || 40;
type Q = { key: string; text: string; sub?: string; category: string; options?: { label: string }[] };
/** Judged by what players read, not by the game's own labels. */
const looksLikeAge = (q: Q) => q.category !== 'opinion' && /\b(old|older|oldest|young|younger|youngest|ages?|birthdays?|elders)\b|Counting the year/i.test(`${q.text} ${q.sub ?? ''} ${q.category === 'fibs' ? (q.options ?? []).map((o) => o.label).join(' ') : ''}`);
const anchored = (q: Q) => q.key.includes('grp-tailor-'), per = (n: number) => (n / games).toFixed(1);
for (const filled of [false, true]) {
  console.log(filled ? '\nEveryone filled in the lobby profile' : 'Nobody filled in the lobby profile');
  for (const n of [2, 3, 4, 6, 9, 16]) {
    let all = 0, most = 0, anchors = 0, plain = 0; const kinds: Record<string, number> = {};
    for (let seed = 1; seed <= games; seed++) {
      asked.load();
      const got = new Map<string, Q>();
      runGame({ game: 'whoknew', players: n, seed: seed * 31 + n,
        setup: (room, ps) => { const r = new Rng(seed); for (const p of ps) { if (filled) room.profiles.set(p.id, botProfile(r as never, 1992)); else room.profiles.delete(p.id); } },
        inspect: ({ room }) => { for (const q of (room.game as any)?.questions ?? []) got.set(q.key, q); } });
      const qs = [...got.values()], age = qs.filter(looksLikeAge);
      all += qs.length; most = Math.max(most, age.length);
      if (age.some(anchored)) anchors++;
      if (age.some((q) => !anchored(q))) plain++;
      for (const q of qs) { const k = q.category === 'opinion' ? 'vote' : natureOfQ(q as never); kinds[k] = (kinds[k] ?? 0) + 1; }
    }
    console.log(`${String(n).padStart(2)} players: ${per(all)} questions = ${per(kinds.fact)} facts + ${per(kinds.taste)} tastes + ${per(kinds.whatIf)} what-ifs + ${per(kinds.vote)} votes | age: ${plain}/${games} games had a plain one, ${anchors}/${games} an event or celebrity one, most in a game ${most}`);
  }
}
// One group playing night after night, then a second group on the same computer.
asked.load();
const all = new Map<string, number>(); let first = 0;
const keep = new Map<string, Set<string>>();
for (let night = 1; night <= 60; night++) {
  let ids: string[] = [];
  runGame({ game: 'whoknew', players: 5, seed: night, setup: (room, ps) => { room.used = keep; for (const p of ps) room.profiles.delete(p.id); }, inspect: ({ room }) => { ids = [...((room.game as any)?.askedBank ?? [])]; } });
  for (const id of ids) { if (all.has(id) && !first) first = night; all.set(id, (all.get(id) ?? 0) + 1); }
}
console.log(`\nOne group: ${all.size} different questions about themselves over 60 games; the first repeat came in game ${first || 'none'}.`);
asked.load(); const a = new Set<string>(), b = new Set<string>();
for (const [into, seed] of [[a, 1], [a, 2], [a, 3], [b, 4], [b, 5], [b, 6]] as const) runGame({ game: 'whoknew', players: 5, seed, setup: (room, ps) => { for (const p of ps) room.profiles.delete(p.id); }, inspect: ({ room }) => { for (const id of (room.game as any)?.askedBank ?? []) into.add(id); } });
console.log(`Three games each by two strangers' groups: ${a.size} and ${b.size} questions, ${[...a].filter((x) => b.has(x)).length} in common.`);
