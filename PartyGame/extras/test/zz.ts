import { THEMES, notesOf, pitch } from '../../game/src/music';
for (const [id, t] of Object.entries(THEMES)) {
  let strong = 0, fits = 0; const bad: string[] = [];
  t.tune.forEach((bar, b) => {
    const ch = [0, 2, 4, ...(t.seventh ? [6] : [])].map(k => ((pitch(t, t.chords[b] + k) % 12) + 12) % 12);
    for (const [at, s, n] of notesOf(bar)) { const pc = ((pitch(t, s) % 12) + 12) % 12, on = ch.includes(pc); if (at === 0 || at === t.beats / 2) { strong++; if (on) fits++; }
      if (n >= 2 && !on && ch.some(c => (pc - c + 12) % 12 === 1)) bad.push(`bar${b + 1}(chord ${t.chords[b]}) step ${s}@${at}`); }
  });
  console.log(id, Math.round(100 * fits / strong) + '%', bad.join('; '));
}
process.exit(0);
