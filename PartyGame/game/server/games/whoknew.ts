// Who Knew? — trivia about the people in the room.
//
// Flow: intro → opening questionnaire (everyone answers the same handful of quick questions about
// themselves on their phone) → round 1 → scores → a few more questions → round 2 → scores → a few
// more → round 3 → one finale, a different one each game (3+ players): see whoknew-specials.ts, or shared/whoknew-bets.ts for the bets → results.
//
// Questions come from two places: background facts from the lobby profile (birthday, birth year, height,
// cities) and the in-game question bank (shared/whoknew-bank.ts), turned into trivia by many formats in
// whoknew-bankgen.ts. Later rounds unlock tailored questions: about the room's shared city, its
// generation, and older-vs-younger match-ups.
//
// Scoring: 100 for a correct pick, partial credit for rankings,
// matching and multi-selects, accuracy-based credit (plus a closest-guess bonus) for numbers. Opinion
// questions pay whoever agreed with the room.
import { adultOk, adultOnly, type Rating } from '../../shared/types';
import { Rng } from '../../shared/rng';
import { andList } from '../../shared/text';
import { BANK, BANK_BY_ID, natureOf, type Nature, bankForPhone, bankKey, fillCity, generationOf, NA, SKIP, type BankQ, type Generation } from '../../shared/whoknew-bank';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { BaseGame, GameError, leaders, type GameContext, type GameModule } from '../framework/game';
import { seen } from '../seen';
import { botDumb, botGood, botSkill, botSpread } from '../framework/bots';
import { LANDMARKS, miles, type Place } from '../places';
import { far as milesText, KM_PER_MILE, metric, tall as height, type Units } from '../../shared/units';
import { BANK_GENERATORS, botBankAnswer, cleanBankAnswer, fmtNum, formatsFor, hasBankAnswer, opt, rawAnswer } from './whoknew-bankgen';
import { OPINIONS } from './whoknew-content';
import { makeBets } from './whoknew-bets';
import { anonymous } from '../framework/playtest';
import { makeFinale } from './whoknew-finales';
import { FINALES, READY, type FinaleId, type Host, type Special } from './whoknew-specials';
import { BETS, makeSlots, settle, stakeLimit, winningSlot, type Bet, type Settled, type Slot } from '../../shared/whoknew-bets';
import type { Profile } from './whoknew-profile';

// ---------- question model ----------
type Input = 'pick' | 'rank' | 'number' | 'match' | 'multi';
export type Category = 'head2head' | 'group' | 'ranking' | 'estimate' | 'math' | 'match' | 'opinion' | 'predict' | 'oddone' | 'majority' | 'select' | 'shared' | 'fibs' | 'facts' | 'overunder' | 'gengap';

export interface Opt {
  value: string;
  label: string;
  player?: string;
}
interface MapPoint {
  label: string;
  lat: number;
  lon: number;
  player?: string;
}
export interface Question {
  key: string;
  category: Category;
  input: Input;
  text: string;
  /** The bank question it came from, as players were asked it (shown small on the TV). */
  sub?: string;
  /** The fact it is built on, so the same one isn't reused (defaults to one read from the key). */
  topic?: string;
  /** Extra facts this question uses (fibs show three; a full birthday counts as month+day and year). */
  topics?: string[];
  /** 0..1: how fun the format tends to be; used when choosing. */
  quality?: number;
  /** Players the question is about (they know part of the answer). */
  about: string[];
  /** Spotlight: the one player it's about sits out and guesses how many others get it right. */
  brake?: string;
  /** Small-group question: only about the players in `about` (2-3 of them). */
  subset?: boolean;
  /** Expected head start per player, in questions' worth (+ = advantage). Defaults to EDGE[category] for each player in about. */
  edge?: Record<string, number>;
  options?: Opt[];
  /** multi: exactly this many must be picked. */
  pickCount?: number;
  /** Matching: people on the left, answers on the right. */
  left?: Opt[];
  right?: Opt[];
  /** pick/multi: correct values; rank: the correct order; match: left value → right value. Null for opinion (decided by votes). */
  correct: string[] | Record<string, string> | number | null;
  unit?: string;
  min?: number;
  max?: number;
  /** Number scoring: 'log' (ratios matter) or a linear tolerance (answers this far off score 0). */
  scale?: 'log' | number;
  /** Exact-or-close scoring for small counts (off by one = half). */
  exactish?: boolean;
  fact: string;
  map?: { points: MapPoint[]; lines?: [number, number][] };
  chart?: { label: string; value: number; display: string; player?: string; hit?: boolean }[];
  /** For opinion questions: can't vote for yourself. */
  noSelf?: boolean;
  botGuess?: [number, number];
}

