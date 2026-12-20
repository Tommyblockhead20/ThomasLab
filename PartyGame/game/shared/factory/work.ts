import { parts, type Part } from './sim';
import { Rng } from '../rng';

// Same blueprint on both crews. Independent of slot so a half-finished operation
// survives a departure or a slow link. Order serials change the fastener pattern.
export function blueprint(key: string, round: number) {
  const fit = key.startsWith('build:');
  if (!fit && !key.startsWith('make:')) return null;
  const machine = fit ? null : parts[key.slice(5) as Part]?.machine;
  const saw = machine === 'Saw';
  const size = fit ? 4 : saw ? 5 : 6;
  let seed = round;
  for (const c of key) seed = Math.imul(seed, 31) + c.charCodeAt(0);
  if (machine === 'Lathe')
    return {
      size: 3,
      marks: key === 'make:boiler' ? [3, 3, 1] : [2, 3, 2],
      ordered: true,
      title: 'Turn to profile',
      verb: 'Turn wood',
    };
  const marks = new Rng(seed).sample(
    Array.from({ length: size }, (_, i) => i + 1),
    saw ? 2 : 3,
  );
  if (machine === 'Bender')
    return { size, marks, ordered: true, title: 'Follow the bend sequence', verb: 'Bend metal' };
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
    (!pattern.ordered && new Set(work).size !== work.length) ||
    (pattern.size === 4 && new Set(work).size !== work.length) ||
    !/^[1-6]+$/.test(work) ||
    [...work].some((x) => Number(x) > pattern.size)
  )
    return 'invalid';
  return (pattern.ordered ? work : [...work].sort().join('')) === pattern.marks.join('') ? 'ok' : 'mistake';
}
