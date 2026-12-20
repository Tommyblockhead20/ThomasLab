import type { Block, Hex, Mode, Site, Town } from './seektopia-atlas';
import { BIOME_NAMES, COUNTED_KINDS, settlementRhyme, STREET_WIDTH_LABEL } from './seektopia-atlas';
import type { Rng } from './rng';

export const REWARDS = {
  Terrain: [3, 1], Transport: [3, 1], 'Town life': [3, 1],
  Orientation: [3, 1], Distance: [2, 1], Landmarks: [3, 1], Photos: [2, 1],
} as const;
export type Category = keyof typeof REWARDS;
export const QUESTION_CATEGORIES = Object.keys(REWARDS) as Category[];

type Rule = 'tag' | 'any-tag' | 'above' | 'population' | 'service' | 'same-line' | 'rail-to-water' | 'interchange' |
  'north' | 'east' | 'north-half' | 'east-half' | 'same-region' | 'south-bank' | 'higher' |
  'within' | 'warmer' | 'closer' | 'closer-pair' | 'closer-than-gate' | 'same-nearest' | 'nearest-near-us' | 'roof' | 'junction' |
  'same-bank' | 'same-biome' | 'same-size' | 'more' | 'same-count' | 'name-longer' | 'name-rhyme' | 'tentacle' | 'photo' |
  'same-street' | 'same-street-width' | 'same-block-type';
type SketchFrame = 'roofs' | 'junction';
export interface Question {
  id: string; category: Category; text: string; rule: Rule; feature?: string; second?: string; features?: string[];
  mode?: Mode; range?: number; family?: string; sketch?: SketchFrame; reward?: [number, number];
}
export interface Sketch { marks: { x: number; y: number; kind: string; height: number }[]; streets: number[][]; water: number[][]; caption: string }
/** A north-up crop of the hider's town. Cells are relative to the crop's top-left corner. */
export interface Photo { kind: string; width: number; height: number; cells: { x: number; y: number; kind: string; water: boolean }[]; streets: number[][] }
export interface Clue { text: string; sketch?: Sketch; photo?: Photo; rhymeWords?: string[] }
export type Distance = (a: any, b: any) => number;

type Entry = Omit<Question, 'id' | 'category' | 'text'>;
export const PHOTO_KINDS = ['church', 'inn', 'market', 'mill', 'blacksmith', 'green', 'factory', 'mine'];
export const PHOTO_NAMES: Record<string, string> = { church: 'church', inn: 'inn', market: 'market', mill: 'mill', blacksmith: 'smithy', green: 'green',
  factory: 'factory', mine: 'mine', square: 'square', station: 'railway station', stable: 'stable', dock: 'wharf', port: 'ferry port' };
export const RHYME_WORD_COUNT = 5;
const RHYME_DECOY_COUNT = 8;
export interface RhymeOffer { word: string; decoys: string[] }