export interface Person {
  id: string;
  name: string;
  p: Profile;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const fmtDate = (d: { m: number; d: number }) => `${MONTHS[d.m - 1]} ${d.d}`;
const place = (v: unknown) => v as Place;
const describePlace = (p: Place) => p.label;

function ageYears(p: Profile, today: Date): number | null {
  const y = p.birthYear as number | undefined;
  if (typeof y !== 'number') return null;
  const b = p.birthday as { m: number; d: number } | undefined;
  let age = today.getFullYear() - y;
  if (b && (today.getMonth() + 1 < b.m || (today.getMonth() + 1 === b.m && today.getDate() < b.d))) age--;
  return age;
}
/** Sortable birth moment (smaller = older). */
function birthKey(p: Profile): number | null {
  const y = p.birthYear as number | undefined;
  if (typeof y !== 'number') return null;
  const b = p.birthday as { m: number; d: number } | undefined;
  return y * 10000 + (b ? b.m * 100 + b.d : 701);
}
function daysUntil(b: { m: number; d: number }, today: Date): number {
  const y = today.getFullYear();
  const t0 = Date.UTC(y, today.getMonth(), today.getDate());
  let next = Date.UTC(y, b.m - 1, b.d);
  if (next < t0) next = Date.UTC(y + 1, b.m - 1, b.d);
  return Math.round((next - t0) / 86400000);
}

// ---------- generators ----------
export interface Gen {
  rng: Rng;
  people: Person[];
  today: Date;
  rating: Rating;
  /** Imperial when left out. */
  units?: Units;
  /** Bank questions usable as trivia right now. */
  bank: BankQ[];
  /** The room's shared city, when most players live in one. */
  city: string | null;
  /** 1-based round number. */
  round: number;
}
type Generator = (g: Gen) => Question | null;

/** Well-known heights in cm, for "who is closest in height to…". Only ones inside the room's range (±6 cm) are asked. */
const FAMOUS_HEIGHTS: [string, number][] = [
  ['Simone Biles', 142], ['Danny DeVito', 147], ['Kevin Hart', 157], ['Lady Gaga', 155], ['Ariana Grande', 153], ['Selena Gomez', 165], ['Beyoncé', 169],
  ['Tom Cruise', 170], ['Lionel Messi', 170], ['Tom Holland', 173], ['Zendaya', 178], ['Taylor Swift', 180], ['Brad Pitt', 180], ['Harry Styles', 183],
  ['Barack Obama', 185], ['Keanu Reeves', 186], ['Chris Hemsworth', 190], ['Abraham Lincoln', 193], ['Usain Bolt', 195], ['Dwayne Johnson', 196],
  ['Michael Jordan', 198], ['LeBron James', 206], ['Shaquille O’Neal', 216],
  // characters (official or long-standing published heights)
  ['Princess Leia', 150], ['Wolverine', 160], ['C-3PO', 167], ['Luke Skywalker', 172], ['Spider-Man', 178], ['Wonder Woman', 183],
  ['Batman', 188], ['Captain America', 188], ['Superman', 191], ['Darth Vader', 203],
];
/** Tailored "born closest to" anchors. Only ones inside the room's birth years (±2) are asked as full dates. */
const TAILOR_EVENTS: [string, string][] = [
  ['1957-10-04','Sputnik’s launch'],['1961-04-12','the first person in space'],['1963-11-22','the JFK assassination'],['1964-02-09','the Beatles on Ed Sullivan'],
  ['1969-07-20','the Moon landing'],['1969-08-15','Woodstock'],['1974-08-09','Nixon’s resignation'],['1976-07-04','the US Bicentennial'],['1977-05-25','Star Wars’ release'],
  ['1980-05-22','Pac-Man’s release'],['1981-08-01','MTV’s launch'],['1982-06-11','E.T.’s release'],['1984-01-24','the first Macintosh'],['1985-07-13','Live Aid'],
  ['1985-09-13','Super Mario Bros.’ release'],['1986-01-28','the Challenger disaster'],['1989-04-21','the Game Boy’s release'],['1989-11-09','the fall of the Berlin Wall'],
  ['1991-08-06','the first website going public'],['1993-06-11','Jurassic Park’s release'],['1994-09-22','the Friends premiere'],['1995-08-24','Windows 95’s release'],
  ['1996-07-05','Dolly the sheep’s birth'],['1997-06-26','the first Harry Potter book'],['1997-08-31','Princess Diana’s death'],['1997-12-19','Titanic’s release'],
  ['1998-09-04','Google’s founding'],['1999-03-31','The Matrix’s release'],['2000-01-01','the year 2000 arriving'],['2001-09-11','9/11'],['2001-10-23','the iPod’s announcement'],
  ['2004-02-04','Facebook’s launch'],['2005-04-23','the first YouTube video'],['2006-03-21','the first tweet'],['2007-01-09','the iPhone’s announcement'],
  ['2008-11-04','Obama’s election'],['2009-12-18','Avatar’s release'],['2010-04-03','the iPad’s release'],['2011-11-18','Minecraft’s full release'],
  ['2012-12-21','the Mayan “end of the world”'],['2016-07-06','Pokémon Go’s release'],
];
const TAILOR_CELEBS: [string, string][] = [
  ['1989-12-13','Taylor Swift'],['1981-09-04','Beyoncé'],['1958-08-29','Michael Jackson'],['1935-01-08','Elvis Presley'],['1958-08-16','Madonna'],['1961-08-04','Barack Obama'],
  ['1954-01-29','Oprah Winfrey'],['1956-07-09','Tom Hanks'],['1946-01-19','Dolly Parton'],['1942-06-18','Paul McCartney'],['1986-03-28','Lady Gaga'],['1988-02-20','Rihanna'],
  ['1994-03-01','Justin Bieber'],['2001-12-18','Billie Eilish'],['1996-09-01','Zendaya'],['1993-06-26','Ariana Grande'],['1992-07-22','Selena Gomez'],['1986-10-24','Drake'],
  ['1974-11-11','Leonardo DiCaprio'],['1963-12-18','Brad Pitt'],['1969-02-11','Jennifer Aniston'],['1968-09-25','Will Smith'],['1964-09-02','Keanu Reeves'],
  ['1984-12-30','LeBron James'],['1981-09-26','Serena Williams'],['1963-02-17','Michael Jordan'],['1977-08-03','Tom Brady'],['1997-03-14','Simone Biles'],
  ['2003-02-20','Olivia Rodrigo'],['1994-02-01','Harry Styles'],['1971-10-20','Snoop Dogg'],['1969-07-24','Jennifer Lopez'],['1955-02-24','Steve Jobs'],
  ['1955-10-28','Bill Gates'],['1949-06-22','Meryl Streep'],['1949-09-23','Bruce Springsteen'],['1946-05-20','Cher'],['1977-02-02','Shakira'],['1991-02-17','Ed Sheeran'],
  ['1996-06-01','Tom Holland'],['1995-12-27','Timothée Chalamet'],['1980-10-21','Kim Kardashian'],['1998-05-07','MrBeast'],
];
const has = (g: Gen, key: string) => g.people.filter((x) => x.p[key] !== undefined && x.p[key] !== null);
const pair = (g: Gen, list: Person[]) => (list.length >= 2 ? g.rng.sample(list, 2) : null);
const numOf = (x: Person, key: string) => x.p[key] as number;

/** Dates everyone knows, for "ignoring the year, whose birthday is closest to …". [month, day, name] */
const HOLIDAYS: [number, number, string][] = [
  [1, 1, 'New Year’s Day'], [2, 2, 'Groundhog Day'], [2, 14, 'Valentine’s Day'], [3, 15, 'the Ides of March'],
  [3, 17, 'St. Patrick’s Day'], [4, 1, 'April Fools’ Day'], [5, 5, 'Cinco de Mayo'], [6, 21, 'the first day of summer'],
  [7, 4, 'the Fourth of July'], [10, 31, 'Halloween'], [11, 11, 'Veterans Day'], [12, 24, 'Christmas Eve'],
  [12, 25, 'Christmas'], [12, 31, 'New Year’s Eve'], [9, 22, 'the first day of fall'], [3, 14, 'Pi Day'],
];

/** Questions built from the lobby profile (birthday, birth year, height, cities). */
const PROFILE_GENERATORS: { cat: Category; weight: number; quality?: number; make: Generator }[] = [
  // ---- head to head ----
  {
    cat: 'head2head',
    weight: 2,
    make: (g) => {
      const two = pair(g, has(g, 'height'));
      if (!two) return null;
      const [a, b] = two;
      const ha = numOf(a, 'height'),
        hb = numOf(b, 'height');
      if (Math.abs(ha - hb) < 2) return null;
      const tall = ha > hb ? a : b;
      return {
        key: `h2h-height-${[a.id, b.id].sort()}`,
        category: 'head2head',
        input: 'pick',
        text: `Who is taller: ${a.name} or ${b.name}? (No standing up to check!)`,
        about: [a.id, b.id],
        options: [opt(a), opt(b)],
        correct: [tall.id],
        fact: `${a.name} is ${height(ha, g.units)} and ${b.name} is ${height(hb, g.units)}.`,
        chart: [a, b].map((x) => ({ label: x.name, value: numOf(x, 'height'), display: height(numOf(x, 'height'), g.units), player: x.id, hit: x === tall })),
      };
    },
  },
  {
    cat: 'head2head',
    weight: 2,
    make: (g) => {
      const list = g.people.filter((x) => birthKey(x.p) !== null);
      const two = pair(g, list);
      if (!two) return null;
      const [a, b] = two;
      const ka = birthKey(a.p)!,
        kb = birthKey(b.p)!;
      if (ka === kb || (Math.floor(ka / 10000) === Math.floor(kb / 10000) && (!a.p.birthday || !b.p.birthday))) return null;
      const older = ka < kb ? a : b;
      return {
        key: `h2h-age-${[a.id, b.id].sort()}`,
        category: 'head2head',
        input: 'pick',
        text: `Who is older: ${a.name} or ${b.name}?`,
        about: [a.id, b.id],
        options: [opt(a), opt(b)],
        correct: [older.id],
        fact: `${older.name} is older${Math.floor(ka / 10000) === Math.floor(kb / 10000) ? ' (same year, earlier birthday)' : ''}.`,
      };
    },
  },
  {
    cat: 'head2head',
    weight: 2,
    make: (g) => {
      const two = pair(g, has(g, 'birthplace'));
      if (!two) return null;
      const [a, b] = two;
      const lm = g.rng.pick(LANDMARKS);
      const da = miles(place(a.p.birthplace), lm),
        db = miles(place(b.p.birthplace), lm);
      if (Math.abs(da - db) < Math.max(40, 0.12 * Math.max(da, db))) return null;
      const near = da < db ? a : b;
      return {
        key: `h2h-born-${lm.name}-${[a.id, b.id].sort()}`,
        category: 'head2head',
        input: 'pick',
        text: `Who was born closer to ${lm.name}: ${a.name} or ${b.name}?`,
        about: [a.id, b.id],
        options: [opt(a), opt(b)],
        correct: [near.id],
        fact: `${a.name} was born in ${describePlace(place(a.p.birthplace))}, ${milesText(da, g.units)} away. ${b.name} was born in ${describePlace(place(b.p.birthplace))}, ${milesText(db, g.units)} away.`,
        map: {
          points: [
            { label: lm.name.replace(/^the /, ''), lat: lm.lat, lon: lm.lon },
            { label: a.name, lat: place(a.p.birthplace).lat, lon: place(a.p.birthplace).lon, player: a.id },
            { label: b.name, lat: place(b.p.birthplace).lat, lon: place(b.p.birthplace).lon, player: b.id },
          ],
          lines: [
            [0, 1],
            [0, 2],
          ],
        },
      };
    },
  },
  {
    cat: 'head2head',
    weight: 2,
    make: (g) => {
      const list = g.people.filter((x) => x.p.birthplace && x.p.home);
      const two = pair(g, list);
      if (!two) return null;
      const [a, b] = two;
      const da = miles(place(a.p.birthplace), place(a.p.home)),
        db = miles(place(b.p.birthplace), place(b.p.home));
      if (Math.abs(da - db) < Math.max(30, 0.15 * Math.max(da, db))) return null;
      const far = da > db ? a : b;
      return {
        key: `h2h-moved-${[a.id, b.id].sort()}`,
        category: 'head2head',
        input: 'pick',
        text: `Who lives farther from where they were born: ${a.name} or ${b.name}?`,
        about: [a.id, b.id],
        options: [opt(a), opt(b)],
        correct: [far.id],
        fact: `${a.name}: ${place(a.p.birthplace).short} → ${place(a.p.home).short}, ${milesText(da, g.units)}. ${b.name}: ${place(b.p.birthplace).short} → ${place(b.p.home).short}, ${milesText(db, g.units)}.`,
        map: {
          points: [
            { label: `${a.name} (born)`, lat: place(a.p.birthplace).lat, lon: place(a.p.birthplace).lon, player: a.id },
            { label: `${a.name} (now)`, lat: place(a.p.home).lat, lon: place(a.p.home).lon, player: a.id },
            { label: `${b.name} (born)`, lat: place(b.p.birthplace).lat, lon: place(b.p.birthplace).lon, player: b.id },
            { label: `${b.name} (now)`, lat: place(b.p.home).lat, lon: place(b.p.home).lon, player: b.id },
          ],
          lines: [
            [0, 1],
            [2, 3],
          ],
        },
      };
    },
  },
  {
    cat: 'head2head',
    weight: 1,
    make: (g) => {
      const list = g.people.filter((x) => x.p.home && x.p.farthest);
      const two = pair(g, list);
      if (!two) return null;
      const [a, b] = two;
      const da = miles(place(a.p.home), place(a.p.farthest)),
        db = miles(place(b.p.home), place(b.p.farthest));
      if (Math.abs(da - db) < Math.max(50, 0.15 * Math.max(da, db))) return null;
      const far = da > db ? a : b;
      return {
        key: `h2h-far-${[a.id, b.id].sort()}`,
        category: 'head2head',
        input: 'pick',
        text: `Who has been farther from home: ${a.name} or ${b.name}?`,
        about: [a.id, b.id],
        options: [opt(a), opt(b)],
        correct: [far.id],
        fact: `${a.name} has been to ${place(a.p.farthest).label} (${milesText(da, g.units)}). ${b.name} has been to ${place(b.p.farthest).label} (${milesText(db, g.units)}).`,
        map: {
          points: [
            { label: `${a.name}'s home`, lat: place(a.p.home).lat, lon: place(a.p.home).lon, player: a.id },
            { label: place(a.p.farthest).short, lat: place(a.p.farthest).lat, lon: place(a.p.farthest).lon, player: a.id },
            { label: `${b.name}'s home`, lat: place(b.p.home).lat, lon: place(b.p.home).lon, player: b.id },
            { label: place(b.p.farthest).short, lat: place(b.p.farthest).lat, lon: place(b.p.farthest).lon, player: b.id },
          ],
          lines: [
            [0, 1],
            [2, 3],
          ],
        },
      };
    },
  },
  // ---- tailored to the room's birth years: events and famous birthdays ----
  {
    cat: 'group',
    weight: 3,
    make: (g) => {
      if (g.round < 2) return null;
      const list = has(g, 'birthday').filter((x) => typeof x.p.birthYear === 'number');
      if (list.length < 3) return null;
      const dob = (x: (typeof list)[number]) => { const b = x.p.birthday as { m: number; d: number }; return Date.UTC(x.p.birthYear as number, b.m - 1, b.d); };
      const years = list.map((x) => x.p.birthYear as number);
      const lo = Math.min(...years) - 2, hi = Math.max(...years) + 2;
      const inRange = (s: string) => { const y = +s.slice(0, 4); return y >= lo && y <= hi; };
      const parse = (s: string) => ({ y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) });
      const pool = [
        ...TAILOR_EVENTS.filter(([d]) => inRange(d)).map(([d, name]) => ({ d, name, text: `Counting the year, not just the day: who was born closest to ${name}`, kind: 'event' })),
        ...TAILOR_CELEBS.filter(([d]) => inRange(d)).map(([d, name]) => ({ d, name: `${name} was born`, text: `Counting the year, not just the day: who was born closest to the day ${name.replace(/ was born$/, '')} was born`, kind: 'celeb' })),
      ];
      const fullDate = (s: string) => { const p = parse(s); return `${fmtDate(p)}, ${p.y}`; };
      let text: string, dist: number[], about: string, anchor: string, yearToo = true;
      if (pool.length && g.rng.chance(0.75)) {
        const e = g.rng.pick(pool);
        const p = parse(e.d);
        const t = Date.UTC(p.y, p.m - 1, p.d);
        dist = list.map((x) => Math.abs(dob(x) - t) / 86400000);
        // the date is the trivia part, so it is only shown on the reveal
        text = `${e.text}?`;
        about = e.d;
        anchor = e.kind === 'event' ? `${e.name[0].toUpperCase()}${e.name.slice(1)}: ${fullDate(e.d)}.` : `${e.name} on ${fullDate(e.d)}.`;
      } else {
        // Month and day only: a date everyone knows (few people know a celebrity's birthday, so those count the year).
        const [m, dd, name] = g.rng.pick(HOLIDAYS);
        const doy = (mm: number, d2: number) => Date.UTC(2001, mm - 1, d2) / 86400000;
        dist = list.map((x) => { const b = x.p.birthday as { m: number; d: number }; const k = Math.abs(doy(b.m, b.d) - doy(m, dd)); return Math.min(k, 365 - k); });
        text = `Ignoring the year, whose birthday is closest to ${name}?`;
        about = name;
        anchor = `${name[0].toUpperCase()}${name.slice(1)} is ${fmtDate({ m, d: dd })}.`;
        yearToo = false;
      }
      const best = Math.min(...dist);
      const win = list.filter((_, i) => dist[i] === best);
      if (win.length !== 1) return null;
      const shown = (x: (typeof list)[number]) => (yearToo ? `${fmtDate(x.p.birthday as { m: number; d: number })}, ${x.p.birthYear}` : fmtDate(x.p.birthday as { m: number; d: number }));
      return {
        key: `grp-tailor-${about}`,
        // It's built on their birthday answer, so it counts against that fact (and the birth year when it uses it).
        topic: 'bday-md',
        topics: yearToo ? ['bday-year'] : [],
        category: 'group',
        input: 'pick',
        text,
        about: [],
        options: list.map(opt),
        correct: [win[0].id],
        fact: `${anchor} ${win[0].name}: ${shown(win[0])}, ${Math.round(best)} day${Math.round(best) === 1 ? '' : 's'} off.`,
        chart: list.map((x, i) => ({ label: x.name, value: -dist[i], display: `${Math.round(dist[i])} days`, player: x.id, hit: x === win[0] })).sort((a, b) => b.value - a.value),
      };
    },
  },
  // ---- height vs. a famous height (slightly favored: more replayable than heights against each other) ----
  {
    cat: 'group',
    weight: 2,
    quality: 0.85,
    make: (g) => {
      const list = has(g, 'height');
      if (list.length < 3) return null;
      const hs = list.map((x) => numOf(x, 'height'));
      const lo = Math.min(...hs) - 6, hi = Math.max(...hs) + 6;
      const fits = FAMOUS_HEIGHTS.filter(([, cm]) => cm >= lo && cm <= hi);
      if (!fits.length) return null;
      const [name, cm] = g.rng.pick(fits);
      const d = hs.map((h) => Math.abs(h - cm));
      const best = Math.min(...d);
      const win = list.filter((_, i) => d[i] === best);
      if (win.length !== 1) return null;
      return {
        key: `grp-famh-${name}`,
        category: 'group',
        input: 'pick',
        text: `Who is closest in height to ${name}?`,
        about: [],
        options: list.map(opt),
        correct: [win[0].id],
        fact: `${name} is ${height(cm, g.units)}. ${win[0].name} is ${height(numOf(win[0], 'height'), g.units)}.`,
        chart: [...list.map((x) => ({ label: x.name, value: numOf(x, 'height'), display: height(numOf(x, 'height'), g.units), player: x.id, hit: x === win[0] })), { label: name, value: cm, display: height(cm, g.units), hit: false }].sort((a, b) => b.value - a.value),
      };
    },
  },
  // ---- cities: biggest birthplace, moved farthest, traveled farthest ----
  {
    cat: 'group',
    weight: 2,
    make: (g) => {
      const kind = g.rng.pick(['big', 'small', 'moved', 'trip'] as const);
      const key = kind === 'trip' ? 'farthest' : 'birthplace';
      const list = has(g, key).filter((x) => kind === 'big' || kind === 'small' || x.p.home);
      if (list.length < 3) return null;
      let vals: number[], text: string, show: (x: (typeof list)[number], v: number) => string;
      if (kind === 'big' || kind === 'small') {
        vals = list.map((x) => place(x.p.birthplace).pop);
        text = kind === 'big' ? 'Who was born in the biggest city?' : 'Who was born in the smallest town?';
        show = (x, v) => `${place(x.p.birthplace).label} (about ${Number(v.toPrecision(2)).toLocaleString("en-US")} people)`;
        if (kind === 'small') vals = vals.map((v) => -v);
      } else {
        vals = list.map((x) => miles(place(x.p[key]), place(x.p.home)));
        text = kind === 'moved' ? 'Who lives farthest from where they were born?' : 'Whose farthest trip took them farthest from home?';
        show = (_x, v) => milesText(v, g.units);
      }
      const best = Math.max(...vals);
      const win = list.filter((_, i) => vals[i] === best);
      if (win.length !== 1 || vals.filter((v) => v === best).length !== 1) return null;
      const disp = (i: number) => show(list[i], Math.abs(vals[i]));
      return {
        key: `grp-city-${kind}`,
        topic: kind === 'trip' ? 'farthest' : 'birthplace',
        topics: kind === 'moved' || kind === 'trip' ? ['home'] : [],
        category: 'group',
        input: 'pick',
        text,
        about: [],
        options: list.map(opt),
        correct: [win[0].id],
        fact: `${win[0].name}: ${disp(list.indexOf(win[0]))}.`,
        chart: list.map((x, i) => ({ label: x.name, value: vals[i], display: disp(i), player: x.id, hit: x === win[0] })).sort((a, b) => b.value - a.value),
      };
    },
  },
  // ---- the whole room ----
  {
    cat: 'group',
    weight: 2,
    make: (g) => {
      const list = has(g, 'birthday');
      if (list.length < 3) return null;
      const d = list.map((x) => daysUntil(x.p.birthday as { m: number; d: number }, g.today));
      const best = Math.min(...d);
      const win = list.filter((_, i) => d[i] === best);
      return {
        key: 'grp-nextbday',
        topic: 'bday-md',
        category: 'group',
        input: 'pick',
        text: 'Whose birthday comes up next?',
        about: [],
        options: list.map(opt),
        correct: win.map((x) => x.id),
        fact: `${andList(win.map((x) => x.name))}: ${fmtDate(win[0].p.birthday as { m: number; d: number })}${best === 0 ? '. That’s today!' : `, in ${best} day${best === 1 ? '' : 's'}`}.`,
        chart: list.map((x, i) => ({ label: x.name, value: -d[i], display: fmtDate(x.p.birthday as { m: number; d: number }), player: x.id, hit: win.includes(x) })).sort((a, b) => b.value - a.value),
      };
    },
  },
  {
    cat: 'group',
    weight: 2,
    make: (g) => {
      const tall = g.rng.chance(0.6);
      const list = has(g, 'height');
      if (list.length < 3) return null;
      const vals = list.map((x) => numOf(x, 'height'));
      const best = tall ? Math.max(...vals) : Math.min(...vals);
      const win = list.filter((x) => numOf(x, 'height') === best);
      if (win.length > 1) return null;
      return {
        key: `grp-height-${tall}`,
        category: 'group',
        input: 'pick',
        text: tall ? 'Who is the tallest person here?' : 'Who is the shortest person here?',
        about: [],
        options: list.map(opt),
        correct: win.map((x) => x.id),
        fact: `${win[0].name}, at ${height(best, g.units)}.`,
        chart: list.map((x) => ({ label: x.name, value: numOf(x, 'height'), display: height(numOf(x, 'height'), g.units), player: x.id, hit: win.includes(x) })).sort((a, b) => b.value - a.value),
      };
    },
  },
  {
    cat: 'group',
    weight: 2,
    make: (g) => {
      const old = g.rng.chance(0.5);
      const list = g.people.filter((x) => birthKey(x.p) !== null);
      if (list.length < 3) return null;
      const keys = list.map((x) => birthKey(x.p)!);
      const best = old ? Math.min(...keys) : Math.max(...keys);
      const win = list.filter((x) => birthKey(x.p) === best);
      if (win.length > 1) return null;
      const a = ageYears(win[0].p, g.today);
      return {
        key: `grp-age-${old}`,
        category: 'group',
        input: 'pick',
        text: old ? 'Who is the oldest person playing?' : 'Who is the youngest person playing?',
        about: [],
        options: list.map(opt),
        correct: win.map((x) => x.id),
        fact: `${win[0].name}${a != null ? `, age ${a}` : ''}.`,
      };
    },
  },
  {
    cat: 'group',
    weight: 3,
    make: (g) => {
      const key = g.rng.pick(['birthplace', 'home', 'farthest']);
      const list = has(g, key);
      if (list.length < 3) return null;
      const who = g.rng.pick(list);
      const pl = place(who.p[key]);
      const win = list.filter((x) => miles(place(x.p[key]), pl) < 25);
      if (win.length > 2) return null;
      const verb = key === 'birthplace' ? 'was born in or near' : key === 'home' ? 'lives in or near' : 'has traveled as far as';
      return {
        key: `grp-place-${key}-${pl.id}`,
        category: 'group',
        input: 'pick',
        text: `Who ${verb} ${pl.label}?`,
        about: [],
        options: list.map(opt),
        correct: win.map((x) => x.id),
        fact: `${andList(win.map((x) => x.name))}!`,
        map: { points: list.map((x) => ({ label: x.name, lat: place(x.p[key]).lat, lon: place(x.p[key]).lon, player: x.id })) },
      };
    },
  },
  {
    cat: 'group',
    weight: 2,
    make: (g) => {
      const list = has(g, 'birthplace');
      if (list.length < 3) return null;
      const lm = g.rng.pick(LANDMARKS);
      const far = g.rng.chance(0.5);
      const d = list.map((x) => miles(place(x.p.birthplace), lm));
      const best = far ? Math.max(...d) : Math.min(...d);
      const win = list.filter((_, i) => d[i] === best);
      const sorted = d.slice().sort((a, b) => (far ? b - a : a - b));
      if (Math.abs(sorted[0] - sorted[1]) < 25) return null;
      return {
        key: `grp-lm-${lm.name}-${far}`,
        category: 'group',
        input: 'pick',
        text: `Who was born ${far ? 'farthest from' : 'closest to'} ${lm.name}?`,
        about: [],
        options: list.map(opt),
        correct: win.map((x) => x.id),
        fact: `${win[0].name}, born in ${place(win[0].p.birthplace).label}: ${milesText(best, g.units)} away.`,
        map: {
          points: [{ label: lm.name.replace(/^the /, ''), lat: lm.lat, lon: lm.lon }, ...list.map((x) => ({ label: x.name, lat: place(x.p.birthplace).lat, lon: place(x.p.birthplace).lon, player: x.id }))],
          lines: [[0, 1 + list.indexOf(win[0])]],
        },
        chart: list.map((x, i) => ({ label: x.name, value: d[i], display: `${fmtNum(d[i])} mi`, player: x.id, hit: win.includes(x) })).sort((a, b) => a.value - b.value),
      };
    },
  },
  // ---- ranking ----
  {
    cat: 'ranking',
    weight: 2,
    make: (g) => {
      const list = has(g, 'birthday');
      if (list.length < 3) return null;
      const n = Math.min(list.length, g.rng.pick([3, 4, 5]));
      const pick = g.rng.sample(list, n);
      const key = (x: Person) => {
        const b = x.p.birthday as { m: number; d: number };
        return b.m * 100 + b.d;
      };
      if (new Set(pick.map(key)).size < n) return null;
      const order = pick.slice().sort((a, b) => key(a) - key(b));
      return {
        key: `rank-bday-${pick.map((x) => x.id).sort()}`,
        category: 'ranking',
        input: 'rank',
        text: 'Put these birthdays in calendar order, starting from January 1.',
        about: pick.map((x) => x.id),
        options: pick.map(opt),
        correct: order.map((x) => x.id),
        unit: 'earliest in the year to latest',
        fact: order.map((x) => `${x.name} (${fmtDate(x.p.birthday as { m: number; d: number })})`).join(' › '),
      };
    },
  },
  // ---- estimation ----
  {
    cat: 'estimate',
    weight: 3,
    make: (g) => {
      const two = pair(g, has(g, 'birthplace'));
      if (!two) return null;
      const [a, b] = two;
      const d = miles(place(a.p.birthplace), place(b.p.birthplace));
      if (d < 30) return null;
      return {
        key: `est-born-${[a.id, b.id].sort()}`,
        category: 'estimate',
        input: 'number',
        text: `${a.name} and ${b.name} were born how many ${metric(g.units) ? 'kilometers' : 'miles'} apart?`,
        about: [a.id, b.id],
        correct: Math.round(metric(g.units) ? d * KM_PER_MILE : d),
        unit: metric(g.units) ? 'kilometers' : 'miles',
        min: 0,
        max: metric(g.units) ? 21000 : 13000,
        scale: 'log',
        fact: `${place(a.p.birthplace).label} to ${place(b.p.birthplace).label}: ${milesText(d, g.units)} as the crow flies.`,
        map: {
          points: [
            { label: a.name, lat: place(a.p.birthplace).lat, lon: place(a.p.birthplace).lon, player: a.id },
            { label: b.name, lat: place(b.p.birthplace).lat, lon: place(b.p.birthplace).lon, player: b.id },
          ],
          lines: [[0, 1]],
        },
        botGuess: metric(g.units) ? [80, 4800] : [50, 3000],
      };
    },
  },
  {
    cat: 'estimate',
    weight: 1,
    make: (g) => {
      const list = g.people.filter((x) => x.p.birthplace && place(x.p.birthplace).pop > 0);
      if (!list.length) return null;
      const a = g.rng.pick(list);
      const pl = place(a.p.birthplace);
      return {
        key: `est-pop-${pl.id}`,
        category: 'estimate',
        input: 'number',
        text: `${a.name} was born in ${pl.label}. Roughly how many people live there today?`,
        about: [a.id],
        correct: pl.pop,
        unit: 'people',
        min: 0,
        max: 40_000_000,
        scale: 'log',
        fact: `${pl.label}: about ${fmtNum(pl.pop)} people.`,
        map: { points: [{ label: pl.short, lat: pl.lat, lon: pl.lon, player: a.id }] },
        botGuess: [5000, 2_000_000],
      };
    },
  },
  {
    cat: 'estimate',
    weight: 2,
    make: (g) => {
      const list = has(g, 'height');
      if (list.length < 3) return null;
      const cm = list.reduce((s, x) => s + numOf(x, 'height'), 0);
      const ft = Math.round((cm / 30.48) * 10) / 10, si = metric(g.units), size = si ? Math.round(cm / 10) / 10 : ft;
      return {
        key: 'est-stack',
        category: 'estimate',
        input: 'number',
        text: `If ${list.length === g.people.length ? 'everyone here' : `these ${list.length} players`} stood on each other's heads, how many ${si ? 'meters' : 'feet'} tall would the tower be?`,
        about: [],
        correct: Math.round(size),
        unit: si ? 'meters' : 'feet',
        min: 0,
        max: si ? 60 : 200,
        scale: Math.max(si ? 1.5 : 4, size * 0.25),
        fact: `${fmtNum(size)} ${si ? 'meters' : 'feet'} of people, about ${Math.max(1, Math.round(ft / 10))} storey${Math.round(ft / 10) === 1 ? '' : 's'}.`,
        botGuess: si ? [list.length * 1.2, list.length * 2.1] : [list.length * 4, list.length * 7],
      };
    },
  },
  // ---- math ----
  {
    cat: 'math',
    weight: 2,
    make: (g) => {
      const list = g.people.filter((x) => ageYears(x.p, g.today) != null);
      if (list.length < 2) return null;
      const n = Math.min(list.length, g.rng.pick([2, 3]));
      const pick = g.rng.sample(list, n);
      const sum = pick.reduce((s, x) => s + ageYears(x.p, g.today)!, 0);
      return {
        key: `math-age-${pick.map((x) => x.id).sort()}`,
        category: 'math',
        input: 'number',
        text: `What do the ages of ${pick.map((x) => x.name).join(n === 2 ? ' and ' : ', ').replace(/, ([^,]*)$/, ' and $1')} add up to?`,
        about: pick.map((x) => x.id),
        correct: sum,
        unit: 'years',
        min: 0,
        max: 400,
        scale: Math.max(8, n * 6),
        fact: pick.map((x) => `${x.name} ${ageYears(x.p, g.today)}`).join(' + ') + ` = ${sum}.`,
        botGuess: [n * 20, n * 40],
      };
    },
  },
  // ---- matching (slightly favored) ----
  {
    cat: 'match',
    weight: 2,
    quality: 0.85,
    make: (g) => {
      const list = has(g, 'birthplace');
      if (list.length < 3) return null;
      const n = Math.min(list.length, 4);
      const pick = g.rng.sample(list, n);
      if (new Set(pick.map((x) => place(x.p.birthplace).label)).size < n) return null;
      const right = g.rng.shuffle(pick.map((x, i) => ({ value: `r${i}`, label: place(x.p.birthplace).label })));
      const correct: Record<string, string> = {};
      pick.forEach((x, i) => (correct[x.id] = `r${i}`));
      return {
        key: `match-born-${pick.map((x) => x.id).sort()}`,
        category: 'match',
        input: 'match',
        text: 'Match each player to the city they were born in.',
        about: pick.map((x) => x.id),
        left: pick.map(opt),
        right,
        correct,
        fact: pick.map((x) => `${x.name}: ${place(x.p.birthplace).short}`).join(' · '),
        map: { points: pick.map((x) => ({ label: x.name, lat: place(x.p.birthplace).lat, lon: place(x.p.birthplace).lon, player: x.id })) },
      };
    },
  },
  {
    cat: 'ranking',
    weight: 2,
    make: (g) => {
      const key = g.rng.pick(['height', 'age']);
      const val = (x: Person) => (key === 'age' ? -(birthKey(x.p) ?? NaN) : numOf(x, key));
      const list = g.people.filter((x) => Number.isFinite(val(x)));
      if (list.length < 3) return null;
      const n = Math.min(list.length, g.rng.pick([3, 4, 4, 5]));
      const pick = g.rng.sample(list, n);
      if (new Set(pick.map(val)).size < n) return null;
      const order = pick.slice().sort((a, b) => val(b) - val(a));
      const phrase = key === 'height' ? 'tallest to shortest' : 'oldest to youngest';
      const disp = (x: Person) => (key === 'height' ? height(numOf(x, key), g.units) : ageYears(x.p, g.today) != null ? `age ${ageYears(x.p, g.today)}` : '');
      return {
        key: `rank-${key}-${pick.map((x) => x.id).sort()}`,
        category: 'ranking',
        input: 'rank',
        text: `Rank these players: ${phrase}.`,
        about: pick.map((x) => x.id),
        options: pick.map(opt),
        correct: order.map((x) => x.id),
        unit: phrase,
        fact: order.map((x) => `${x.name} (${disp(x)})`).join(' › '),
      };
    },
  },
];

