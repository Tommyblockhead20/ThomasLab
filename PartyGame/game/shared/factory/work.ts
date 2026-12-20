import { Rng } from '../rng';

// Same blueprint on both crews. Independent of slot so a half-finished operation
// survives a departure or a slow link. Order serials change the fastener pattern.
export function blueprint(key: string, round: number) {
  const fit = key.startsWith('fit:');
  if (!fit && !key.startsWith('make:')) return null;
  const saw = key === 'make:chassis';
  const size = fit ? 4 : saw ? 5 : 6;
  let seed = round;
  for (const c of key) seed = Math.imul(seed, 31) + c.charCodeAt(0);
  const marks = new Rng(seed).sample(
    Array.from({ length: size }, (_, i) => i + 1),
    saw ? 2 : 3,
  );
  if (!fit) marks.sort();
  return {
    size,
    marks,
    ordered: fit,
    title: fit ? 'Tighten in order' : saw ? 'Mark both cuts' : 'Set the press pins',
    verb: fit ? 'Fasten' : saw ? 'Cut timber' : 'Stamp metal',
  };
}

export function checkWork(key: string, round: number, work: unknown) {
  const pattern = blueprint(key, round);
  if (!pattern) return work === undefined ? 'ok' : 'invalid';
  if (
    typeof work !== 'string' ||
    work.length !== pattern.marks.length ||
    new Set(work).size !== work.length ||
    !/^[1-6]+$/.test(work) ||
    [...work].some((x) => Number(x) > pattern.size)
  )
    return 'invalid';
  return (pattern.ordered ? work : [...work].sort().join('')) === pattern.marks.join('') ? 'ok' : 'mistake';
}