function bank(local: boolean): Question[] {
  const questions: Question[] = [];
  const add = (category: Category, id: string, text: string, entry: Entry) => questions.push({ id: (local ? 'L-' : 'R-') + id, category, text, ...entry });
  const units = (range: number) => local ? (range === 1 ? 'block' : 'blocks') : 'hexes';
  const tag = (feature: string, family?: string): Entry => ({ rule: 'tag', feature, family });
  const any = (features: string[], family?: string): Entry => ({ rule: 'any-tag', features, family });
  add('Orientation', 'district', local ? 'Are we in the same ward?' : 'Are we in the same district?', { rule: 'same-region' });
  add('Orientation', 'north', 'Are you north of us?', { rule: 'north', family: 'north-south' });
  add('Orientation', 'east', 'Are you east of us?', { rule: 'east', family: 'east-west' });
  for (const range of local ? [1, 3, 6] : [4, 8, 12, 16]) {
    add('Distance', 'radius-' + range, 'Are you within ' + range + ' ' + units(range) + ' of us?', { rule: 'within', range, family: 'radius' });
  }
  const displacement = local ? 2 : 3;
  const surveyText = (range: number) => 'Once we’re at least ' + range + ' ' + units(range) + ' from here, are we closer to you?';
  add('Distance', 'survey', surveyText(displacement), { rule: 'warmer', range: displacement });
  // A longer survey: more walking for a surer reading over bigger distances.
  add('Distance', 'survey-far', surveyText(displacement * 2), { rule: 'warmer', range: displacement * 2 });

  if (local) {
    add('Terrain', 'open-ground', 'Are you on a green or public square?', any(['green', 'square'], 'land-use'));
    add('Terrain', 'outer', 'Is your block at the edge of town?', tag('edge'));
    add('Orientation', 'gate-road', 'Could we reach your block from the gate without turning a corner?', tag('gate-street'));
    add('Transport', 'same-street', 'Are we on the same street?', { rule: 'same-street' });
    add('Transport', 'same-street-width', 'Is the widest street at your block the same width as ours?', { rule: 'same-street-width' });
    add('Town life', 'home', 'Are you at a house?', tag('house', 'block-type'));
    add('Town life', 'same-block-type', 'Are we at the same type of block?', { rule: 'same-block-type' });
    add('Distance', 'square', 'Are you closer to a public square than we are?', { rule: 'closer', feature: 'square', family: 'relative-distance' });
    add('Distance', 'green', 'Are you closer to a green than we are?', { rule: 'closer', feature: 'green', family: 'relative-distance' });
    add('Distance', 'edge', 'Are you closer to the edge of town than we are?', { rule: 'closer', feature: 'edge', family: 'relative-distance' });
    add('Distance', 'gate', 'Are we closer to you now than we were at the town gate?', { rule: 'closer-than-gate', family: 'triangulation' });
    add('Landmarks', 'same-church', 'Do we share the same nearest church?', { rule: 'same-nearest', feature: 'church', family: 'landmark-match' });
    add('Landmarks', 'same-inn', 'Do we share the same nearest inn?', { rule: 'same-nearest', feature: 'inn', family: 'landmark-match' });
    add('Landmarks', 'same-mill', 'Do we share the same nearest mill?', { rule: 'same-nearest', feature: 'mill', family: 'landmark-match' });
    add('Landmarks', 'same-market', 'Do we share the same nearest market?', { rule: 'same-nearest', feature: 'market', family: 'landmark-match' });
    add('Landmarks', 'near-market', 'Is the market nearest you within two blocks of us?', { rule: 'nearest-near-us', feature: 'market', range: 2, family: 'landmark-reach' });
    add('Landmarks', 'near-green', 'Is the green nearest you within two blocks of us?', { rule: 'nearest-near-us', feature: 'green', range: 2, family: 'landmark-reach' });
    add('Landmarks', 'near-church', 'Is the church nearest you within two blocks of us?', { rule: 'nearest-near-us', feature: 'church', range: 2, family: 'landmark-reach' });
    for (const [feature, label] of [['church', 'church'], ['market', 'market'], ['mill', 'mill'], ['mine', 'mine'], ['square', 'public square']]) {
      const family = feature === 'market' || feature === 'square' ? 'tentacle-square' : 'tentacle-building';
      add('Landmarks', 'tentacle-' + feature, 'Which ' + label + ' in this town is closest to you?', {
        rule: 'tentacle', feature, family,
      });
    }
    add('Photos', 'photo-neighbor', 'Can we see one building next to yours (one block north, south, east, or west)?', { rule: 'photo', feature: 'neighbor' });
    add('Photos', 'photo-street', 'Can we see two adjacent buildings along a straight street from your building?', { rule: 'photo', feature: 'street' });
    return questions;
  }

  // Everything regional is measured against the seekers' own spot, as in the original game.
  add('Orientation', 'same-bank', 'Are we on the same side of the river?', { rule: 'same-bank', family: 'north-south' });
  add('Terrain', 'higher', 'Is your elevation higher than ours?', { rule: 'higher', family: 'elevation' });
  add('Terrain', 'same-country', 'Do we share the same biome?', { rule: 'same-biome', family: 'land-cover' });
  add('Terrain', 'closer-coast', 'Are you closer to the coast than we are?', { rule: 'closer', feature: 'coast', family: 'waterfront' });
  add('Terrain', 'closer-lake', 'Are you closer to a lake than we are?', { rule: 'closer', feature: 'lakefront', family: 'waterfront' });
  add('Terrain', 'closer-river', 'Are you closer to the river than we are?', { rule: 'closer', feature: 'river', family: 'river' });
  add('Terrain', 'closer-wood', 'Are you closer to woodland than we are?', { rule: 'closer', feature: 'wood', family: 'woods' });
  add('Terrain', 'closer-mountain', 'Are you closer to a mountain than we are?', { rule: 'closer', feature: 'mountain', family: 'mountains' });
  add('Distance', 'closer-rail', 'Are you closer to a railway line than we are?', { rule: 'closer', feature: 'rail', family: 'relative-distance' });
  add('Distance', 'closer-city', 'Are you closer to a city than we are?', { rule: 'closer', feature: 'city', family: 'relative-distance' });
  add('Transport', 'direct-train', 'Are you on the same railway line as us?', { rule: 'same-line', mode: 'train', family: 'direct-service' });
  add('Transport', 'direct-coach', 'Are you on the same coach route as us?', { rule: 'same-line', mode: 'coach', family: 'direct-service' });
  add('Transport', 'same-canal', 'Are you on the same canal as us?', { rule: 'same-line', mode: 'canal', family: 'direct-service' });
  add('Transport', 'direct-ferry', 'Are you on the same ferry route as us?', { rule: 'same-line', mode: 'ferry', family: 'direct-service' });
  add('Transport', 'same-interchange', 'Do we share the same nearest railway interchange (a stop served by two or more railway lines)?', { rule: 'same-nearest', feature: 'rail-interchange', family: 'nearest-stop' });
  add('Transport', 'same-canal-intersection', 'Do we share the same nearest canal intersection (where a canal meets another canal or navigable river)?', { rule: 'same-nearest', feature: 'canal-intersection', family: 'nearest-stop' });
  add('Transport', 'closer-dock', 'Are you closer to a boat dock than we are?', { rule: 'closer', feature: 'dock', family: 'water-stop' });
  add('Transport', 'closer-canal', 'Are you closer to a canal than we are?', { rule: 'closer', feature: 'canal', family: 'water-stop' });
  // Town comparisons need the seekers to stand in a settlement of their own.
  add('Town life', 'same-size', 'Are our settlements the same size class (village, small town, large town, or city)?', { rule: 'same-size', family: 'size' });
  add('Town life', 'name-longer', 'Does your settlement’s name have more letters than ours?', { rule: 'name-longer' });
  add('Town life', 'name-rhyme', 'Can we get five words, with exactly one that rhymes with your settlement’s name?', { rule: 'name-rhyme' });
  const plural: Record<string, string> = { church: 'churches', inn: 'inns', market: 'markets', factory: 'factories', mill: 'mills', blacksmith: 'smithies', green: 'greens', square: 'public squares', mine: 'mines' };
  for (const kind of [...COUNTED_KINDS, 'mine']) {
    add('Town life', 'count-' + kind, 'Does your settlement have the same number of ' + plural[kind] + ' as ours?', { rule: 'same-count', feature: kind, family: 'count-same' });
  }
  // Photos: the hider crops a few blocks around one building of the named kind. They say little on the map,
  // but once the seekers walk into a town they can check at a glance whether the scene is there.
  const article = (kind: string) => (/^[aeiou]/.test(kind) ? 'an ' : 'a ') + PHOTO_NAMES[kind];
  for (const kind of PHOTO_KINDS) {
    add('Photos', 'photo-' + kind, 'Can we see a photo of ' + article(kind) + ' in your settlement?', { rule: 'photo', feature: kind });
  }
  add('Photos', 'photo-strip', 'Can we see a photo of five blocks in a straight line inside your town?', { rule: 'photo', feature: 'strip' });
  add('Photos', 'photo-rectangle', 'Can we see a photo of a 3 × 2 rectangle of blocks inside your town?', { rule: 'photo', feature: 'rectangle' });
  add('Landmarks', 'same-city', 'Do we share the same nearest city?', { rule: 'same-nearest', feature: 'city', family: 'landmark-match' });
  add('Landmarks', 'same-port', 'Do we share the same nearest coastal ferry port?', { rule: 'same-nearest', feature: 'port', family: 'landmark-match' });
  add('Landmarks', 'same-castle', 'Do we share the same nearest castle?', { rule: 'same-nearest', feature: 'castle', family: 'landmark-match' });
  add('Landmarks', 'same-mine', 'Do we share the same nearest mine?', { rule: 'same-nearest', feature: 'mine', family: 'landmark-match' });
  add('Landmarks', 'same-college', 'Do we share the same nearest university?', { rule: 'same-nearest', feature: 'university', family: 'landmark-match' });
  add('Landmarks', 'same-abbey', 'Do we share the same nearest monastery?', { rule: 'same-nearest', feature: 'monastery', family: 'landmark-match' });
  add('Landmarks', 'closer-castle', 'Are you closer to a castle than we are?', { rule: 'closer', feature: 'castle', family: 'landmark-closer' });
  add('Landmarks', 'closer-mine', 'Are you closer to a mine than we are?', { rule: 'closer', feature: 'mine', family: 'landmark-closer' });
  add('Landmarks', 'closer-port', 'Are you closer to a coastal ferry port than we are?', { rule: 'closer', feature: 'port', family: 'landmark-closer' });
  add('Landmarks', 'closer-college', 'Are you closer to a university than we are?', { rule: 'closer', feature: 'university', family: 'landmark-closer' });
  add('Landmarks', 'closer-abbey', 'Are you closer to a monastery than we are?', { rule: 'closer', feature: 'monastery', family: 'landmark-closer' });
  add('Landmarks', 'near-castle', 'Is the castle nearest you within six hexes of us?', { rule: 'nearest-near-us', feature: 'castle', range: 6, family: 'landmark-reach' });
  add('Landmarks', 'near-mine', 'Is the mine nearest you within six hexes of us?', { rule: 'nearest-near-us', feature: 'mine', range: 6, family: 'landmark-reach' });
  add('Landmarks', 'near-interchange', 'Is the railway interchange nearest you within six hexes of us?', { rule: 'nearest-near-us', feature: 'rail-interchange', range: 6, family: 'landmark-reach' });
  return questions;
}
export const REGIONAL_QUESTIONS = bank(false);
export const LOCAL_QUESTIONS = bank(true);