const GENERATORS = [...PROFILE_GENERATORS, ...BANK_GENERATORS];

// ---------- scoring helpers ----------
/** 0..1 credit for a numeric guess. */
export function numberCredit(q: Pick<Question, 'correct' | 'scale' | 'exactish'>, guess: number): number {
  const a = q.correct as number;
  if (guess === a) return 1;
  if (q.exactish) return Math.abs(guess - a) <= 1 ? 0.5 : 0;
  if (q.scale === 'log') {
    const err = Math.abs(Math.log((Math.max(0, guess) + 1) / (Math.max(0, a) + 1)));
    return Math.max(0, 1 - err / Math.log(3));
  }
  const tol = typeof q.scale === 'number' ? q.scale : Math.max(3, Math.abs(a) * 0.5);
  return Math.max(0, 1 - Math.abs(guess - a) / tol);
}

/** Fraction of pairs placed in the right relative order (1 = perfect). */
export function rankCredit(correct: string[], given: string[]): number {
  const pos = new Map(given.map((v, i) => [v, i]));
  let ok = 0,
    total = 0;
  for (let i = 0; i < correct.length; i++)
    for (let j = i + 1; j < correct.length; j++) {
      total++;
      if ((pos.get(correct[i]) ?? 99) < (pos.get(correct[j]) ?? 99)) ok++;
    }
  return total ? ok / total : 0;
}

/** 0..1 for a multi-select. With a fixed pick count: all right = 1, one right = 0.4. Otherwise every option is a yes/no call, and coin-flip accuracy scores 0. */
export function multiCredit(q: Pick<Question, 'correct' | 'options' | 'pickCount'>, picked: string[]): number {
  const right = new Set(q.correct as string[]);
  if (q.pickCount) {
    const hits = picked.filter((v) => right.has(v)).length;
    return hits === q.pickCount ? 1 : hits > 0 ? 0.4 : 0;
  }
  const chosen = new Set(picked);
  const ok = q.options!.filter((o) => right.has(o.value) === chosen.has(o.value)).length;
  return Math.max(0, (2 * ok) / q.options!.length - 1);
}

// ---------- choosing what to ask players ----------
const YEAR_Q = '__year';
const YEAR_PHONE = { id: YEAR_Q, kind: 'date', ask: 'When is your birthday?' };
/** Skips allowed per player per game. Every question counts, the birthday one included. */
export const SKIP_CAP = 3;

