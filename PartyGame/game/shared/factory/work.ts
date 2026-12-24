import { parts, type Part } from './sim';
import { Rng } from '../rng';

// Same blueprint on both crews. Independent of slot so a half-finished operation
// survives a departure or a slow link. Order serials change the fastener pattern.
export function blueprint(key: string, round: number, starter = false) {
  if (key.startsWith('run:')) key = 'make:' + key.split(':')[2];
  const fit = key.startsWith('build:');
  if (!fit && !key.startsWith('make:')) return null;
  if (!fit) key = key.split(':', 2).join(':');
  const machine = fit ? null : parts[key.slice(5) as Part]?.machine;
  const saw = machine === 'Saw';
  const size = fit ? 4 : saw ? 5 : 6;
  let seed = round;
  for (const c of key) seed = Math.imul(seed, 31) + c.charCodeAt(0);
  if (machine === 'Lathe')
    return {
      size: 3,
      marks: key === 'make:boiler' ? [3, 3, 1] : key === 'make:blank' ? [2, 2, 1] : [2, 3, 2],
      ordered: true,
      title: 'Turn to profile',
      verb: 'Turn wood',
    };
  const marks = new Rng(seed).sample(
    Array.from({ length: size }, (_, i) => i + 1),
    saw || starter ? 2 : 3,
  );
  if (machine === 'Bender')
    return { size, marks, ordered: true, bender: true, title: 'Follow the bend sequence', verb: 'Bend metal' };
  const sewing = machine === 'Sewing';
  if (!fit && !sewing) marks.sort();
  return {
    size,
    marks,
    ordered: fit || sewing,
    lever: machine === 'Press' || machine === 'Molder',
    bender: false,
    title: fit ? 'Tighten in order' : saw ? 'Mark both cuts' : sewing ? 'Stitch in order' : 'Set the tool pins',
    verb: fit
      ? 'Fasten'
      : saw
        ? 'Cut timber'
        : machine === 'Molder'
          ? 'Close mold'
          : machine === 'Sewing'
            ? 'Stitch'
            : 'Stamp metal',
  };
}

export function checkWork(key: string, round: number, work: unknown, starter = false) {
  const pattern = blueprint(key, round, starter);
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
