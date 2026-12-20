import { PROFILE_FIELDS } from '../../shared/profile';
import { cleanText } from '../../shared/text';
import { allPlaces, placeById, type Place } from '../places';

export type ProfileValue = number | string | Place | { m: number; d: number };
/** One player's answers. Missing keys were skipped. Held only in memory and deleted with the room. */
export type Profile = Record<string, ProfileValue>;

const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const YEAR_MIN = 1920;
export const YEAR_MAX = 2022;

/** Validates a (partial) profile submission and merges it over the previous answers. `null` clears a field. */
export function cleanProfile(input: unknown, prev: Profile = {}): Profile {
  const out: Profile = { ...prev };
  if (!input || typeof input !== 'object') return out;
  const src = input as Record<string, unknown>;
  for (const f of PROFILE_FIELDS) {
    if (!(f.key in src)) continue;
    const v = src[f.key];
    delete out[f.key];
    if (f.kind === 'date') delete out.birthYear;
    if (v === null || v === '' || v === undefined) continue;
    switch (f.kind) {
      case 'number': {
        const n = Number(v);
        if (Number.isFinite(n) && n >= (f.min ?? 0) && n <= (f.max ?? 1e6)) out[f.key] = Math.round(n * 10) / 10;
        break;
      }
      case 'height': {
        const n = Number(v); // centimetres
        if (Number.isFinite(n) && n >= 90 && n <= 250) out[f.key] = Math.round(n);
        break;
      }
      case 'date': {
        const o = v as { m?: unknown; d?: unknown };
        const m = Number(o?.m),
          d = Number(o?.d);
        if (Number.isInteger(m) && m >= 1 && m <= 12 && Number.isInteger(d) && d >= 1 && d <= DAYS[m - 1]) out[f.key] = { m, d };
        const y = Number((o as { y?: unknown })?.y);
        if (Number.isInteger(y) && y >= YEAR_MIN && y <= YEAR_MAX) out.birthYear = y;
        break;
      }
      case 'place': {
        const p = placeById(v);
        if (p) out[f.key] = p;
        break;
      }
      case 'choice':
        if (typeof v === 'string' && f.options!.includes(v)) out[f.key] = v;
        break;
      case 'text': {
        const t = cleanText(v, 40);
        if (t) out[f.key] = t;
        break;
      }
    }
  }
  return out;
}

/** What the phone sees of its own profile (to edit it). */
export function profileForEditing(p: Profile | undefined) {
  if (!p) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(p)) out[k] = v && typeof v === 'object' && 'label' in v ? { id: v.id, label: v.label } : v;
  // the phone edits the year inside the birthday picker
  if (typeof p.birthYear === 'number') out.birthday = { ...((out.birthday as object) ?? {}), y: p.birthYear };
  delete out.birthYear;
  return out;
}

/** A full random lobby profile for a developer bot, so bot games exercise every profile-based question. Birth years cluster like a real friend group. */
export function botProfile(r: { int(n: number): number; pick<T>(a: T[]): T }, baseYear: number): Profile {
  const places = allPlaces();
  return cleanProfile({
    birthday: { m: 1 + r.int(12), d: 1 + r.int(28), y: Math.min(YEAR_MAX, baseYear + r.int(9)) },
    height: 152 + r.int(40),
    birthplace: r.pick(places).id,
    home: r.pick(places).id,
    farthest: r.pick(places).id,
  });
}
