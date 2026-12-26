// Imperial by default, metric if the host says so (Settings, Units). Real values are kept in one unit and only turned into the other
// to be shown. Things everyone measures in metric stay as they are either way: race lengths, Botched's courses, lab temperatures.
import type { GlobalSettings } from './types';

export type Units = NonNullable<GlobalSettings['units']>;
export const metric = (u: Units | undefined): boolean => u === 'metric';

/** To so many significant figures, but never rougher than a whole number. */
export const sig = (v: number, figures: number) => { const r = +v.toPrecision(figures); return Math.abs(v) >= 10 ** figures ? Math.round(r) : r; };
const say = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 });

export const KM_PER_MILE = 1.609344;
/** A distance in miles, as "1,265 miles" or "2,036 km". */
export const far = (miles: number, u: Units | undefined) => (metric(u) ? `${say(Math.round(miles * KM_PER_MILE))} km` : `${say(Math.round(miles))} miles`);
/** Someone's height, kept in centimeters: 5′9″ or 175 cm. */
export const tall = (cm: number, u: Units | undefined) => {
  if (metric(u)) return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}′${inches % 12}″`;
};
/** A length or height in meters, for things from a statuette to a tower. */
export const length = (m: number, u: Units | undefined) => {
  if (metric(u)) return m < 1 ? `${Math.round(m * 100)} cm` : `${say(m)} m`;
  const ft = m / 0.3048;
  return ft < 3 ? `${say(ft * 12 < 10 ? sig(ft * 12, 2) : Math.round(ft * 12))} in` : `${say(ft < 10 ? sig(ft, 2) : Math.round(ft))} ft`;
};
/** A weight in grams, from a gland to a whale. */
export const weight = (g: number, u: Units | undefined) => {
  if (metric(u)) return g >= 1e6 ? `${say(g / 1e6)} tonnes` : g >= 1000 ? `${say(g / 1000)} kg` : `${say(g)} g`;
  const oz = g / 28.349523, lb = oz / 16;
  return oz < 15.95 ? `${say(sig(oz, 2))} oz` : lb < 2000 ? `${say(lb < 10 ? sig(lb, 2) : lb < 1000 ? Math.round(lb) : sig(lb, 3))} lb` : `${say(sig(lb / 2000, 2))} tons`;
};