const indexedSites = new WeakMap<Site[], Map<string, Site[]>>();
function features(sites: Site[]) {
  const present = indexedSites.get(sites);
  if (present) return present;
  const index = new Map<string, Site[]>();
  for (const site of sites) for (const tag of site.tags) {
    const group = index.get(tag);
    if (group) group.push(site);
    else index.set(tag, [site]);
  }
  indexedSites.set(sites, index);
  return index;
}

export function questionAvailable(q: Question, sites: Site[], at: Site, _distance: Distance): boolean {
  if (q.rule === 'same-line') return !!at.services?.some(service => service.mode === q.mode);
  if (q.rule === 'closer-than-gate') return !at.tags.includes('town-gate');
  if (q.rule === 'same-size' || q.rule === 'more' || q.rule === 'same-count' || q.rule === 'name-longer') return !!(at as Hex).settlement;
  if (q.rule === 'closer-pair') return features(sites).has(q.feature!) && features(sites).has(q.second!);
  if (q.rule === 'closer' || q.rule === 'same-nearest' || q.rule === 'nearest-near-us') return features(sites).has(q.feature!);
  return true;
}
const easting = (site: Site) => site.x + ('q' in site ? site.y % 2 * .5 : 0);
const byWater = (mode: Mode) => mode === 'canal' || mode === 'row' || mode === 'ferry';
const southBank = (site: Site) => site.tags.includes('south-bank');
const letterCount = (name: string) => name.match(/\p{L}/gu)?.length ?? 0;

