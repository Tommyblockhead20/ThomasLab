// Who Knew? background profile (filled in the lobby). Everything else is asked during the game from
// the question bank (whoknew-bank.ts). Shared so the phone form and the server validator agree.
// Every question is optional. Locations are chosen from a city list (never free text or addresses).

export type ProfileFieldKind = 'number' | 'place' | 'choice' | 'text' | 'date' | 'height';

export interface ProfileField {
  key: string;
  kind: ProfileFieldKind;
  /** Asked on the phone. */
  ask: string;
  /** Used in trivia text: "{name} has {value} {noun}". */
  noun?: string;
  min?: number;
  max?: number;
  options?: string[];
  placeholder?: string;
  group: 'basics' | 'places';
}

export const PROFILE_FIELDS: ProfileField[] = [
  // One birthday picker: month and day, plus an optional year (stored as birthYear, used for age questions, never shown on the TV).
  { key: 'birthday', kind: 'date', ask: 'Your birthday (year optional)', group: 'basics' },
  { key: 'height', kind: 'height', ask: 'How tall are you?', group: 'basics' },
  { key: 'birthplace', kind: 'place', ask: 'Where were you born? (nearest city)', group: 'places' },
  { key: 'home', kind: 'place', ask: 'Where do you live now? (nearest city)', group: 'places' },
  { key: 'farthest', kind: 'place', ask: 'The farthest place you have ever been (nearest city)', group: 'places' },
];

export const PROFILE_FIELD_BY_KEY = Object.fromEntries(PROFILE_FIELDS.map((f) => [f.key, f]));