/** The generation most of the room belongs to (70%+ of known birth years), if any. */
export function dominantGeneration(people: Person[]): Generation | null {
  const gens = people.map((x) => x.p.birthYear).filter((y): y is number => typeof y === 'number').map(generationOf);
  if (gens.length < 2) return null;
  for (const gen of new Set(gens)) if (gens.filter((x) => x === gen).length >= 0.7 * gens.length) return gen;
  return null;
}
/** The city most of the room lives in (60%+ of known homes, at least two people). */
export function sharedCity(people: Person[]): string | null {
  const homes = people.map((x) => x.p.home as Place | undefined).filter((h): h is Place => !!h);
  if (homes.length < 2) return null;
  const counts = new Map<string, number>();
  for (const h of homes) counts.set(h.id, (counts.get(h.id) ?? 0) + 1);
  const [id, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  return n >= 2 && n >= 0.6 * homes.length ? homes.find((h) => h.id === id)!.short : null;
}
const yearSpread = (people: Person[]) => {
  const ys = people.map((x) => x.p.birthYear).filter((y): y is number => typeof y === 'number');
  return ys.length >= 2 ? Math.max(...ys) - Math.min(...ys) : 0;
};

/** Which bank questions fit this room at all (rating, city, generation). */
function bankFits(q: BankQ, people: Person[], rating: string, city: string | null): boolean {
  if (q.mature && !adultOk(rating)) return false;
  if (q.city && !city) return false;
  if (q.gens) {
    // Fits if at least two thirds of the known birth years fall in one of its generations.
    const ys = people.map((x) => x.p.birthYear).filter((y): y is number => typeof y === 'number');
    if (ys.length < 2 || ys.filter((y) => q.gens!.includes(generationOf(y))).length < (ys.length * 2) / 3) return false;
  }
  if (q.era && yearSpread(people) < 15) return false;
  if (q.minAge) {
    const ages = people.map((x) => x.p.birthYear).filter((y): y is number => typeof y === 'number').map((y) => new Date().getFullYear() - y);
    if (ages.filter((a) => a >= q.minAge!).length < ages.length / 2) return false;
  }
  return true;
}

// ---------- the game ----------
interface Answer {
  value: any;
  at: number;
}
interface Outcome {
  points: Record<string, number>;
  correctValues: string[];
  closest: string[];
  /** Opinion: vote counts. */
  counts?: Record<string, number>;
  /** Opinion with exactly 2 players: scored as in-sync instead of majority. */
  duo?: boolean;
  /** Spotlight question: the subject's guess and how many actually got it. */
  brake?: { id: string; guess: number | null; hits: number; bonus: number };
  /** 2-player co-op: what the team banked on this question, the running total and the best possible so far. */
  team?: { gain: number; total: number; max: number; both: boolean };
}

/** 2-player co-op: bonus when both of you get a factual question right, and the opinion "in sync" payout. */
const COOP_BOTH = 50;
const COOP_SYNC = 150;

const PACE: Record<string, number> = { fast: 15, normal: 20, slow: 30 };
const ROUNDS = 3;
const MAX_TEXT = 3;
/** The mix of questions asked about people: mostly real things, with some taste and some imagination. Votes on each other come on top. */
const MIX: Record<Nature, number> = { fact: 3, taste: 2, whatIf: 2 };
/** Rough head start for each player a question is about: knowing your own half of a comparison helps. */
const EDGE: Partial<Record<Category, number>> = { head2head: 0.2, fibs: 0.15, math: 0.1, ranking: 0.1, match: 0.1, estimate: 0.1 };
/** Points per question by round. Flat today; if later rounds ever pay more, raise these and edges scale with them. */
const ROUND_WEIGHT = [1, 1.5, 2]; // points multiplier per round (edges scale with it too)
export function edgeOf(q: Question): Record<string, number> {
  return q.edge ?? Object.fromEntries(q.about.map((id) => [id, EDGE[q.category] ?? 0.1]));
}

export class WhoKnew extends BaseGame {
  round = 0;
  /** Questions per round. */
  sizes: number[] = [];
  questions: Question[] = [];
  qi = -1;
  answers = new Map<string, Answer>();
  outcome: Outcome | null = null;
  /** Spotlight subject's guess of how many get it right. */
  brakeGuess: number | null = null;
  deltas: Record<string, number> = {};
  roundDeltas: Record<string, number> = {};
  stats = new Map<string, { right: number; asked: number; featuredHit: number; featured: number; estimates: number; estPts: number }>();
  // questionnaire
  askList: string[] = [];
  askQueue = new Map<string, string[]>();
  askPos = new Map<string, number>();
  skipsUsed = new Map<string, number>();
  askDone = new Set<string>();
  askedBank = new Set<string>();
  fresh = new Set<string>();
  textAsked = 0;
  shortfall = 0;
  /** Age and birthday questions so far this game. Never more than MAX_AGE. */
  ages = 0;
  /**
   * Which age questions this game may ask, if any. Plain ones (who is older, add up your ages) only turn up in one game in ten: a group knows them
   * after one night. Birthdays set against an event or a celebrity bring some trivia of their own, so they get four in ten.
   */
  ageKind: 'plain' | 'anchored' | 'firsts' | null = null;
  topicHistory = new Map<string, number>();
  catHistory = new Map<Category, number>();
  /** Facts, tastes and what-ifs asked so far this game. */
  natures = new Map<Nature, number>();
  /** Running head start per player from the questions planned so far (see EDGE). */
  edge = new Map<string, number>();
  usedOpinions: Set<string>;
  private opinionsThisGame = new Set<string>();
  /** Bank questions this group has been asked about themselves, oldest first. The basics (birthday, height, places) aren't in the bank, so they always come back. */
  private groupAsks: Set<string>;
  usedQuestions: Set<string>;
  today = new Date();
  /** What this game ends on. `special`: it, once it is running, unless it's the bets. */
  finale: FinaleId | null = null;
  special: Special | null = null;
  private tried = new Set<FinaleId>();
  // the final bets
  bets: Question[] = [];
  bi = -1;
  betGuesses = new Map<string, number>();
  slots: Slot[] = [];
  chips = new Map<string, Bet>();
  /** How much of their own points each player may put up, fixed when the betting opens. */
  limits: Record<string, number> = {};
  settled: Settled | null = null;
  /** 2-player co-op team score and the most it could have been. */
  teamTotal = 0;
  teamMax = 0;
  get coop() {
    return this.ctx.ids().length === 2 && this.ctx.settings.duo !== 'versus';
  }

  constructor(ctx: GameContext) {
    super(ctx);
    for (const id of ctx.ids()) this.stats.set(id, { right: 0, asked: 0, featuredHit: 0, featured: 0, estimates: 0, estPts: 0 });
    const roll = ctx.rng.next();
    this.ageKind = roll < 0.1 ? 'plain' : roll < 0.5 ? 'anchored' : roll < 0.65 ? 'firsts' : null;
    this.usedOpinions = ctx.used('whoknew-opinion');
    this.usedQuestions = ctx.used('whoknew-q');
    this.groupAsks = ctx.used('whoknew-ask');
    const target = Number(ctx.settings.questions) || 15;
    const base = Math.floor(target / ROUNDS);
    this.sizes = Array.from({ length: ROUNDS }, (_, i) => base + (i >= ROUNDS - (target % ROUNDS) ? 1 : 0));
    if (ctx.trial) {
      // Only two of them need something to go on that they don't ask for themselves.
      this.go('intro', 1, () => (['seats', 'bets'].includes(ctx.trial!) ? this.startAsk() : this.startFinale()), { fixed: true });
      return;
    }
    ctx.narrate('Welcome to Who Knew? Every answer is somebody in this room.', true);
    this.go('intro', 9, () => this.startAsk(), { fixed: true });
  }

  get q() {
    return this.questions[this.qi] ?? null;
  }
  get total() {
    return this.sizes.reduce((s, n) => s + n, 0);
  }
  private seconds(q: Question) {
    const base = PACE[this.ctx.settings.pace] ?? 20;
    const kind = q.input === 'rank' || q.input === 'match' || q.category === 'fibs' || q.category === 'facts' ? 10 : q.input === 'number' || q.input === 'multi' ? 5 : 0;
    // Rank/match lists and picks among many players grow with the room: 2s per item past 4 (capped at +16s).
    const items = q.input === 'match' ? ((q as any).left?.length ?? 0) : ((q as any).options?.length ?? 0);
    const listed = q.input === 'rank' || q.input === 'match' || (q.input === 'pick' && (q as any).about?.length > 4) ? Math.min(16, Math.max(0, items - 4) * 2) : 0;
    // Plus a little reading-the-TV slack once there are lots of players crowding round it.
    // Ratings ("rated X 7 out of 10") take a moment longer to weigh up.
    const rating = q.topic && BANK_BY_ID[q.topic]?.kind === 'scale' ? 4 : 0;
    return this.scaled(base + kind + listed + rating, 0.5, 8);
  }
  private people(): Person[] {
    return this.ctx.ids().map((id) => ({ id, name: this.ctx.name(id), p: (this.ctx.profiles.get(id) ?? {}) as Profile }));
  }
  private city() {
    return sharedCity(this.people());
  }

  // ---- questionnaire: everyone answers the same few questions about themselves ----
  /**
   * Picks the next questions to ask everyone, tailored ones first after round 1. Repeats: nothing this group has had comes back until it has
   * had everything that fits it. What other groups on this computer have had goes further down the list, and is only used when nothing newer
   * keeps the mix of facts, tastes and what-ifs even.
   */
  chooseAsk(count: number): string[] {
    const people = this.people();
    const city = this.city();
    const opening = this.round === 0;
    const r = this.ctx.rng;
    const twin = (q: BankQ) => (q.same ? BANK_BY_ID[q.same] : BANK.find((x) => x.same === q.id));
    const answeredBy = (q: BankQ) => people.filter((x) => hasBankAnswer(x, q)).length;
    const fits = BANK.filter((q) => bankFits(q, people, this.ctx.global.rating, city) && (this.ageKind === 'firsts' || !asksAge(q)) && !this.askedBank.has(q.id) && !(q.same && this.askedBank.has(q.same)) && !BANK.some((x) => x.same === q.id && this.askedBank.has(x.id)) && (!opening || !q.later) && answeredBy(q) < people.length / 2 && !(twin(q) && answeredBy(twin(q)!) >= people.length / 2));
    const elsewhere = seen.order('whoknew-ask'), ours = new Map([...this.groupAsks].map((id, i) => [id, i]));
    const fresh = r.shuffle(fits.filter((q) => !ours.has(q.id) && !elsewhere.has(q.id)));
    const others = fits.filter((q) => !ours.has(q.id) && elsewhere.has(q.id)).sort((a, b) => elsewhere.get(a.id)! - elsewhere.get(b.id)!);
    const again = fits.filter((q) => ours.has(q.id)).sort((a, b) => ours.get(a.id)! - ours.get(b.id)!);
    const out: BankQ[] = [];
    const asked = () => [...[...this.askedBank].map((id) => BANK_BY_ID[id]).filter(Boolean), ...out];
    const can = (q: BankQ) =>
      !out.includes(q) && !out.some((x) => x.same === q.id || q.same === x.id)
      && !(q.kind === 'text' && (this.textAsked + out.filter((x) => x.kind === 'text').length >= MAX_TEXT || (opening && out.length < 4) || out.some((x) => x.kind === 'text')))
      && !(asksAge(q) && asked().some(asksAge));
    if (!opening) for (const q of fresh.filter((q) => q.gens || q.city || q.era).slice(0, 1)) out.push(q);
    while (out.length < count) {
      // Whichever nature this game is furthest behind on, then whichever way of answering it has had least.
      const had = asked(), behind = (Object.keys(MIX) as Nature[]).sort((a, b) => had.filter((q) => natureOf(q) === a).length / MIX[a] - had.filter((q) => natureOf(q) === b).length / MIX[b] || MIX[b] - MIX[a]);
      const kinds = (q: BankQ) => had.filter((x) => x.kind === q.kind).length + (had.at(-1)?.kind === q.kind ? 1 : 0);
      const best = (list: BankQ[], among: number) => list.filter(can).slice(0, among).sort((a, b) => kinds(a) - kinds(b))[0];
      let next: BankQ | undefined;
      for (const nature of behind) if ((next = best(fresh.filter((q) => natureOf(q) === nature), 12) ?? best(others.filter((q) => natureOf(q) === nature), 6))) break;
      next ??= best(again, 4);
      if (!next) break;
      out.push(next);
    }
    // Mixed up, so the kinds don't come in blocks. Typing is slow, so it is never what people start on.
    const order = r.shuffle(out);
    if (order[0]?.kind === 'text' && order.length > 1) order.push(order.shift()!);
    return order.map((q) => q.id);
  }

  startAsk() {
    const opening = this.round === 0;
    const count = opening ? Number(this.ctx.settings.opening) || 7 : Math.min(7, 4 + this.shortfall);
    this.askList = this.chooseAsk(count);
    for (const id of this.askList) {
      this.askedBank.add(id);
      this.groupAsks.delete(id);
      this.groupAsks.add(id);
      if (BANK_BY_ID[id].kind === 'text') this.textAsked++;
    }
    seen.add('whoknew-ask', this.askList);
    this.fresh = new Set(this.askList);
    this.askDone.clear();
    this.askPos.clear();
    for (const x of this.people()) {
      const queue = this.askList.filter((id) => !hasBankAnswer(x, BANK_BY_ID[id]));
      if (opening && typeof x.p.birthYear !== 'number') queue.push(YEAR_Q);
      this.askQueue.set(x.id, queue);
      this.askPos.set(x.id, 0);
      if (!queue.length) this.askDone.add(x.id);
    }
    if (this.allIn(this.askDone)) return this.startRound();
    const longest = Math.max(...[...this.askQueue.values()].map((q) => q.length));
    this.ctx.narrate(opening ? 'First, a few quick questions about you. Answer on your phone. Skip anything you like.' : 'A few more questions about you before the next round.');
    this.go('ask', 10 + 14 * longest, () => this.startRound());
  }

  private currentAsk(id: string): string | null {
    const queue = this.askQueue.get(id) ?? [];
    return queue[this.askPos.get(id) ?? 0] ?? null;
  }

  // ---- rounds ----
  startRound() {
    if (this.ctx.trial) return this.startFinale();
    this.round++;
    this.logAnswers();
    const size = this.sizes[this.round - 1];
    this.questions = this.planRound(size);
    this.qi = -1;
    this.roundDeltas = {};
    this.ctx.narrate(`Round ${this.round}${this.round === ROUNDS ? ', the last one' : ''}: ${this.questions.length} questions${(ROUND_WEIGHT[this.round - 1] ?? 1) > 1 ? `, points worth ${ROUND_WEIGHT[this.round - 1]} times` : ''}.`);
    this.next();
  }

  /** Builds one round's questions from everything known so far. */
  planRound(size: number): Question[] {
    const people = this.people();
    const city = this.city();
    const g: Gen = {
      rng: this.ctx.rng,
      people,
      today: this.today,
      units: this.ctx.global.units,
      rating: this.ctx.global.rating,
      // Only ones somebody has answered: drawing from the whole bank mostly missed, and good answers never came up.
      bank: BANK.filter((q) => (!q.mature || adultOk(this.ctx.global.rating)) && (!q.city || city) && people.some((x) => rawAnswer(x, q) !== undefined)),
      city,
      round: this.round,
    };
    const pool: Question[] = [];
    const keys = new Set<string>();
    for (let pass = 0; pass < 40; pass++)
      for (const gen of GENERATORS) {
        if (!this.ctx.rng.chance(gen.weight / 3)) continue;
        let q: Question | null = null;
        try {
          q = gen.make(g);
        } catch {
          q = null;
        }
        if (q && !keys.has(q.key) && !this.usedQuestions.has(q.key)) {
          q.quality ??= gen.quality ?? 0.6;
          keys.add(q.key);
          pool.push(q);
        }
      }
    const ids = this.ctx.ids();
    const edgeNow = (id: string) => this.edge.get(id) ?? 0;
    const tryGen = (gg: Gen, ok: (q: Question) => boolean, passes: number): Question[] => {
      const out: Question[] = [];
      for (let pass = 0; pass < passes; pass++)
        for (const gen of GENERATORS) {
          if (!this.ctx.rng.chance(gen.weight / 3)) continue;
          let q: Question | null = null;
          try {
            q = gen.make(gg);
          } catch {
            q = null;
          }
          if (q && ok(q)) {
            q.quality ??= gen.quality ?? 0.6;
            out.push(q);
          }
        }
      return out;
    };
    // Small-group questions: the same group formats asked about just 2-3 players, favoring those featured least so far.
    if (people.length >= 4) {
      const isPeople = (q: Question) => !q.about.length && (q.options ?? q.left ?? []).length > 0 && (q.options ?? q.left ?? []).every((o) => ids.includes(o.value));
      for (let pass = 0; pass < 12; pass++) {
        const k = people.length >= 6 && this.ctx.rng.chance(0.5) ? 3 : 2 + (this.ctx.rng.chance(0.6) ? 1 : 0);
        const subset = people
          .map((p) => ({ p, s: edgeNow(p.id) + this.ctx.rng.next() * 0.3 }))
          .sort((a, b) => a.s - b.s)
          .slice(0, k)
          .map((x) => x.p);
        for (const q of tryGen({ ...g, people: subset }, isPeople, 1)) {
          const sid = subset.map((p) => p.id).sort();
          // The fact it is built on is read from the key, so pin it down before the key changes.
          q.topic ??= questionTopic(q.key);
          q.key = `sub-${sid.join('.')}-${q.key}`;
          if (keys.has(q.key) || this.usedQuestions.has(q.key)) continue;
          q.about = sid;
          q.edge = Object.fromEntries(sid.map((id) => [id, 0.05]));
          q.subset = true;
          keys.add(q.key);
          pool.push(q);
        }
      }
    }
    const wantOpinion = this.ctx.settings.opinion && size >= 4 ? (people.length >= 4 && size >= 5 && this.round !== 2 ? 2 : 1) : 0;
    const dropped: Dropped = { factUsed: 0, ageLimit: 0, notPicked: 0 };
    // Some formats can be dealt dozens of ways from the same answers and others only a few, so each gets the same number of tickets.
    const tickets = new Map<Category, number>();
    const draw = this.ctx.rng.shuffle([...pool]).filter((q) => {
      if (!this.ageOk(q)) return dropped.ageLimit++, false; const n = tickets.get(q.category) ?? 0; tickets.set(q.category, n + 1); return n < 8; });
    const chosen = selectQuestions(draw, size - wantOpinion, this.ctx.rng, this.ctx.ids(), { topics: this.topicHistory, cats: this.catHistory, fresh: this.fresh, edge: this.edge, weight: ROUND_WEIGHT[this.round - 1] ?? 1, ages: this.ages, natures: this.natures, dropped });
    /** Room for another age question, once the one at `out` is gone? */
    const ageRoom = (q: Question, out: number) => !isAge(q) || this.ages + chosen.filter((x, i) => i !== out && isAge(x)).length < MAX_AGE;
    // Rounds 2 and 3 always get at least one tailored question when one can be made (swapped in mid-round).
    if (this.round >= 2 && chosen.length >= 3 && !chosen.some(isTailored)) {
      const used = new Set(chosen.flatMap(topicsOf));
      const t = this.ctx.rng.shuffle(pool.filter((q) => isTailored(q) && this.ageOk(q) && !topicsOf(q).some((x) => used.has(x) || (this.topicHistory.get(x) ?? 0) > 0)))[0];
      if (t) {
        let at = 1 + this.ctx.rng.int(chosen.length - 1);
        const clash = (i: number) => (chosen[i - 1] && isBday(chosen[i - 1]) && isBday(t)) || (chosen[i + 1] && isBday(chosen[i + 1]) && isBday(t));
        for (let k = 0; k < chosen.length && clash(at); k++) at = 1 + ((at + k) % (chosen.length - 1));
        if (ageRoom(t, at)) chosen[at] = t;
      }
    }
    // Spotlight ("brake"): at most one per round, about whoever has had the biggest head start so far.
    // They can't score on it; instead they guess how many of the others get it right.
    if (this.ctx.settings.brake !== false && people.length >= 4 && chosen.length >= 3) {
      const edges = people.map((p) => edgeNow(p.id));
      const top = people.reduce((a, b) => (edgeNow(b.id) > edgeNow(a.id) ? b : a));
      if (Math.max(...edges) - Math.min(...edges) >= 0.3 && this.ctx.rng.chance(0.35)) {
        const usedTopics = new Set(chosen.flatMap(topicsOf));
        const cands = tryGen({ ...g, people: [top] }, (q) => q.about.length === 1 && q.about[0] === top.id && q.category !== 'opinion' && this.ageOk(q), 3).filter(
          (q) => !this.usedQuestions.has(`brake-${q.key}`) && !topicsOf(q).some((t) => usedTopics.has(t) || (this.topicHistory.get(t) ?? 0) > 0),
        );
        if (cands.length) {
          const q = this.ctx.rng.pick(cands);
          q.topic ??= questionTopic(q.key);
          q.key = `brake-${q.key}`;
          q.brake = top.id;
          q.edge = { [top.id]: -0.15 };
          const at = 1 + this.ctx.rng.int(chosen.length - 1);
          if (ageRoom(q, at)) chosen[at] = q;
        }
      }
    }
    // The last word on the age limit, whatever happened above: anything over it is thrown out here.
    for (let i = 0; i < chosen.length; i++) if (isAge(chosen[i]) && ++this.ages > MAX_AGE) { this.ages--; chosen.splice(i--, 1); dropped.ageLimit++; }
    for (const q of chosen) {
      for (const [id, e] of Object.entries(edgeOf(q))) this.edge.set(id, (this.edge.get(id) ?? 0) + e * (ROUND_WEIGHT[this.round - 1] ?? 1));
      for (const t of topicsOf(q)) this.topicHistory.set(t, (this.topicHistory.get(t) ?? 0) + 1);
      this.catHistory.set(q.category, (this.catHistory.get(q.category) ?? 0) + 1);
      this.natures.set(natureOfQ(q), (this.natures.get(natureOfQ(q)) ?? 0) + 1);
    }
    this.shortfall = Math.max(0, size - wantOpinion - chosen.length);
    // Opinion questions need no answers, so they also fill any gap.
    const canAsk = OPINIONS.filter((o) => !o.mature || adultOk(this.ctx.global.rating));
    // This group has had them all: start over, apart from the ones asked earlier in this game.
    if (canAsk.filter((o) => !this.usedOpinions.has(o.id)).length < size - chosen.length) for (const o of canAsk) if (!this.opinionsThisGame.has(o.id)) this.usedOpinions.delete(o.id);
    const votedElsewhere = seen.order('whoknew-opinion');
    // Ones no other group has had lately come first.
    const opinionPool = this.ctx.rng.shuffle(canAsk.filter((o) => !this.usedOpinions.has(o.id))).sort((a, b) => (votedElsewhere.get(a.id) ?? -1) - (votedElsewhere.get(b.id) ?? -1));
    // 18+ only rooms draw the spicy opinions first and fall back to clean ones when those run out.
    if (adultOnly(this.ctx.global.rating)) opinionPool.sort((a, b) => Number(!!b.mature) - Number(!!a.mature));
    const opinions: Question[] = [];
    // Small rooms: an opinion vote between 2-3 people is nearly always a tie or a sure thing, so it barely
    // separates scores. Cap them (2 players: 1 per round, 3 players: 2) and let a short round stay short.
    // Co-op duos are different: syncing up IS the goal, so they get 2 a round.
    const opinionCap = people.length <= 2 ? (this.coop ? 2 : 1) : people.length === 3 ? 2 : Infinity;
    let need = Math.min(size - chosen.length, opinionCap);
    while (need > 0 && opinionPool.length) {
      const o = opinionPool.shift()!;
      opinions.push({ key: `op-${o.id}`, category: 'opinion', input: 'pick', text: o.text, about: [], options: people.map(opt), correct: null, fact: '' });
      need--;
    }
    this.logPlan(g, size, chosen, opinions.length, pool, dropped);
    const merged = chosen.slice();
    opinions.forEach((o, i) => merged.splice(Math.min(merged.length, Math.round(((i + 1) * (merged.length + 1)) / (opinions.length + 1))), 0, o));
    return merged.slice(0, size);
  }

  private ageOk(q: Question) {
    if (!isAge(q)) return true;
    const kind = q.key.includes('grp-tailor-') ? 'anchored' : topicsOf(q).some((t) => BANK_BY_ID[t] && asksAge(BANK_BY_ID[t])) ? 'firsts' : 'plain';
    return kind === this.ageKind;
  }

  private loggedBank = new Set<string>();
  /** For the playtest log: what people said to each question about themselves, with nothing to show who (see anonymous). Never the
   *  birthday, height or places, never a question about their city, and never a bot's made-up answer. */
  private logAnswers() {
    const log = this.ctx.playtest;
    if (!log) return;
    const people = this.people().filter((x) => !this.ctx.isBot(x.id)), names = this.ctx.ids().map((id) => this.ctx.name(id));
    const questions = [...this.askedBank].filter((id) => !this.loggedBank.has(id)).flatMap((id) => {
      this.loggedBank.add(id);
      const q = BANK_BY_ID[id], said = people.map((x) => x.p[bankKey(id)]).filter((v): v is number | string => v !== undefined);
      if (!q || q.city || !said.length) return [];
      return [{ id, kind: q.kind, unit: q.unit, answers: anonymous(said.filter((v) => v !== SKIP && v !== NA), names), skipped: said.filter((v) => v === SKIP).length, na: said.filter((v) => v === NA).length }];
    });
    if (questions.length) log.record('trivia-answers', { round: this.round, questions });
  }

  /** For the playtest log: what was picked, and what became of every question people answered about themselves. No names or answers. */
  private logPlan(g: Gen, size: number, chosen: Question[], opinions: number, pool: Question[], dropped: Dropped) {
    const log = this.ctx.playtest;
    if (!log) return;
    // Its own dice, so logging never changes a game.
    const gg: Gen = { ...g, rng: new Rng(this.round) };
    const asked = [...this.askedBank].map((id) => {
      const q = BANK_BY_ID[id], answers = g.people.map((x) => rawAnswer(x, q)).filter((v) => v !== undefined), made = pool.filter((x) => topicsOf(x).includes(id));
      const skipped = g.people.filter((x) => x.p[bankKey(id)] === SKIP).length, works = made.length ? [] : formatsFor(gg, q);
      const why = chosen.some((x) => topicsOf(x).includes(id)) ? 'used' : this.topicHistory.has(id) ? 'used in an earlier round' : answers.length < 2 ? 'too few answers'
        : made.length ? (made.every(isAge) && this.ages ? 'age limit' : 'other questions were picked first') : works.length ? 'could work, but never came up'
        : new Set(answers.map(String)).size === 1 ? 'everyone gave the same answer' : 'no format fits these answers (ties, or answers at the very end of the scale)';
      return { id, kind: q.kind, nature: natureOf(q), answered: answers.length, skipped, different: new Set(answers.map((v) => String(v).trim().toLowerCase())).size, candidates: made.length, why };
    });
    log.record('trivia-plan', {
      round: this.round, ageKind: this.ageKind, wanted: size, opinions, ageQuestionsSoFar: this.ages, candidates: pool.length, dropped,
      picked: chosen.map((q) => ({ about: topicsOf(q), category: q.category, nature: natureOfQ(q), players: q.about.length, age: isAge(q) })), asked,
    });
  }

  private next(): void {
    this.qi++;
    if (this.qi >= this.questions.length) return this.afterRound();
    this.ask();
  }
  private afterRound(): void {
    if (this.round >= ROUNDS) {
      // With no finale to come, a last scoreboard would only give the podium away.
      if (!this.willFinish() || this.ctx.ids().length < 3) return this.end();
      this.ctx.narrate('That’s the last question. But there’s still the finale!', false, 'last');
      return this.go('scores', 8, () => this.startFinale(), { fixed: true });
    }
    this.ctx.narrate(`That's round ${this.round}. Let’s check the scores.`);
    this.go('scores', 8, () => this.startAsk(), { fixed: true });
  }

  private ask(): void {
    const q = this.q!;
    this.usedQuestions.add(q.key);
    if (q.category === 'opinion') {
      this.usedOpinions.add(q.key.slice(3));
      this.opinionsThisGame.add(q.key.slice(3));
      seen.add('whoknew-opinion', [q.key.slice(3)]);
    }
    this.answers.clear();
    this.brakeGuess = null;
    this.outcome = null;
    this.deltas = {};
    this.ctx.narrate(q.text, true);
    this.ctx.sfx('whoosh');
    this.go('question', this.seconds(q), () => this.reveal());
  }

  // ---- the finale ----
  private willFinish() {
    const asked = String(this.ctx.settings.finale ?? 'auto');
    return asked !== 'off' && (asked !== 'auto' || READY.size > 0);
  }
  private startFinale(): void {
    const n = this.ctx.ids().length, asked = (this.ctx.trial ?? String(this.ctx.settings.finale ?? 'auto')) as FinaleId, had = this.ctx.used('whoknew-special');
    const can = (Object.keys(FINALES) as FinaleId[]).filter((id) => (id === asked || READY.has(id)) && FINALES[id].min <= n && !this.tried.has(id));
    if (!can.length) return this.end();
    // The group's new ones first; once they have had them all, start over.
    if (can.every((id) => had.has(id))) for (const id of can) had.delete(id);
    const id = can.includes(asked) ? asked : this.ctx.rng.pick(can.filter((x) => !had.has(x)));
    this.tried.add(id);
    if (id === 'bets') {
      this.bets = makeBets(this.people(), BANK.filter((q) => !asksAge(q) && !q.city && (!q.mature || adultOk(this.ctx.global.rating))), this.ctx.rng, this.today, BETS.length, this.ages || this.ageKind !== 'plain' ? new Set([...this.usedQuestions, 'bet-ages']) : this.usedQuestions, this.ctx.global.units);
      this.ages += this.bets.filter(isAge).length;
      if (!this.bets.length) return this.startFinale();
    }
    this.finale = id;
    had.add(id);
    const host: Host = {
      ctx: this.ctx, people: () => this.people(), now: () => this.ctx.now?.() ?? Date.now(), phase: () => this.phase,
      go: (phase, seconds, next, opts) => this.go(phase, seconds, next, opts),
      allIn: (done, not = []) => this.allIn(done, this.ctx.activeIds().filter((x) => !not.includes(x))),
      pay: (who, pts) => { this.ctx.addScore(who, pts); this.roundDeltas[who] = (this.roundDeltas[who] ?? 0) + pts; },
      stop: (swap) => { this.special = null; if (swap) this.startFinale(); else this.end(); },
      bank: () => BANK.filter((q) => (!q.mature || adultOk(this.ctx.global.rating)) && !this.askedBank.has(q.id)),
      // As much as the last round's questions.
      weight: ROUND_WEIGHT[ROUNDS - 1],
    };
    const special = id === 'bets' ? null : makeFinale(id, host);
    this.special = special;
    this.ctx.sfx('sting');
    this.ctx.narrate(`The finale: ${FINALES[id].name}! ${FINALES[id].rules}`, true);
    this.go('specialIntro', 12, () => (special ? special.start() : this.nextBet()), { fixed: true });
  }
  private specialView(id?: string) {
    const x = this.special, f = FINALES[this.finale!];
    if (!x || this.phase === 'specialIntro') return { special: { id: this.finale, name: f.name, rules: f.rules, points: {}, gains: {} } };
    return { special: { id: x.id, name: f.name, points: Object.fromEntries(x.points), gains: x.gains, ...x.view(), ...(id ? { me: x.mine(id) } : {}) } };
  }

  // ---- the final bets ----
  /** Fewer questions than usual still end on the biggest stakes. */
  private get betRules() {
    return BETS[BETS.length - this.bets.length + this.bi] ?? BETS[BETS.length - 1];
  }
  private nextBet(): void {
    this.bi++;
    const q = this.bets[this.bi];
    if (!q) return this.end();
    this.usedQuestions.add(q.key);
    this.betGuesses.clear();
    this.chips.clear();
    this.slots = [];
    this.settled = null;
    this.ctx.narrate(`${this.bi === 0 ? '' : this.bi === this.bets.length - 1 ? 'The last one, for up to a third of your points. ' : ''}${q.text}`, true);
    this.ctx.sfx('whoosh');
    this.go('betGuess', this.scaled((PACE[this.ctx.settings.pace] ?? 20) + 10, 0.5, 8), () => this.openBets());
  }
  private openBets(): void {
    if (this.phase !== 'betGuess') return;
    if (!this.betGuesses.size) return this.nextBet();
    this.slots = makeSlots([...this.betGuesses]);
    this.limits = Object.fromEntries(this.ctx.ids().map((id) => [id, stakeLimit(this.ctx.scores.get(id) ?? 0, this.betRules.share)]));
    this.ctx.narrate(this.bi === 0 ? 'Place your chips. The closest guess that isn’t too high wins.' : 'Place your chips.', true);
    this.ctx.sfx('reveal');
    this.go('betPlace', this.scaled((PACE[this.ctx.settings.pace] ?? 20) + 10, 0.5, 8), () => this.revealBet());
  }
  private revealBet(): void {
    if (this.phase !== 'betPlace') return;
    const q = this.bets[this.bi], answer = q.correct as number;
    this.settled = settle(this.slots, answer, this.chips, this.betRules.free);
    for (const [id, n] of Object.entries(this.settled.deltas)) if (n) this.ctx.addScore(id, n);
    this.deltas = this.settled.deltas;
    const slot = this.slots[this.settled.win], top = Object.entries(this.settled.deltas).sort((a, b) => b[1] - a[1])[0];
    this.ctx.sfx('drum');
    this.ctx.narrate(`The answer is ${fmtNum(answer)}${q.unit ? ` ${q.unit}` : ''}. ${slot.value === null ? 'Every guess was too high!' : `${andList(slot.by.map((id) => this.ctx.name(id)))} had it closest.`}${top && top[1] > 0 ? ` ${this.ctx.name(top[0])} makes ${top[1]}.` : ''}`, true);
    this.go('betReveal', 13, () => this.nextBet(), { fixed: true });
  }
  private betAction(id: string, type: string, data: any): void {
    const all = (m: Map<string, unknown>) => this.allIn(m as Map<string, never>);
    if (type === 'answer' && this.phase === 'betGuess') {
      if (this.betGuesses.has(id)) throw new GameError('You already guessed.');
      const q = this.bets[this.bi], n = Math.round(Number(data?.value));
      if (!Number.isFinite(n) || n < 0 || n > (q.max ?? Infinity)) throw new GameError('Type a number in range.');
      this.betGuesses.set(id, n);
      this.ctx.sfx('pop');
      if (all(this.betGuesses)) this.ctx.after(500, () => this.openBets());
      return;
    }
    if (type !== 'bet' || this.phase !== 'betPlace') throw new GameError('Too late, bets are closed.');
    if (this.chips.has(id)) throw new GameError('Your chips are down.');
    const at = (v: unknown) => (v === null || v === undefined ? null : Number.isInteger(v) && this.slots[v as number] ? (v as number) : NaN);
    const free = at(data?.free), own = at(data?.own), stake = own === null ? 0 : Number(data?.stake);
    if (Number.isNaN(free) || Number.isNaN(own)) throw new GameError('Pick a guess to bet on.');
    if (!Number.isInteger(stake) || stake < 0 || stake > (this.limits[id] ?? 0)) throw new GameError(`You can bet up to ${this.limits[id] ?? 0}.`);
    this.chips.set(id, { free, own: stake ? own : null, stake });
    this.ctx.sfx('coin');
    if (all(this.chips)) this.ctx.after(500, () => this.revealBet());
  }
  /** What everyone may see. Whose chips are where stays hidden until the answer. */
  private betView() {
    const q = this.bets[this.bi], rules = this.betRules, over = this.phase === 'betReveal';
    return {
      bet: {
        n: this.bi + 1, total: this.bets.length, text: q.text, unit: q.unit, max: q.max, free: rules.free, share: rules.share,
        slots: this.phase === 'betGuess' ? [] : this.slots.map((s, i) => ({ ...s, chips: over ? [...this.chips].flatMap(([id, b]) => (b.free === i || b.own === i ? [{ id, free: b.free === i ? rules.free : 0, own: b.own === i ? b.stake : 0 }] : [])) : [] })),
        ...(over ? { correct: q.correct, fact: q.fact, chart: q.chart, win: this.settled!.win, deltas: this.settled!.deltas } : {}),
      },
      done: [...(this.phase === 'betGuess' ? this.betGuesses : this.chips).keys()],
    };
  }

  // ---- actions ----
  action(id: string, type: string, data: any) {
    if (type === 'bank') {
      if (this.phase !== 'ask') throw new GameError('Those questions are closed.');
      const cur = this.currentAsk(id);
      if (!cur || data?.id !== cur) throw new GameError('That question is done.');
      const prev = (this.ctx.profiles.get(id) ?? {}) as Profile;
      const skipping = data.value === null || data.value === undefined;
      if (skipping) {
        const used = this.skipsUsed.get(id) ?? 0;
        if (used >= SKIP_CAP) throw new GameError(`You've used all ${SKIP_CAP} skips. Pick an answer.`);
        this.skipsUsed.set(id, used + 1);
      } else if (cur === YEAR_Q) {
        const v = data.value ?? {};
        const m = Number(v.m), d = Number(v.d), y = Number(v.y);
        if (!Number.isInteger(m) || m < 1 || m > 12 || !Number.isInteger(d) || d < 1 || d > 31) throw new GameError('Pick a month and day.');
        if (!Number.isInteger(y) || y < 1920 || y > 2022) throw new GameError('Pick a year from 1920 to 2022.');
        this.ctx.profiles.set(id, { ...prev, birthday: { m, d }, birthYear: y });
      } else this.ctx.profiles.set(id, { ...prev, [bankKey(cur)]: cleanBankAnswer(BANK_BY_ID[cur], data.value) });
      this.askPos.set(id, (this.askPos.get(id) ?? 0) + 1);
      if (!this.currentAsk(id)) {
        this.askDone.add(id);
        if (this.allIn(this.askDone)) this.ctx.after(400, () => this.phase === 'ask' && this.startRound());
      }
      return;
    }
    if (this.special) {
      if (this.phase === 'specialIntro') throw new GameError('Almost there.');
      this.special.act(id, type, data);
      return void this.ctx.update();
    }
    if (this.phase.startsWith('bet')) {
      this.betAction(id, type, data);
      return void this.ctx.update();
    }
    if (type !== 'answer') throw new GameError('Unknown action.');
    const q = this.q;
    if (this.phase !== 'question' || !q) throw new GameError('Too late, answers are locked.');
    if (q.brake === id) {
      if (this.brakeGuess !== null) throw new GameError('You already guessed.');
      const n = Number(data?.value);
      const most = this.ctx.ids().length - 1;
      if (!Number.isInteger(n) || n < 0 || n > most) throw new GameError(`Pick a number from 0 to ${most}.`);
      this.brakeGuess = n;
    } else {
      if (this.answers.has(id)) throw new GameError('You already answered.');
      this.answers.set(id, { value: validateAnswer(q, data, id), at: Date.now() });
    }
    this.ctx.sfx('pop');
    if (this.allIn(this.doneSet())) this.ctx.after(500, () => this.phase === 'question' && this.reveal());
  }
  /** Who has answered this question (the spotlight subject counts once they've guessed). */
  private doneSet(): Set<string> {
    const s = new Set(this.answers.keys());
    if (this.q?.brake && this.brakeGuess !== null) s.add(this.q.brake);
    return s;
  }

  // ---- reveal & scoring ----
  private reveal() {
    const q = this.q!;
    const points: Record<string, number> = {};
    let correctValues: string[] = [];
    let closest: string[] = [];
    let counts: Record<string, number> | undefined;
    const half = (_id: string) => 1; // no half pay for subjects: the edge counter balances them instead

    if (q.category === 'opinion') {
      counts = {};
      for (const a of this.answers.values()) counts[a.value] = (counts[a.value] ?? 0) + 1;
      correctValues = leaders([...this.answers.values()].map((a) => a.value as string));
      // With 2 people a majority vote can't be lost, so the format changes: you both score 50 if you're in sync
      // (voted the same person). It doesn't split the scores, but it's a real moment instead of a dead question.
      if (this.people().length >= 3) for (const [id, a] of this.answers) points[id] = correctValues.includes(a.value) ? 100 : 0;
      else {
        const vals = [...this.answers.values()].map((a) => a.value);
        const sync = vals.length === 2 && vals[0] === vals[1];
        // Co-op: the sync payout is split across you so the team sum is COOP_SYNC.
        for (const id of this.answers.keys()) points[id] = sync ? (this.coop ? COOP_SYNC / 2 : 50) : 0;
      }
    } else if (q.input === 'pick') {
      correctValues = q.correct as string[];
      for (const [id, a] of this.answers) points[id] = correctValues.includes(a.value) ? 100 * half(id) : 0;
    } else if (q.input === 'multi') {
      correctValues = q.correct as string[];
      for (const [id, a] of this.answers) points[id] = Math.round(100 * multiCredit(q, a.value) * half(id));
    } else if (q.input === 'rank') {
      correctValues = q.correct as string[];
      for (const [id, a] of this.answers) points[id] = Math.round(100 * rankCredit(q.correct as string[], a.value) * half(id));
    } else if (q.input === 'match') {
      const c = q.correct as Record<string, string>;
      for (const [id, a] of this.answers) {
        const right = Object.keys(c).filter((k) => a.value[k] === c[k]).length;
        points[id] = Math.round((100 * right * half(id)) / Object.keys(c).length);
      }
    } else {
      const errs = [...this.answers].map(([id, a]) => ({ id, err: Math.abs(a.value - (q.correct as number)) }));
      const best = Math.min(...errs.map((e) => e.err));
      closest = errs.filter((e) => e.err === best).map((e) => e.id);
      for (const [id, a] of this.answers) {
        points[id] = Math.round(100 * numberCredit(q, a.value) * half(id));
        if (closest.includes(id) && errs.length > 1) points[id] += 25;
        const s = this.stats.get(id);
        if (s) {
          s.estimates++;
          s.estPts += points[id];
        }
      }
    }
    // Round weight (1x, 1.5x, 2x) applies to the score itself, not just the display.
    const mult = ROUND_WEIGHT[this.round - 1] ?? 1;
    this.ctx.playtest?.record('trivia-question', {
      round: this.round, category: q.category, input: q.input, submitted: this.answers.size,
      basePoints: Object.values(points), subjects: q.about.length, about: topicsOf(q), right: Object.values(points).filter((p) => p > 0).length,
    });
    let team: Outcome['team'];
    if (this.coop) {
      // One shared score: add both of your points, plus a bonus when you both got it. Everyone's score is the team score.
      const ids = this.ctx.ids();
      const opinion = q.category === 'opinion';
      const both = !opinion && ids.every((id) => (points[id] ?? 0) >= 50);
      const raw = ids.reduce((a, id) => a + (points[id] ?? 0), 0) + (both ? COOP_BOTH : 0);
      const gain = Math.round(raw * mult);
      const best = opinion ? COOP_SYNC : 200 + COOP_BOTH + (closest.length || q.input === 'number' ? 25 : 0);
      this.teamTotal += gain;
      this.teamMax += Math.round(best * mult);
      for (const id of ids) {
        this.ctx.addScore(id, gain);
        this.roundDeltas[id] = (this.roundDeltas[id] ?? 0) + gain;
      }
      team = { gain, total: this.teamTotal, max: this.teamMax, both: both || (opinion && raw > 0) };
    }
    for (const [id, pts] of Object.entries(points)) {
      const scaled = Math.round(pts * mult);
      if (!this.coop) {
        this.ctx.addScore(id, scaled);
        this.roundDeltas[id] = (this.roundDeltas[id] ?? 0) + scaled;
      }
      const s = this.stats.get(id);
      if (!s) continue;
      s.asked++;
      if (pts >= 50 * half(id)) s.right++;
    }
    for (const id of q.about) {
      const s = this.stats.get(id);
      if (!s) continue;
      s.featured++;
      const others = [...this.answers].filter(([pid]) => pid !== id);
      s.featuredHit += others.length ? others.filter(([pid]) => (points[pid] ?? 0) >= 50 * half(pid)).length / others.length : 0;
    }
    for (const id of Object.keys(points)) points[id] = Math.round(points[id] * mult);
    let brake: Outcome['brake'];
    if (q.brake) {
      const hits = [...this.answers.keys()].filter((pid) => pid !== q.brake && (points[pid] ?? 0) >= 50 * mult).length;
      const g = this.brakeGuess;
      const base = g === null ? 0 : g === hits ? 50 : Math.abs(g - hits) === 1 ? 25 : 0;
      const bonus = Math.round(base * mult);
      if (bonus) {
        this.ctx.addScore(q.brake, bonus);
        this.roundDeltas[q.brake] = (this.roundDeltas[q.brake] ?? 0) + bonus;
      }
      points[q.brake] = bonus;
      brake = { id: q.brake, guess: g, hits, bonus };
    }
    this.outcome = { points, correctValues, closest, counts, brake, team, duo: q.category === 'opinion' && this.people().length < 3 };
    this.deltas = points;
    this.ctx.sfx('reveal');
    const teamLine = team && q.category !== 'opinion' ? (team.both ? ` Both right! +${team.gain} for the team.` : team.gain > 0 ? ` +${team.gain} for the team.` : ' No team points.') : '';
    const line = revealLine(q, this.outcome, (id) => this.ctx.name(id)) + teamLine;
    const got = [...this.answers.keys()].filter((id) => (points[id] ?? 0) > 0).length;
    this.ctx.narrate(line, true, q.category === 'opinion' || !this.answers.size ? undefined : !got ? 'nobody' : got * 2 >= this.answers.size ? 'good' : undefined);
    // Long reveals: stay until the voice has finished (about 14 characters a second, plus a breath).
    this.go('reveal', Math.max(q.map ? 10 : q.category === 'fibs' ? 9 : 8, Math.ceil(2 + line.length / 14)), () => this.next(), { fixed: true });
  }

  skip() {
    if (this.phase === 'question') {
      this.ctx.narrate('Skipping that one.');
      this.ctx.after(10, () => this.next());
      this.ctx.clearTimer();
      this.phase = 'skipping';
      return;
    }
    this.advance();
  }
  advance() {
    if (this.phase === 'specialIntro') return this.special ? this.special.start() : this.nextBet();
    if (this.special) return this.special.advance();
    if (this.phase === 'question') this.reveal();
    else if (this.phase === 'ask') this.startRound();
    else if (this.phase === 'reveal') this.next();
    else if (this.phase === 'scores') this.round >= ROUNDS ? this.startFinale() : this.startAsk();
    else if (this.phase === 'betGuess') this.openBets();
    else if (this.phase === 'betPlace') this.revealBet();
    else if (this.phase === 'betReveal') this.nextBet();
  }

  /** Everyone's answers to this game's questions, for the results screen to scroll through. A question anyone
   *  skipped is left out entirely, and so is the birthday (it's asked separately and never in the bank list). */
  private recap() {
    const people = this.people();
    const rows = [];
    for (const id of this.askedBank) {
      const q = BANK_BY_ID[id];
      if (!q || people.some((x) => x.p[bankKey(id)] === SKIP || !hasBankAnswer(x, q))) continue;
      const answers = people.map((x) => {
        const v = x.p[bankKey(id)];
        const text = v === NA ? q.na ?? 'n/a' : q.kind === 'num' ? `${fmtNum(Number(v))}${q.unit ? ' ' + q.unit : ''}` : q.kind === 'scale' ? `${v}/10` : String(v);
        return { id: x.id, text };
      });
      rows.push({ label: fillCity(q.short, this.city()), answers });
    }
    return rows.length ? { title: 'Everyone’s answers', rows } : undefined;
  }

  private end() {
    const ids = this.ctx.ids();
    const st = (id: string) => this.stats.get(id)!;
    const awards = [];
    const byRight = ids.filter((id) => st(id).asked > 0).sort((a, b) => st(b).right / st(b).asked - st(a).right / st(a).asked);
    if (byRight[0]) awards.push({ title: 'Know-It-All', playerId: byRight[0], detail: `Right on ${st(byRight[0]).right} of ${st(byRight[0]).asked} questions.`, icon: '🧠' });
    const open = ids.filter((id) => st(id).featured > 0).sort((a, b) => st(b).featuredHit / st(b).featured - st(a).featuredHit / st(a).featured);
    if (open.length) {
      awards.push({ title: 'Open Book', playerId: open[0], detail: 'The room knew them best.', icon: '📖' });
      const mys = open[open.length - 1];
      if (mys !== open[0]) awards.push({ title: 'Mystery Box', playerId: mys, detail: 'Nobody had a clue about them.', icon: '🎁' });
    }
    const est = ids.filter((id) => st(id).estimates > 0).sort((a, b) => st(b).estPts / st(b).estimates - st(a).estPts / st(a).estimates);
    if (est[0]) awards.push({ title: 'Human Calculator', playerId: est[0], detail: 'Best at estimates and math.', icon: '🧮' });
    const T = ACHIEVEMENT_TARGETS;
    const allIds = this.ctx.ids();
    const maxScore = Math.max(0, ...allIds.map((id) => this.ctx.scores.get(id) ?? 0));
    const buildAch = (coopPct?: number) =>
      Object.fromEntries(
        allIds.map((id) => {
          const list: EarnedAchievement[] = [];
          if (coopPct !== undefined) {
            if (coopPct >= T.wk_coop_pct) list.push({ id: 'wk_win', value: coopPct });
          } else if (allIds.length >= 3 && maxScore > 0 && (this.ctx.scores.get(id) ?? 0) === maxScore) {
            list.push('wk_win');
          }
          if (st(id).asked >= T.wk_sharp_min_asked) {
            const hitPct = Math.round((100 * st(id).right) / st(id).asked);
            if (hitPct >= T.wk_sharp_pct) list.push({ id: 'wk_sharp', value: hitPct });
          }
          if (st(id).featured >= T.wk_enigma_min_featured) {
            const featPct = Math.round((100 * st(id).featuredHit) / st(id).featured);
            if (featPct <= T.wk_enigma_max_pct) list.push({ id: 'wk_enigma', value: featPct });
          }
          return [id, list];
        }),
      );
    if (this.coop && this.teamMax > 0) {
      const pct = Math.round((100 * this.teamTotal) / this.teamMax);
      const verdict = pct >= 75 ? 'Practically telepathic.' : pct >= 55 ? 'You know each other well.' : pct >= 35 ? 'Room to grow.' : 'Strangers on a train.';
      this.ctx.narrate(`Team score: ${this.teamTotal} out of ${this.teamMax} possible. ${verdict}`, true);
      const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
        { label: 'Team score %', value: pct },
        { label: 'Team score', value: `${this.teamTotal} / ${this.teamMax}` },
        { label: 'You got right', value: `${st(id).right} of ${st(id).asked}` },
      ]]));
      return this.ctx.finish({ headline: `Team score ${this.teamTotal} / ${this.teamMax} (${pct}%). ${verdict}`, awards, stats, achievements: buildAch(pct), recap: this.recap() });
    }
    const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
      { label: 'Right answers', value: st(id).right },
      { label: 'Hit rate', value: st(id).asked ? `${Math.round((100 * st(id).right) / st(id).asked)}%` : '-' },
      { label: 'Room guessed you', value: st(id).featured ? `${Math.round((100 * st(id).featuredHit) / st(id).featured)}%` : '-' },
      { label: 'Estimate points', value: st(id).estPts },
    ]]));
    const top = [...this.ctx.ids()].sort((a, b) => (this.ctx.scores.get(b) ?? 0) - (this.ctx.scores.get(a) ?? 0))[0];
    this.ctx.finish({ headline: top ? `${this.ctx.name(top)} knows this room best` : 'Game over', awards, stats, achievements: buildAch(), recap: this.recap() });
  }

  // ---- views ----
  private qView(reveal: boolean) {
    const q = this.q;
    if (!q) return null;
    return {
      n: this.qi + 1,
      total: this.questions.length,
      round: this.round,
      mult: ROUND_WEIGHT[this.round - 1] ?? 1,
      rounds: ROUNDS,
      category: q.category,
      input: q.input,
      text: q.text,
      sub: q.sub,
      about: q.about,
      options: q.options,
      pickCount: q.pickCount,
      left: q.left,
      right: q.right,
      unit: q.unit,
      min: q.min,
      max: q.max,
      noSelf: q.noSelf,
      brake: q.brake,
      subset: q.subset,
      ...(reveal
        ? {
            correct: q.category === 'opinion' ? this.outcome?.correctValues : q.correct,
            fact: q.fact,
            map: q.map,
            chart: q.chart,
          }
        : {}),
    };
  }

  screenView() {
    const base = { phase: this.phase, seq: this.phaseSeq, round: this.round, rounds: ROUNDS, mult: ROUND_WEIGHT[this.round - 1] ?? 1 };
    if (this.special || this.phase === 'specialIntro') return { ...base, ...this.specialView() };
    switch (this.phase) {
      case 'intro':
        return { ...base };
      case 'ask':
        return {
          ...base,
          opening: this.round === 0,
          done: [...this.askDone],
          progress: Object.fromEntries([...this.askQueue].map(([id, queue]) => [id, [Math.min(this.askPos.get(id) ?? 0, queue.length), queue.length]])),
        };
      case 'question':
        return { ...base, q: this.qView(false), done: [...this.doneSet()] };
      case 'reveal':
        return {
          ...base,
          q: this.qView(true),
          answers: Object.fromEntries([...this.answers].map(([id, a]) => [id, a.value])),
          points: this.outcome?.points,
          closest: this.outcome?.closest,
          counts: this.outcome?.counts,
          brake: this.outcome?.brake,
          team: this.outcome?.team,
        };
      case 'scores':
        return { ...base, deltas: this.roundDeltas, final: this.round >= ROUNDS, finale: this.willFinish(), team: this.coop ? { total: this.teamTotal, max: this.teamMax } : undefined };
      case 'betGuess':
      case 'betPlace':
      case 'betReveal':
        return { ...base, ...this.betView() };
      default:
        return base;
    }
  }

  playerView(id: string) {
    const base = { phase: this.phase, seq: this.phaseSeq, round: this.round, rounds: ROUNDS, mult: ROUND_WEIGHT[this.round - 1] ?? 1 };
    if (this.special || this.phase === 'specialIntro') return { ...base, ...this.specialView(id), you: id };
    switch (this.phase) {
      case 'ask': {
        const cur = this.currentAsk(id);
        const queue = this.askQueue.get(id) ?? [];
        return {
          ...base,
          ask: cur === null ? null : cur === YEAR_Q ? YEAR_PHONE : bankForPhone(BANK_BY_ID[cur], this.city()),
          n: Math.min((this.askPos.get(id) ?? 0) + 1, queue.length),
          total: queue.length,
          skipsLeft: SKIP_CAP - (this.skipsUsed.get(id) ?? 0),
        };
      }
      case 'question':
        return {
          ...base,
          q: this.qView(false),
          answered: this.answers.has(id) || (this.q?.brake === id && this.brakeGuess !== null),
          mine: this.q?.brake === id ? this.brakeGuess : (this.answers.get(id)?.value ?? null),
          you: id,
          players: this.ctx.ids().length,
        };
      case 'reveal':
        return {
          ...base,
          points: this.outcome?.points[id] ?? null,
          answered: this.answers.has(id) || this.outcome?.brake?.id === id,
          closest: this.outcome?.closest.includes(id) ?? false,
          brake: this.outcome?.brake?.id === id ? this.outcome.brake : null,
          team: this.outcome?.team ?? null,
        };
      case 'betGuess':
      case 'betPlace':
      case 'betReveal':
        return { ...base, ...this.betView(), you: id, answered: (this.phase === 'betGuess' ? this.betGuesses : this.chips).has(id), limit: this.limits[id] ?? 0, myBet: this.chips.get(id) ?? null };
      default:
        return base;
    }
  }

  botAct(id: string) {
    const r = this.ctx.rng;
    if (this.special) return this.phase === 'specialIntro' ? undefined : this.special.bot(id);
    if (this.phase === 'ask') {
      // Bots fill in their whole questionnaire at once.
      for (let cur = this.currentAsk(id); cur && this.phase === 'ask'; cur = this.currentAsk(id))
      {
        let value: unknown = cur === YEAR_Q ? { m: 1 + r.int(12), d: 1 + r.int(28), y: 1960 + r.int(50) } : botBankAnswer(BANK_BY_ID[cur], r);
        // out of skips: answer for real
        while (value === null && (this.skipsUsed.get(id) ?? 0) >= SKIP_CAP) value = botBankAnswer(BANK_BY_ID[cur], r);
        this.action(id, 'bank', { id: cur, value });
      }
      return;
    }
    if (this.phase === 'betGuess' && !this.betGuesses.has(id)) {
      const truth = this.bets[this.bi].correct as number;
      return this.action(id, 'answer', { value: Math.max(0, Math.round(truth * (1 + (r.next() + r.next() - 1) * (botDumb(this.ctx.global) ? 0.9 : 0.5)))) });
    }
    if (this.phase === 'betPlace' && !this.chips.has(id)) {
      const right = winningSlot(this.slots, this.bets[this.bi].correct as number), pick = () => (botGood(this.ctx.global, r, 0.6) ? right : r.int(this.slots.length));
      const limit = this.limits[id] ?? 0, stake = Math.floor((limit * r.pick([0, 0.5, 1])) / 10) * 10;
      return this.action(id, 'bet', { free: pick(), own: stake ? pick() : null, stake });
    }
    const q = this.q;
    if (this.phase !== 'question' || !q || this.answers.has(id)) return;
    if (q.brake === id) {
      if (this.brakeGuess === null) this.action(id, 'answer', { value: r.int(this.ctx.ids().length) });
      return;
    }
    // Smarter bots peek at the real answer and get it right most of the time,
    // depending on the Bot skill setting. Questions about themselves they nearly always know.
    const g = this.ctx.global;
    const self = q.about.includes(id);
    const w = self ? 1.4 : 1;
    const corr = q.correct;
    if (q.input === 'pick') {
      const opts = q.options!.filter((o) => !(q.noSelf && o.value === id));
      const right = Array.isArray(corr) ? opts.filter((o) => corr.includes(o.value)) : [];
      const pool = right.length && botGood(g, r, w) ? right : opts;
      return this.action(id, 'answer', { value: r.pick(pool).value });
    }
    if (q.input === 'multi') {
      const vals = q.options!.map((o) => o.value);
      const right = Array.isArray(corr) ? corr.filter((v) => vals.includes(v)) : null;
      if (!right) return this.action(id, 'answer', { values: q.pickCount ? r.sample(vals, q.pickCount) : vals.filter(() => r.chance(0.4)) });
      // Each option is judged on its own: right ones kept, wrong ones dropped, when the bot "knows".
      const known = vals.map((v) => ({ v, keep: botGood(g, r, w) ? right.includes(v) : r.chance(0.4) }));
      let pick = known.filter((k) => k.keep).map((k) => k.v);
      if (q.pickCount) {
        const rest = r.shuffle(vals.filter((v) => !pick.includes(v)));
        pick = r.shuffle(pick).slice(0, q.pickCount);
        while (pick.length < q.pickCount) pick.push(rest.shift()!);
      }
      return this.action(id, 'answer', { values: pick });
    }
    if (q.input === 'rank') {
      const vals = q.options!.map((o) => o.value);
      const order = Array.isArray(corr) && corr.length === vals.length ? corr.slice() : r.shuffle(vals);
      // A few swaps of neighbours: fewer for skilled bots.
      const swaps = Math.round((1 - botSkill(g) * w) * vals.length * 1.5 + (r.chance(0.5) ? 1 : 0));
      for (let s = 0; s < swaps; s++) {
        const i = r.int(order.length - 1);
        [order[i], order[i + 1]] = [order[i + 1], order[i]];
      }
      return this.action(id, 'answer', { order });
    }
    if (q.input === 'match') {
      const rights = q.right!.map((x) => x.value);
      const truth = corr && typeof corr === 'object' && !Array.isArray(corr) ? (corr as Record<string, string>) : null;
      const pairs: Record<string, string> = {};
      const used = new Set<string>();
      for (const l of r.shuffle(q.left!.slice())) {
        const t = truth?.[l.value];
        if (t && !used.has(t) && botGood(g, r, w)) { pairs[l.value] = t; used.add(t); }
      }
      const left = r.shuffle(rights.filter((v) => !used.has(v)));
      for (const l of q.left!) if (!(l.value in pairs)) pairs[l.value] = left.shift()!;
      return this.action(id, 'answer', { pairs });
    }
    const [lo, hi] = q.botGuess ?? [q.min ?? 0, q.max ?? 10];
    if (typeof corr === 'number' && !botDumb(g)) {
      // Aim near the truth; the miss grows as skill drops.
      const span = Math.max(1, hi - lo) * botSpread(g) * (self ? 0.3 : 0.6);
      const guess = corr + (r.next() + r.next() - 1) * span;
      const clamp = Math.min(q.max ?? Infinity, Math.max(q.min ?? -Infinity, guess));
      return this.action(id, 'answer', { value: Math.round(clamp) });
    }
    return this.action(id, 'answer', { value: Math.round(lo + r.next() * (hi - lo)) });
  }

  onLeave(id: string) {
    this.answers.delete(id);
    if (this.phase === 'betGuess' && this.betGuesses.size && this.allIn(this.betGuesses)) this.ctx.after(300, () => this.openBets());
    if (this.phase === 'betPlace' && this.allIn(this.chips)) this.ctx.after(300, () => this.revealBet());
    this.askDone.delete(id);
    if (this.special && this.phase !== 'specialIntro') this.special.left();
  }

  debug() {
    return {
      phase: this.phase,
      round: this.round,
      mult: ROUND_WEIGHT[this.round - 1] ?? 1,
      qi: this.qi,
      askList: this.askList,
      questions: this.questions.map((q) => ({ key: q.key, category: q.category, text: q.text, correct: q.correct })),
      answers: Object.fromEntries(this.answers),
      bets: this.bets.map((q) => ({ text: q.text, correct: q.correct })),
    };
  }
}