export function settlementRhymes(sites: Site[]): Set<string> {
  const words = sites.map(site => settlementRhyme(site.name)).filter((word): word is string => word !== undefined);
  return new Set(words);
}

/** Distractors stand for other name endings on the map. */
export function makeRhymeOffer(hidden: Site, candidates: Site[], rng: Rng): RhymeOffer | undefined {
  const correct = settlementRhyme(hidden.name);
  const distractors = [...settlementRhymes(candidates)].filter(word => word !== correct);
  if (correct && distractors.length >= RHYME_WORD_COUNT - 1) return { word: correct, decoys: rng.sample(distractors, RHYME_DECOY_COUNT) };
}

export function makeRhymeWords(offer: RhymeOffer, picked: string[], rng: Rng): string[] {
  const remaining = offer.decoys.filter(word => !picked.includes(word));
  const fill = rng.sample(remaining, RHYME_WORD_COUNT - 1 - picked.length);
  return rng.shuffle([offer.word, ...picked, ...fill]);
}

function tentacleAnswers(q: Question, sites: Site[], hidden: Site, d: Distance) {
  const landmarks = features(sites).get(q.feature!) ?? [];
  if (!landmarks.length) return ['None in this town.'];
  const nearest = Math.min(...landmarks.map(site => d(hidden, site)));
  return landmarks.filter(site => d(hidden, site) === nearest).map(site => site.name);
}

