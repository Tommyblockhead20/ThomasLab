import { parts, type Part } from './sim';
import { Rng } from '../rng';

// Same blueprint on both crews. Independent of slot so a half-finished operation
// survives a departure or a slow link. Order serials change the fastener pattern.
export function blueprint(key: string, round: number, steps = 3) {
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
      /** Sections that come ready-shaped. */
      given: 3 - steps,
      ordered: true,
      title: 'Turn to profile',
      verb: 'Turn wood',
    };
  const marks = new Rng(seed).sample(
    // The Bender's first setting is flat, so a sheet is never asked to bend that much.
    Array.from({ length: size }, (_, i) => i + 1).slice(machine === 'Bender' ? 1 : 0),
    saw ? Math.min(2, steps) : steps,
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
    title: fit ? (steps > 1 ? 'Tighten in order' : 'Tighten it') : saw ? (steps > 1 ? 'Mark both cuts' : 'Mark the cut') : sewing ? (steps > 1 ? 'Stitch in order' : 'Stitch it') : steps > 1 ? 'Set the tool pins' : 'Set the tool pin',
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

export function checkWork(key: string, round: number, work: unknown, steps = 3) {
  const pattern = blueprint(key, round, steps);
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