function validateAnswer(q: Question, data: any, id: string) {
  switch (q.input) {
    case 'pick': {
      const v = data?.value;
      if (!q.options!.some((o) => o.value === v)) throw new GameError('Pick one of the options.');
      if (q.noSelf && v === id) throw new GameError("You can't vote for yourself on this one.");
      return v;
    }
    case 'multi': {
      const vals = data?.values;
      const allowed = new Set(q.options!.map((o) => o.value));
      if (!Array.isArray(vals) || new Set(vals).size !== vals.length || !vals.every((v) => allowed.has(v))) throw new GameError('Pick from the options.');
      if (q.pickCount && vals.length !== q.pickCount) throw new GameError(`Pick exactly ${q.pickCount}.`);
      return vals.slice();
    }
    case 'rank': {
      const order = data?.order;
      const want = q.options!.map((o) => o.value);
      if (!Array.isArray(order) || order.length !== want.length || new Set(order).size !== want.length || !order.every((v) => want.includes(v))) throw new GameError('Rank every option once.');
      return order.slice();
    }
    case 'match': {
      const pairs = data?.pairs;
      if (!pairs || typeof pairs !== 'object') throw new GameError('Match every player.');
      const rights = new Set(q.right!.map((r) => r.value));
      const out: Record<string, string> = {};
      for (const l of q.left!) {
        const v = pairs[l.value];
        if (!rights.has(v)) throw new GameError('Match every player.');
        out[l.value] = v;
      }
      if (new Set(Object.values(out)).size !== q.left!.length) throw new GameError('Use each answer once.');
      return out;
    }
    case 'number': {
      const n = Number(data?.value);
      if (!Number.isFinite(n) || n < (q.min ?? -1e9) || n > (q.max ?? 1e9)) throw new GameError(`Enter a number${q.max != null ? ` from ${q.min ?? 0} to ${q.max}` : ''}.`);
      return Math.round(n * 10) / 10;
    }
  }
}