function evaluator(sites: Site[], d: Distance) {
  const index = features(sites);
  const limit = { east: Math.max(...sites.map(easting)) / 2, north: Math.max(...sites.map(site => site.y)) / 2 };
  const gate = index.get('town-gate')?.[0];
  const cache = new Map<string, Map<Site, { distance: number; sites: Site[] }>>();
  function nearest(feature: string, origin: Site) {
    let group = cache.get(feature);
    if (!group) { group = new Map(); cache.set(feature, group); }
    const previous = group.get(origin);
    if (previous) return previous;
    const result = { distance: Infinity, sites: [] as Site[] };
    for (const site of index.get(feature) ?? []) {
      const distance = d(origin, site);
      if (distance < result.distance) {
        result.sites = [site];
        result.distance = distance;
      } else if (distance === result.distance) result.sites.push(site);
    }
    group.set(origin, result);
    return result;
  }
  // An exact tie means both answers are honest, so the hider may choose.
  const tie = (q: Question, from: Site, hidden: Site, later?: Site): boolean => {
    switch (q.rule) {
      case 'higher': return hidden.elevation === from.elevation;
      case 'north': return hidden.y === from.y;
      case 'east': return easting(hidden) === easting(from);
      case 'within': return d(from, hidden) === q.range!;
      case 'warmer': return !!later && d(later, hidden) === d(from, hidden);
      case 'closer': return index.has(q.feature!) && nearest(q.feature!, hidden).distance === nearest(q.feature!, from).distance;
      case 'closer-pair': return nearest(q.feature!, hidden).distance === nearest(q.second!, hidden).distance;
      case 'closer-than-gate': return !!gate && d(from, hidden) === d(gate, hidden);
      // A settlement on the river itself sits on both banks.
      case 'same-bank': return hidden.tags.includes('river') || from.tags.includes('river');
      case 'same-nearest': {
        if (!index.has(q.feature!)) return false;
        const ours = nearest(q.feature!, from).sites, theirs = nearest(q.feature!, hidden).sites;
        return theirs.some(site => ours.includes(site)) && theirs.some(site => !ours.includes(site));
      }
      case 'nearest-near-us': {
        if (!index.has(q.feature!)) return false;
        const theirs = nearest(q.feature!, hidden).sites;
        return theirs.some(site => d(from, site) <= q.range!) && theirs.some(site => d(from, site) > q.range!);
      }
    }
    return false;
  };
  // An express and its stopping train are one railway line.
  const lineOf = (s: { name: string }) => s.name.replace(/ (Express|Stopping)$/, '');
  return Object.assign((q: Question, from: Site, hidden: Site, later?: Site): boolean | undefined => {
    const tags = hidden.tags;
    const services = hidden.services ?? [];
    switch (q.rule) {
      case 'tag': return tags.includes(q.feature!);
      case 'any-tag': return q.features!.some(tag => tags.includes(tag));
      case 'above': return hidden.elevation > q.range!;
      case 'population': return (q.features ?? [q.feature]).includes((hidden as Hex).settlement);
      case 'service': return services.some(s => s.mode === q.mode);
      case 'same-line': return services.some(s => s.mode === q.mode && from.services?.some(f => f.mode === q.mode && lineOf(f) === lineOf(s)));
      case 'rail-to-water': return services.some(s => s.mode === 'train') && services.some(s => byWater(s.mode));
      case 'interchange': return new Set(services.filter(s => s.mode === 'train').map(lineOf)).size > 1 || services.filter(s => s.mode === 'canal').length > 1;
      case 'north': return hidden.y < from.y;
      case 'east': return easting(hidden) > easting(from);
      case 'north-half': return hidden.y < limit.north;
      case 'east-half': return easting(hidden) > limit.east;
      case 'same-region': return hidden.region === from.region;
      case 'same-street': return (from as Block).streets.some(street => (hidden as Block).streets.some(other => other.name === street.name));
      case 'same-street-width': return widestStreet(from as Block) === widestStreet(hidden as Block);
      case 'same-block-type': return (hidden as Block).kind === (from as Block).kind;
      case 'south-bank': return tags.includes('south-bank') && !tags.includes('river');
      case 'same-bank': return southBank(hidden) === southBank(from);
      case 'same-biome': return (hidden as Hex).biome === (from as Hex).biome;
      case 'same-size': return (hidden as Hex).settlement === (from as Hex).settlement;
      case 'same-count': return ((hidden as Hex).counts?.[q.feature!] ?? 0) === ((from as Hex).counts?.[q.feature!] ?? 0);
      case 'name-longer': return letterCount(hidden.name) > letterCount(from.name);
      case 'photo': return ((hidden as Hex).counts?.[q.feature!] ?? 0) > 0;
      case 'more': return ((hidden as Hex).counts?.[q.feature!] ?? 0) > ((from as Hex).counts?.[q.feature!] ?? 0);
      case 'higher': return hidden.elevation > from.elevation;
      case 'within': return d(from, hidden) <= q.range!;
      case 'warmer': return later ? d(later, hidden) < d(from, hidden) : undefined;
      case 'roof': return (hidden as Block).height > q.range!;
      case 'junction': return (hidden as Block).streetDegree >= q.range!;
      case 'closer': return index.has(q.feature!) ? nearest(q.feature!, hidden).distance < nearest(q.feature!, from).distance : undefined;
      case 'closer-pair': return nearest(q.feature!, hidden).distance < nearest(q.second!, hidden).distance;
      case 'closer-than-gate': return gate ? d(from, hidden) < d(gate, hidden) : undefined;
      case 'same-nearest': {
        if (!index.has(q.feature!)) return undefined;
        const ours = nearest(q.feature!, from).sites;
        return nearest(q.feature!, hidden).sites.some(site => ours.includes(site));
      }
      case 'nearest-near-us': return index.has(q.feature!) ?
        nearest(q.feature!, hidden).sites.some(site => d(from, site) <= q.range!) : undefined;
    }
  }, { tie });
}

export function answer(q: Question, sites: Site[], from: Site, hidden: Site, d: Distance, later?: Site, town?: Town): Clue {
  if (!questionAvailable(q, sites, from, d)) return { text: 'No comparable feature.' };
  if (q.rule === 'name-rhyme') return { text: 'Rhyme clue.' };
  if (q.rule === 'tentacle') return { text: tentacleAnswers(q, sites, hidden, d)[0] };
  const yes = evaluator(sites, d)(q, from, hidden, later);
  if (q.rule === 'photo') {
    const kind = q.feature!;
    if (isLocalPhoto(kind)) return { text: !town || photoCrops(town, kind, hidden.id).length ? 'Photo sent.' : 'There are no buildings that fit this photo.' };
    return { text: yes || kind === 'strip' || kind === 'rectangle' ? 'Photo sent.' : 'There is no ' + PHOTO_NAMES[kind] + ' in our settlement.' };
  }
  return { text: yes === undefined ? 'No comparable feature.' : yes ? 'Yes.' : 'No.' };
}

/** Honest answers the hider may send: the true one first, plus the other on an exact tie. */
export function answerOptions(q: Question, sites: Site[], from: Site, hidden: Site, d: Distance, later?: Site, town?: Town): string[] {
  if (q.rule === 'tentacle') return tentacleAnswers(q, sites, hidden, d);
  const text = answer(q, sites, from, hidden, d, later, town).text;
  if (text === 'No comparable feature.' || q.rule === 'name-rhyme') return [text];
  return evaluator(sites, d).tie(q, from, hidden, later) ? [text, text === 'Yes.' ? 'No.' : 'Yes.'] : [text];
}

export function makePool(bank: Question[], sites: Site[], hiddenCandidates: Site[], at: Site, d: Distance, count: number, rng: Rng, atlasSites?: Hex[]) {
  const evaluate = evaluator(sites, d);
  const anchors = [at, ...rng.sample(hiddenCandidates.filter(site => site.id !== at.id), 6)];
  const minimum = Math.max(1, Math.ceil(hiddenCandidates.length * .055));
  const fingerprints = new Map<string, string>();
  const settlements = (atlasSites ?? sites as Hex[]).filter(site => site.settlement);
  const valid = bank.filter(q => {
    if (q.rule === 'name-rhyme') return hiddenCandidates.every(site => settlementRhyme(site.name)) && settlementRhymes(hiddenCandidates).size > RHYME_WORD_COUNT;
    if (q.rule === 'tentacle') return true;
    if ((q.rule === 'closer' || q.rule === 'same-nearest' || q.rule === 'nearest-near-us') && q.feature) {
      const feature = q.feature;
      const common = settlements.filter(site => (site.counts?.[feature] ?? 0) > 0 || site.tags.includes(feature)).length;
      if (common > settlements.length / 2) return false;
    }
    if (q.rule === 'warmer' || q.rule === 'photo') return true;
    let splits = false;
    const rows = anchors.map(anchor => {
      if (!questionAvailable(q, sites, anchor, d)) return '-';
      const bits = hiddenCandidates.map(hidden => evaluate(q, anchor, hidden) ? '1' : '0').join('');
      const positive = bits.split('1').length - 1;
      if (positive >= minimum && bits.length - positive >= minimum) splits = true;
      return bits;
    });
    if (!splits) return false;
    const pattern = rows.join('/');
    const inverse = pattern.replace(/[01]/g, bit => bit === '1' ? '0' : '1');
    fingerprints.set(q.id, pattern < inverse ? pattern : inverse);
    return true;
  });
  const groups = QUESTION_CATEGORIES.map(category => {
    const shuffled = rng.shuffle(valid.filter(q => q.category === category));
    // Preserve the zero- and one-landmark results while offering more informative clues first.
    if (category === 'Landmarks') {
      const lowInformation = (q: Question) => q.rule === 'tentacle' && (features(sites).get(q.feature!)?.length ?? 0) < 2;
      return shuffled.sort((a, b) => Number(lowInformation(b)) - Number(lowInformation(a)));
    }
    if (category !== 'Distance') return shuffled;
    const radar = shuffled.find(q => q.rule === 'within');
    const survey = shuffled.find(q => q.rule === 'warmer');
    return [...shuffled.filter(q => q.rule !== 'within' && q.rule !== 'warmer'), ...(survey ? [survey] : []), ...(radar ? [radar] : [])];
  });
  const pool: Question[] = [];
  const families = new Set<string>();
  const partitions = new Set<string>();
  while (pool.length < count && groups.some(g => g.length)) for (const group of groups) {
    while (group.length && pool.length < count) {
      const q = group.pop()!;
      const signature = fingerprints.get(q.id);
      if (q.family && families.has(q.family) || signature && partitions.has(signature)) continue;
      pool.push(q);
      if (q.family) families.add(q.family);
      if (signature) partitions.add(signature);
      break;
    }
  }
  return pool;
}

/** The public measurements behind a clue are taken from the seekers' side of the comparison. */
function widestStreet(block: Block) {
  return block.streets.some(street => street.kind === 'main') ? 'main' : 'lane';
}