function revealLine(q: Question, o: Outcome, name: (id: string) => string): string {
  if (q.category === 'opinion') {
    if (!o.correctValues.length) return 'Nobody voted! Shy room.';
    if (o.duo && o.team) {
      const votes = Object.values(o.counts ?? {}).reduce((a, b) => a + b, 0);
      return votes === 2 && o.correctValues.length === 1 ? `In sync! You both said ${name(o.correctValues[0])}. +${o.team.gain} for the team.` : votes < 2 ? 'Only one of you voted, so no sync points.' : 'Out of sync: you each picked someone different.';
    }
    if (o.duo) {
      const votes = Object.values(o.counts ?? {}).reduce((x, y) => x + y, 0);
      return votes === 2 && o.correctValues.length === 1 ? `In sync! You both said ${name(o.correctValues[0])}. +50 each.` : votes < 2 ? 'Only one of you voted, so no sync bonus.' : 'Split decision: you each picked someone different.';
    }
    return `The room has spoken: ${andList(o.correctValues.map(name))}.`;
  }
  if (q.category === 'fibs') return `The true one: ${q.fact}`;
  if (q.input === 'number') {
    const c = o.closest.map(name);
    return `The answer is ${fmtNum(q.correct as number)}${q.unit ? ' ' + q.unit : ''}.${c.length && c.length < 4 ? ` Closest: ${c.join(' and ')}.` : ''}`;
  }
  if (q.input === 'pick' || q.input === 'multi') {
    const who = `${andList((q.correct as string[]).map((v) => q.options!.find((x) => x.value === v)?.label ?? v))}!`;
    // Some facts are only the names again.
    return q.fact === who ? `It's ${who}` : `It's ${who} ${q.fact}`;
  }
  return q.fact;
}