export function questionReference(q: Question, sites: Site[], from: Site, d: Distance, later?: Site): string | undefined {
  const regional = 'q' in from;
  const measure = (n: number) => n + ' ' + (regional ? (n === 1 ? 'hex' : 'hexes') : (n === 1 ? 'block' : 'blocks'));
  if (q.rule === 'higher') return 'Elevation ' + from.elevation;
  if (q.rule === 'name-longer') return letterCount(from.name) + ' letters in our settlement’s name';
  if (q.rule === 'within' || q.rule === 'nearest-near-us') return 'Radius ' + measure(q.range!);
  if (q.rule === 'warmer' && later) return 'Survey ended at ' + later.name + ' (' + measure(d(from, later)) + ' from start)';
  if (q.rule === 'same-count' || q.rule === 'tentacle') {
    const count = q.rule === 'tentacle' ? features(sites).get(q.feature!)?.length ?? 0 : (from as Hex).counts?.[q.feature!] ?? 0;
    const name = PHOTO_NAMES[q.feature!] ?? q.feature!;
    const noun = count === 1 ? name : name === 'church' ? 'churches' : name === 'smithy' ? 'smithies' : name + 's';
    return count + ' ' + noun + (q.rule === 'tentacle' ? ' in this town' : '');
  }
  if (q.rule === 'same-size') return (from as Hex).settlement;
  if (q.rule === 'same-biome') return BIOME_NAMES[(from as Hex).biome];
  if (q.rule === 'same-region') return from.region;
  if (q.rule === 'same-street') return (from as Block).streets.map(street => street.name).join(', ');
  if (q.rule === 'same-street-width') return STREET_WIDTH_LABEL[widestStreet(from as Block)];
  if (q.rule === 'same-block-type') return PHOTO_NAMES[(from as Block).kind] ?? (from as Block).kind;
  if (q.rule === 'closer' || q.rule === 'same-nearest') {
    const matches = features(sites).get(q.feature!) ?? [];
    const distance = Math.min(...matches.map(site => d(from, site)));
    if (!Number.isFinite(distance)) return;
    if (q.rule === 'same-nearest') return matches.filter(site => d(from, site) === distance).map(site => site.name).join(', ') + ' (' + measure(distance) + ')';
    return measure(distance) + ' from the nearest ' + (PHOTO_NAMES[q.feature!] ?? q.feature!.replaceAll('-', ' '));
  }
}

/** Only anonymous geometry in a small frame leaves the server. */
export function makeSketch(q: Question, town: Town, hidden: Block, rotation: number): Sketch {
  const anchor = hidden;
  const frame = town.blocks.filter(b => Math.abs(b.x - anchor.x) <= 1 && Math.abs(b.y - anchor.y) <= 1);
  const selected = new Set(frame.map(b => b.id));
  function point(b: Block): [number, number] {
    let x = b.x - anchor.x, y = b.y - anchor.y;
    for (let i = 0; i < rotation; i++) [x, y] = [-y, x];
    return [x, y];
  }
  const draw = q.sketch === 'roofs' ? frame.filter(b => b.height > 0).sort((a, b) => b.height - a.height).slice(0, 3) : frame;
  return {
    caption: q.text,
    marks: draw.map(b => { const [x, y] = point(b); return { x, y, kind: b.kind === 'green' ? 'green' : b.height >= 5 ? 'spire' : 'roof', height: b.height }; }),
    streets: town.links.filter(link => selected.has(link.a) && selected.has(link.b)).map(link => [...point(town.blocks[link.a]), ...point(town.blocks[link.b])]),
    water: frame.filter(b => b.tags.includes('water')).map(point),
  };
}

/** The standard landmark photo uses a three-block strip or a 2 × 2 square. */
export const PHOTO_SHAPES: [number, number][] = [[1, 3], [3, 1], [2, 2]];
export const isLocalPhoto = (kind: string) => kind === 'neighbor' || kind === 'street';
export function photoShapes(kind: string): [number, number][] {
  if (kind === 'strip') return [[5, 1], [1, 5]];
  if (kind === 'rectangle') return [[3, 2], [2, 3]];
  if (kind === 'neighbor') return [[1, 1]];
  if (kind === 'street') return [[2, 1], [1, 2]];
  return PHOTO_SHAPES;
}
export interface Crop { x: number; y: number; width: number; height: number }
const FILLER = new Set(['house', 'field']);
const blockAt = (town: Town, x: number, y: number) => town.blocks.find(b => b.x === x && b.y === y);

/** Every crop the hider may send: it must fit the town and include a building of the kind asked for. */
export function photoCrops(town: Town, kind: string, anchor?: number | null): Crop[] {
  if (isLocalPhoto(kind)) {
    const hiding = anchor == null ? undefined : town.blocks[anchor];
    if (!hiding) return [];
    const building = (block: Block | undefined) => block && !['field', 'gate', 'green', 'square'].includes(block.kind);
    const connected = (a: Block, b: Block) => town.links.some(l => l.a === a.id && l.b === b.id || l.a === b.id && l.b === a.id);
    const crops: Crop[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let near = blockAt(town, hiding.x + dx, hiding.y + dy);
      if (!near) continue;
      if (kind === 'neighbor') {
        if (building(near)) crops.push({ x: near.x, y: near.y, width: 1, height: 1 });
        continue;
      }
      if (!connected(hiding, near)) continue;
      for (let far = blockAt(town, near.x + dx, near.y + dy); far && connected(near, far); far = blockAt(town, near.x + dx, near.y + dy)) {
        if (building(near) && building(far)) {
          crops.push({ x: Math.min(near.x, far.x), y: Math.min(near.y, far.y), width: 1 + Math.abs(dx), height: 1 + Math.abs(dy) });
        }
        near = far;
      }
    }
    return crops;
  }
  const crops: Crop[] = [];
  for (const [width, height] of photoShapes(kind)) for (let y = 0; y + height <= town.height; y++) for (let x = 0; x + width <= town.width; x++) {
    const inside = town.blocks.filter(b => b.x >= x && b.x < x + width && b.y >= y && b.y < y + height);
    if (inside.length === width * height && (kind === 'strip' || kind === 'rectangle' || inside.some(b => b.kind === kind))) crops.push({ x, y, width, height });
  }
  return crops;
}
export function validCrop(town: Town, kind: string, crop: Crop | undefined | null, anchor?: number | null) {
  return !!crop && photoCrops(town, kind, anchor).some(c => c.x === crop.x && c.y === crop.y && c.width === crop.width && c.height === crop.height);
}
/** The least telling crop: the most houses and fields around the building asked for. Ties are broken at random. */
export function quietCrop(town: Town, kind: string, rng: Rng, anchor?: number | null): Crop | null {
  const crops = rng.shuffle(photoCrops(town, kind, anchor));
  const filler = (c: Crop) => town.blocks.filter(b => b.x >= c.x && b.x < c.x + c.width && b.y >= c.y && b.y < c.y + c.height && FILLER.has(b.kind)).length;
  return crops.sort((a, b) => filler(b) - filler(a))[0] ?? null;
}
export function makePhoto(town: Town, kind: string, crop: Crop): Photo {
  const inside = town.blocks.filter(b => b.x >= crop.x && b.x < crop.x + crop.width && b.y >= crop.y && b.y < crop.y + crop.height);
  const ids = new Set(inside.map(b => b.id));
  return {
    kind, width: crop.width, height: crop.height,
    cells: inside.map(b => ({ x: b.x - crop.x, y: b.y - crop.y, kind: b.kind, water: b.tags.includes('water') })),
    streets: town.links.filter(l => ids.has(l.a) && ids.has(l.b)).map(l => {
      const a = town.blocks[l.a], b = town.blocks[l.b];
      return [a.x - crop.x, a.y - crop.y, b.x - crop.x, b.y - crop.y];
    }),
  };
}
/** Whether the scene in a photo appears anywhere in a town: same buildings and the same streets between them. */
export function photoMatches(town: Town, photo: Photo, anchor?: number) {
  const linked = new Set(town.links.map(l => Math.min(l.a, l.b) + '/' + Math.max(l.a, l.b)));
  const streets = new Set(photo.streets.map(([ax, ay, bx, by]) => [ax, ay, bx, by].join(',')));
  const allowed = anchor === undefined ? null : photoCrops(town, photo.kind, anchor);
  for (let y = 0; y + photo.height <= town.height; y++) for (let x = 0; x + photo.width <= town.width; x++) {
    if (allowed && !allowed.some(c => c.x === x && c.y === y && c.width === photo.width && c.height === photo.height)) continue;
    if (!photo.cells.every(c => {
      const block = blockAt(town, x + c.x, y + c.y);
      return block?.kind === c.kind && block.tags.includes('water') === c.water;
    })) continue;
    let same = true;
    for (const a of photo.cells) for (const b of photo.cells) {
      if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== 1) continue;
      const ba = blockAt(town, x + a.x, y + a.y)!, bb = blockAt(town, x + b.x, y + b.y)!;
      const inTown = linked.has(Math.min(ba.id, bb.id) + '/' + Math.max(ba.id, bb.id));
      const inPhoto = streets.has([a.x, a.y, b.x, b.y].join(',')) || streets.has([b.x, b.y, a.x, a.y].join(','));
      if (inTown !== inPhoto) same = false;
    }
    if (same) return true;
  }
  return false;
}