/** The fact a question is built on, read from its key (e.g. "h2h-height-…" and "grp-height-…" are both "height"). */
// Every profile answer backs at most one question a game, so each format maps to the answers it really reads
// (the birthday's month+day and its year count separately). Before, "famous height" and "stack everyone's
// height" each had their own topic and could share a game with the plain height question; same for birthplace.
const FACTS: Record<string, string[]> = {
  bday: ['bday-md'], birthday: ['bday-md'], nextbday: ['bday-md'],
  age: ['bday-year'], old: ['bday-year'], birthYear: ['bday-year'],
  height: ['height'], famh: ['height'], stack: ['height'],
  born: ['birthplace'], lm: ['birthplace'], pop: ['birthplace'],
  moved: ['birthplace', 'home'], far: ['home', 'farthest'],
};
const facts = (t: string) => FACTS[t] ?? [t];
export const topicsOf = (q: Question) => [...new Set([q.topic ?? questionTopic(q.key), ...(q.topics ?? [])].flatMap(facts))];

/** Uses someone's birthday (month and day), including the tailored "born closest to" ones. Two in a row feels repetitive. */
export const isBday = (q: Question) => q.key.includes('grp-tailor-') || topicsOf(q).includes('bday-md');
/** Built for this particular room: its birth years, generation, shared city or age spread. */
export const isTailored = (q: Question) => q.key.includes('grp-tailor-') || q.category === 'gengap' || (!!q.topic && !!(BANK_BY_ID[q.topic]?.gens || BANK_BY_ID[q.topic]?.city || BANK_BY_ID[q.topic]?.era));

/** Age, birthday and "how old were you" questions allowed in a whole game. A hard limit: see planRound. */
export const MAX_AGE = 2;
const AGE_WORDS = /\b(old|older|oldest|young|younger|youngest|youngsters|ages?|birthdays?|elders)\b|counting the year/i;
/** A bank question about how old someone was, is or feels, or about birthdays. */
export const asksAge = (q: BankQ) => q.unit === 'years old' || AGE_WORDS.test(`${q.ask} ${q.short}`);
/** Judged by what players read as well as by what it is built on, so a new format can't slip past the limit. */
export const isAge = (q: Question) =>
  q.category !== 'opinion' && (q.category === 'gengap' || topicsOf(q).some((t) => t === 'bday-year' || t === 'bday-md' || (!!BANK_BY_ID[t] && asksAge(BANK_BY_ID[t]))) || AGE_WORDS.test([q.text, q.sub, q.unit, ...(q.category === 'fibs' ? (q.options ?? []).map((o) => o.label) : [])].join(' ')));

/** What a question is really about: the lobby profile is all facts, the bank says for itself. */
export const natureOfQ = (q: Question): Nature => { const b = BANK_BY_ID[topicsOf(q)[0]]; return b ? natureOf(b) : 'fact'; };

export function questionTopic(key: string): string {
  const parts = key.split('-');
  return ['place', 'text', 'choice', 'lm', 'diff', 'total'].includes(parts[1]) ? parts[2] ?? parts[1] : parts[1] ?? key;
}

/**
 * Chooses a varied set: no format twice in a row where possible, no fact reused (also across earlier
 * rounds, via `topics`), nobody featured far more than others. Better formats and facts players just
 * answered (`fresh`) get a nudge.
 */
interface Dropped { factUsed: number; ageLimit: number; notPicked: number }
export function selectQuestions(pool: Question[], target: number, rng: Rng, ids: string[], opts: { topics?: Map<string, number>; cats?: Map<Category, number>; fresh?: Set<string>; edge?: Map<string, number>; weight?: number; /** Age questions already asked this game. */ ages?: number; /** Filled in with why candidates were left out. */ natures?: Map<Nature, number>; dropped?: Dropped } = {}): Question[] {
  const out: Question[] = [];
  const featured = new Map(ids.map((id) => [id, 0]));
  const catCount = new Map<Category, number>();
  const topicCount = new Map(opts.topics ?? []);
  const topicOf = (q: Question) => topicsOf(q)[0];
  const edge = new Map(opts.edge ?? []);
  for (const id of ids) if (!edge.has(id)) edge.set(id, 0);
  const spread = (m: Map<string, number>) => {
    const v = ids.map((id) => m.get(id) ?? 0);
    return Math.max(...v) - Math.min(...v);
  };
  const withQ = (q: Question) => {
    const m = new Map(edge);
    for (const [id, e] of Object.entries(edgeOf(q))) m.set(id, (m.get(id) ?? 0) + e * (opts.weight ?? 1));
    return m;
  };
  let remaining = rng.shuffle(pool), ages = opts.ages ?? 0;
  const natures = new Map(opts.natures ?? []);
  while (out.length < target && remaining.length) {
    const last = out[out.length - 1];
    let best: Question | null = null,
      bestScore = -Infinity;
    for (const q of remaining) {
      // A fact is used at most three times per game; an empty slot is filled by an opinion question instead.
      // Each fact (one answer someone gave) is used once per game; an empty slot is filled by an opinion question instead.
      if (topicsOf(q).some((t) => (topicCount.get(t) ?? 0) >= 1)) continue;
      // Age questions: two a game at the very most, and only when they beat the alternatives by a distance.
      const age = isAge(q);
      // With four or more, an opinion vote is a better way to fill the round than a second one.
      if (age && ages >= (ids.length >= 4 ? 1 : MAX_AGE)) continue;
      let s = rng.next() + (q.quality ?? 0.6) * 0.8 - (age ? 2 + ages * 20 : 0);
      if (opts.fresh?.has(topicOf(q))) s += 0.4;
      // Keep real facts, tastes and what-ifs in proportion, and never the same sort three times running.
      const nature = natureOfQ(q);
      s -= ((natures.get(nature) ?? 0) / MIX[nature]) * 2.2;
      if (out.length > 1 && out.slice(-2).every((x) => natureOfQ(x) === nature)) s -= 2;
      if (q.category === last?.category) s -= 3;
      if (last && topicOf(q) === topicOf(last)) s -= 10;
      if (last && isBday(q) && isBday(last)) s -= 10;
      s -= (catCount.get(q.category) ?? 0) * 1.2 + (opts.cats?.get(q.category) ?? 0) * 1.5;
      s -= (topicCount.get(topicOf(q)) ?? 0) * 3.5;
      for (const id of q.about) s -= (featured.get(id) ?? 0) * 0.5;
      // Keep head starts even: penalise questions that widen the gap between the most and least helped player.
      s -= (spread(withQ(q)) - spread(edge)) * 4;
      // Room size: small rooms lean on 2-3 person questions, big rooms on whole-room ones (and away from huge pick lists).
      const n = ids.length;
      const small = q.about.length >= 2 && q.about.length <= 3;
      const whole = !q.about.length;
      if (n <= 5 && small) s += 0.6;
      if (n >= 9) {
        if (whole) s += 0.6;
        if (small) s -= 0.3;
        if ((q.input === 'pick' || q.input === 'rank' || q.input === 'match') && (q.options ?? q.left ?? []).length > 8) s -= 1;
      }
      if (s > bestScore) [best, bestScore] = [q, s];
    }
    if (!best) break;
    out.push(best);
    catCount.set(best.category, (catCount.get(best.category) ?? 0) + 1);
    for (const t of topicsOf(best)) topicCount.set(t, (topicCount.get(t) ?? 0) + 1);
    for (const id of best.about) featured.set(id, (featured.get(id) ?? 0) + 1);
    for (const [id, e] of withQ(best)) edge.set(id, e);
    if (isAge(best)) ages++;
    natures.set(natureOfQ(best), (natures.get(natureOfQ(best)) ?? 0) + 1);
    remaining = remaining.filter((q) => q !== best);
  }
  if (opts.dropped) for (const q of remaining) opts.dropped[topicsOf(q).some((t) => (topicCount.get(t) ?? 0) >= 1) ? 'factUsed' : isAge(q) && ages ? 'ageLimit' : 'notPicked']++;
  return out;
}

export const whoknew: GameModule = { id: 'whoknew', create: (ctx) => new WhoKnew(ctx) };
