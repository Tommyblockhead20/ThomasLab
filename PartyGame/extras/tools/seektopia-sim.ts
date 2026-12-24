// Seektopia bot playtest. Run: npx tsx extras/tools/seektopia-sim.ts [hidesPerSeed]
// Headless games played by the game's own smart bots (game/server/games/seektopia-bots.ts): the seekers ask the question
// that splits the remaining candidates best, rule places out from the public answers, ride to the soonest candidate and sweep the town.
// The hider bot explores its town, keeps the best cards and plays them when they bite (curses, seals, reshuffles).
// Reports time-to-find per hiding settlement, outlier spots, questions that never split, slow towns and long waits.
import { writeFileSync } from 'node:fs';
import { defaultSettings } from '../../game/shared/games';
import { LOCAL_QUESTIONS, REGIONAL_QUESTIONS } from '../../game/shared/seektopia-clues';
import { Rng } from '../../game/shared/rng';
import type { FinishInfo } from '../../game/server/framework/game';
import { Pads } from '../../game/server/framework/pads';
import { Seektopia } from '../../game/server/games/seektopia';
import { CARD_SPECS, type CardSpec } from '../../game/shared/seektopia-cards';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SEEDS = process.env.SIMSEEDS ? process.env.SIMSEEDS.split(',').map(Number) : [27, 91, 185, 409, 92, 780, 11];
const PER_SEED = Number(process.argv[2] ?? 12);
const ONLY = process.env.SIMSEED ? Number(process.env.SIMSEED) : null;
const LIMIT = 3600;

function fixture(seed: number, rngSeed: number) {
  let clock = 0, step: () => void = () => {};
  const ids = ['A', 'B', 'C', 'D'];
  const scores = new Map<string, number>();
  const game = new Seektopia({
    settings: { ...defaultSettings('seektopia'), atlasSeed: seed, searchCap: 0, ...(process.env.SIMTRAVEL ? { travel: Number(process.env.SIMTRAVEL) } : {}) },
    global: { timerScale: 1, rating: 'family', botSpeed: 'normal' },
    rng: new Rng(rngSeed), ids: () => ids, activeIds: () => ids, name: (id: string) => id, forcedRoles: { A: 'hider' },
    now: () => clock * 1000, after: (_ms: number, fn: () => void) => { step = fn; return () => {}; },
    scores, addScore: (id: string, s: number) => scores.set(id, s), finish: (_: FinishInfo) => {}, update: () => {},
    isBot: () => true, timer: () => {}, fixedTimer: () => {}, clearTimer: () => {}, narrate: () => {}, sfx: () => {},
    pads: new Pads(() => {}), profiles: new Map(), forcedTeams: {}, teamHistory: new Map(), used: () => new Set(),
  } as any);
  const g = game as any;
  return {
    game, g,
    advance: (d: number) => { clock += d; step(); },
    vote: (decision: any) => { for (const id of game.screenView().seekers.slice(0, game.screenView().needed)) game.action(id, 'vote', decision); },
  };
}

interface Run {
  seed: number; cell: number; name: string; found: boolean; regional: number; local: number; total: number; score: number;
  asked: number; townChecks: number; rejected: number; useless: string[]; waits: number[]; trips: number[]; stuck: string | null;
  /** Question ids in the order they were asked. */
  sequence: string[]; cardPlayed: boolean;
  /** The draw holding the card under test happened. */
  drawn: boolean;
}
/** Options for one bot game: force the Nth question to a given id; deal the hider one extra card (the hider bot decides when to play it). */
export interface PlayOptions {
  force?: { at: number; id: string }; card?: string; wander?: boolean;
  /** A fixed draw order (first card drawn first) replacing the shuffled deck; slot = the draw that holds the card under test. */
  deck?: CardSpec[]; slot?: number;
}
const questionStats = new Map<string, { asked: number; useless: number; split: number }>();
const qs = (id: string) => questionStats.get(id) ?? questionStats.set(id, { asked: 0, useless: 0, split: 0 }).get(id)!;

function play(seed: number, cell: number, trial: number, opts: PlayOptions = {}): Run {
  const f = fixture(seed, seed * 101 + trial);
  const { g, game } = f;
  g.lock(cell);
  game.devAction('regional', null);
  if (opts.card) game.devAction('card', opts.card);
  if (opts.deck) { g.deck = [...opts.deck].reverse(); g.discard = []; }
  const serial0: number = g.cardSerial;
  const brain = g.seekerBrain;
  brain.options = { force: opts.force, wander: opts.wander };
  const run: Run = { seed, cell, name: g.atlas.cells[cell].name, found: false, regional: 0, local: 0, total: 0, score: 0, asked: 0, townChecks: 0, rejected: 0, useless: [], waits: [], trips: [], stuck: null, sequence: [], cardPlayed: false, drawn: false };
  const seekers: string[] = game.screenView().seekers;
  let lastJourney: unknown = null;
  for (let t = 0; t < LIMIT && !g.result; t++) {
    if (g.journey && g.journey !== lastJourney) { rides.set(g.journey.route.mode, (rides.get(g.journey.route.mode) ?? 0) + 1); rideSecs.set(g.journey.route.mode, (rideSecs.get(g.journey.route.mode) ?? 0) + g.journey.route.arrive - g.journey.route.depart); }
    lastJourney = g.journey;
    // The same bots as the game's bot seats: the hider brain, then each seeker seat votes.
    game.botAct('A');
    for (const id of seekers) if (!g.result) game.botAct(id);
    if (g.result || brain.stats.stuck) break;
    // The seekers' public reasoning must never rule out the real spot.
    if (g.phase === 'regional' && !brain.towns.includes(g.settlement)) throw new Error('tracker dropped the real town');
    if (g.phase === 'local' && g.visitCell === g.settlement && !brain.blocks.includes(g.chosen)) throw new Error('tracker dropped the real block');
    f.advance(1);
  }
  const st = brain.stats;
  for (const id of st.sequence) qs(id).asked++;
  for (const id of st.useless) qs(id).useless++;
  for (const id of st.splits) qs(id).split++;
  Object.assign(run, { asked: st.asked, sequence: st.sequence, useless: st.useless, waits: st.waits, trips: st.trips, townChecks: st.townChecks, rejected: st.rejected, stuck: st.stuck });
  const tested = opts.card ?? (opts.deck && opts.slot !== undefined ? opts.deck[opts.slot].key : undefined);
  run.cardPlayed = !!tested && !!g.metrics.cards['play:' + tested];
  run.drawn = opts.slot !== undefined && g.cardSerial - serial0 > opts.slot;
  if (g.result) Object.assign(run, { found: g.result.found, regional: g.result.regional, local: g.result.local, total: g.result.total, score: g.result.score });
  else { run.stuck ??= 'not found in ' + LIMIT + 's'; run.total = LIMIT; }
  return run;
}

const out: string[] = [];
const rides = new Map<string, number>(), rideSecs = new Map<string, number>();
const log = (...a: unknown[]) => { const s = a.join(' '); out.push(s); console.log(s); };
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const all: Run[] = [];
const MODE = process.env.SIMMODE ?? 'base';
/** The games every mode plays: PER_SEED hiding settlements spread across each atlas. */
function games() {
  const list: { seed: number; cell: number; trial: number }[] = [];
  for (const seed of SEEDS) {
    if (ONLY !== null && seed !== ONLY) continue;
    const f = fixture(seed, 1);
    const hides: number[] = f.g.atlas.cells.filter((c: any) => f.g.canHide(c.id)).map((c: any) => c.id);
    const step = Math.max(1, Math.floor(hides.length / PER_SEED));
    for (let i = 0, n = 0; i < hides.length && n < PER_SEED; i += step, n++) list.push({ seed, cell: hides[i], trial: i });
  }
  return list;
}
const mean = (a: number[]) => a.length ? a.reduce((s, n) => s + n, 0) / a.length : 0;
const sign = (n: number) => (n >= 0 ? '+' : '') + n.toFixed(0);

if (MODE === 'cf') {
  // Counterfactual: replay each game exactly, but force the Nth question to every other available question,
  // then let the bot play on as usual. A question is judged by time-to-find against the best alternative in that same spot.
  const DEPTH = Number(process.env.SIMDEPTH ?? 6);
  const stats = new Map<string, { offered: number; best: number; regret: number[]; chosen: number; chosenRegret: number[] }>();
  const st = (id: string) => stats.get(id) ?? stats.set(id, { offered: 0, best: 0, regret: [], chosen: 0, chosenRegret: [] }).get(id)!;
  const ids = [...new Set([...REGIONAL_QUESTIONS, ...LOCAL_QUESTIONS].map(q => q.id))];
  let points = 0;
  for (const { seed, cell, trial } of games()) {
    const base = play(seed, cell, trial);
    if (base.stuck) continue;
    for (let at = 0; at < Math.min(DEPTH, base.sequence.length); at++) {
      const results = new Map<string, number>([[base.sequence[at], base.total]]);
      for (const id of ids) {
        if (results.has(id)) continue;
        const r = play(seed, cell, trial, { force: { at, id } });
        if (!r.stuck && r.sequence[at] === id) results.set(id, r.total);
      }
      if (results.size < 2) continue;
      points++;
      const best = Math.min(...results.values());
      for (const [id, total] of results) {
        const s = st(id);
        s.offered++; s.regret.push(total - best);
        if (total - best <= 5) s.best++;
        if (id === base.sequence[at]) { s.chosen++; s.chosenRegret.push(total - best); }
      }
    }
  }
  log('Seektopia counterfactual:', points, 'decision points (first', DEPTH, 'questions of each game). Each available question was forced in that exact spot, then the bot played on.');
  log('regret = seconds slower to find than the best question there. best% = within 5s of the best.');
  log('  question                    avail  best%  mean regret  median   | bot picked it  its regret');
  for (const [id, s] of [...stats].sort((a, b) => mean(a[1].regret) - mean(b[1].regret)))
    log('  ' + id.padEnd(28), String(s.offered).padStart(4), (100 * s.best / s.offered).toFixed(0).padStart(5) + '%', mean(s.regret).toFixed(0).padStart(8) + 's',
      median(s.regret).toFixed(0).padStart(8) + 's', '  |', String(s.chosen).padStart(5), s.chosen ? mean(s.chosenRegret).toFixed(0).padStart(8) + 's' : '');
  writeFileSync(new URL('./seektopia-sim-cf-report.txt', import.meta.url), out.join('\n') + '\n');
  process.exit(0);
}
if (MODE === 'abc') {
  // A/B/C test. Every game gets its own fixed draw order; one draw (the slot) is swapped for each card in turn, so the cards drawn
  // before and after it are identical across variants: A (B) C D E, then A (F) C D E. The order and the slot change from game to game
  // so no card is helped or hurt by its neighbours. A blank card (worth nothing) is the baseline.
  // Questions: in each game one question turn (chosen per game) is forced to every question available then; the bot plays on as usual.
  // Runs in parallel: the parent splits the games across worker processes and merges their results.
  const N = Number(process.env.SIMGAMES ?? 100);
  const cardKeys = process.env.SIMCARDS?.split(',') ?? CARD_SPECS.map(c => c.key);
  const doQuestions = process.env.SIMQ !== '0';
  const BLANK: CardSpec = { kind: 'time', key: 'blank', name: 'Blank', text: 'Worth nothing.', seconds: 0 };
  const list = (() => {
    const per = Math.ceil(N / SEEDS.length);
    const bySeed = SEEDS.map(seed => {
      const f = fixture(seed, 1);
      const hides: number[] = f.g.atlas.cells.filter((c: any) => f.g.canHide(c.id)).map((c: any) => c.id);
      const step = Math.max(1, Math.floor(hides.length / per));
      return hides.filter((_, i) => i % step === 0).slice(0, per).map(cell => ({ seed, cell, trial: hides.indexOf(cell) }));
    });
    const out: { seed: number; cell: number; trial: number }[] = [];
    for (let i = 0; out.length < N && i < per; i++) for (const s of bySeed) if (s[i] && out.length < N) out.push(s[i]);
    return out;
  })();
  const shard = process.env.SIMSHARD;
  if (!shard) {
    const workers = Math.min(Number(process.env.SIMWORKERS ?? 14), list.length);
    const files = Array.from({ length: workers }, (_, w) => join(tmpdir(), 'seektopia-abc-' + process.pid + '-' + w + '.json'));
    const t0 = Date.now();
    await Promise.all(files.map((file, w) => new Promise<void>((done, fail) => {
      const child = spawn(process.execPath, [...process.execArgv, process.argv[1]], { env: { ...process.env, SIMSHARD: w + '/' + workers, SIMOUT: file }, stdio: ['ignore', 'ignore', 'inherit'] });
      child.on('exit', code => code === 0 ? done() : fail(new Error('worker ' + w + ' exited ' + code)));
    })));
    type GameResult = { game: number; slot: number; at: number; cards: Record<string, { score: number; drawn: boolean; played: boolean } | null>; questions: Record<string, number> };
    const results: GameResult[] = files.flatMap(file => JSON.parse(readFileSync(file, 'utf8')));
    if (process.env.SIMCAST === '1') log('CAST MODE: the tested card is in the hider hand from the start of the search; the deck has no other curses; the bot casts it when it judges best. Compared with the same game without it.');
    log('Seektopia A/B/C test:', results.length, 'games (' + SEEDS.length + ' atlases),', ((Date.now() - t0) / 60000).toFixed(1), 'min.');
    log('Each game has a fixed draw order. One draw is swapped for each card in turn (everything before and after it stays the same);');
    log('the order and which draw is swapped change every game. Delta = hider final score vs drawing a blank card there (costs and time cards count).');
    log('drawn = games where play reached that draw; played = games where the bot then played the card; when played = mean delta over just those games.');
    log('');
    log('  card          drawn played  mean delta  median  when played   worse/same/better for hider');
    const rows: string[] = [];
    for (const key of cardKeys) {
      const deltas: number[] = [], playedDeltas: number[] = []; let drawn = 0, played = 0;
      for (const r of results) {
        const x = r.cards[key], b = r.cards.blank;
        if (!x || !b) continue;
        if (x.drawn) drawn++;
        if (x.played) { played++; playedDeltas.push(x.score - b.score); }
        deltas.push(x.score - b.score);
      }
      rows.push('  ' + key.padEnd(12) + String(drawn).padStart(6) + String(played).padStart(7) + (sign(mean(deltas)) + 's').padStart(12) + (sign(median(deltas)) + 's').padStart(9) +
        (playedDeltas.length ? sign(mean(playedDeltas)) + 's' : '-').padStart(13) + '   ' + [deltas.filter(d => d < -5).length, deltas.filter(d => Math.abs(d) <= 5).length, deltas.filter(d => d > 5).length].join('/'));
    }
    rows.forEach(r => log(r));
    if (doQuestions) {
      log('');
      log('Questions: in each game one question turn is forced to every question available at that moment (then the bot plays on).');
      log('Seeker gain = how much lower the hider score ends up than the average of all the questions available at that turn. Positive = a better question.');
      log('  question                  forced  seeker gain  median');
      const ids = [...new Set([...REGIONAL_QUESTIONS, ...LOCAL_QUESTIONS].map(q => q.id))];
      const gains = new Map<string, number[]>();
      for (const r of results) {
        const scores = Object.values(r.questions);
        if (scores.length < 2) continue;
        const avg = mean(scores);
        for (const [id, score] of Object.entries(r.questions)) (gains.get(id) ?? gains.set(id, []).get(id)!).push(avg - score);
      }
      const text = new Map([...REGIONAL_QUESTIONS, ...LOCAL_QUESTIONS].map(q => [q.id, q.text]));
      for (const id of ids.sort((a, b) => mean(gains.get(b) ?? []) - mean(gains.get(a) ?? []))) {
        const g = gains.get(id) ?? [];
        log('  ' + id.padEnd(24) + String(g.length).padStart(8) + (sign(mean(g)) + 's').padStart(13) + (sign(median(g)) + 's').padStart(8) + '   ' + (text.get(id) ?? ''));
      }
    }
    writeFileSync(new URL(process.env.SIMCAST === '1' ? './seektopia-sim-cast-report.txt' : './seektopia-sim-abc-report.txt', import.meta.url), out.join('\n') + '\n');
    process.exit(0);
  }
  // Worker: play this shard's games.
  const [w, of] = shard.split('/').map(Number);
  const copies = { time: 6, power: 3, curse: 2 };
  // SIMCAST=1: the tested card is in hand from the start of the search and no other curse is in the deck, so a curse is judged on what it does when cast.
  const cast = process.env.SIMCAST === '1';
  const fullDeck = CARD_SPECS.filter(spec => !cast || spec.kind !== 'curse').flatMap(spec => Array<CardSpec>(spec.key === 'limit' ? 2 : copies[spec.kind]).fill(spec));
  const ids = [...new Set([...REGIONAL_QUESTIONS, ...LOCAL_QUESTIONS].map(q => q.id))];
  const mine = [];
  for (let n = w; n < list.length; n += of) {
    const { seed, cell, trial } = list[n];
    const rng = new Rng(9173 + n * 7919);
    // Three shuffled decks back to back, so the game never reshuffles (a reshuffle would use the game's own random numbers).
    const order = [...rng.shuffle(fullDeck), ...rng.shuffle(fullDeck), ...rng.shuffle(fullDeck)];
    const slot = rng.int(6);
    const deckWith = (card: CardSpec) => order.map((c, i) => i === slot ? card : c);
    const cards: Record<string, { score: number; drawn: boolean; played: boolean } | null> = {};
    let base: Run | null = null;
    for (const card of [BLANK, ...CARD_SPECS.filter(c => cardKeys.includes(c.key))]) {
      const r = cast ? play(seed, cell, trial, { deck: order, card: card === BLANK ? undefined : card.key }) : play(seed, cell, trial, { deck: deckWith(card), slot });
      if (card === BLANK) base = r;
      cards[card.key] = r.stuck ? null : { score: r.score, drawn: cast || r.drawn, played: r.cardPlayed };
    }
    const questions: Record<string, number> = {};
    let at = -1;
    if (doQuestions && base && !base.stuck && base.asked > 0) {
      at = rng.int(base.asked);
      for (const id of ids) {
        const r = play(seed, cell, trial, cast ? { deck: order, force: { at, id } } : { deck: deckWith(BLANK), slot, force: { at, id } });
        if (!r.stuck && r.sequence[at] === id) questions[id] = r.score;
      }
    }
    mine.push({ game: n, slot, at, cards, questions });
  }
  writeFileSync(process.env.SIMOUT!, JSON.stringify(mine));
  process.exit(0);
}
log('Seektopia bot playtest:', SEEDS.length, 'atlases x', PER_SEED, 'hiding settlements, smart hider and seeker bots.');
for (const seed of SEEDS) {
  if (ONLY !== null && seed !== ONLY) continue;
  const f = fixture(seed, 1);
  const hides: number[] = f.g.atlas.cells.filter((c: any) => f.g.canHide(c.id)).map((c: any) => c.id);
  const step = Math.max(1, Math.floor(hides.length / PER_SEED));
  const runs: Run[] = [];
  for (let i = 0; i < hides.length && runs.length < PER_SEED; i += step) {
    try { runs.push(play(seed, hides[i], i)); }
    catch (e) { log('  seed', seed, 'cell', hides[i], 'CRASH', (e as Error).message); }
  }
  all.push(...runs);
  const done = runs.filter(r => !r.stuck);
  const m = median(done.map(r => r.total));
  log('');
  log('Atlas', seed + ':', hides.length, 'hiding settlements; median find', m.toFixed(0) + 's (regional', median(done.map(r => r.regional)).toFixed(0) + 's, local', median(done.map(r => r.local)).toFixed(0) + 's)');
  for (const r of runs) {
    const flag = r.stuck ? 'STUCK ' + r.stuck : r.total > m * 1.5 ? 'HARD (' + (r.total / m).toFixed(1) + 'x)' : r.total < m * 0.5 ? 'EASY (' + (r.total / m).toFixed(1) + 'x)' : '';
    log('  ' + r.name.padEnd(18), ('' + r.total.toFixed(0) + 's').padStart(6), 'reg', r.regional.toFixed(0).padStart(4), 'loc', r.local.toFixed(0).padStart(4),
      'q', String(r.asked).padStart(2), 'towns', String(r.townChecks).padStart(2), 'rej', String(r.rejected), 'trips', String(r.trips.length).padStart(2), 'max wait', Math.max(0, ...r.waits).toFixed(0).padStart(3) + 's', flag);
  }
}
log('');
const done = all.filter(r => !r.stuck);
log('Overall:', all.length, 'games,', done.length, 'finished. Median', median(done.map(r => r.total)).toFixed(0) + 's; regional', median(done.map(r => r.regional)).toFixed(0) + 's; local', median(done.map(r => r.local)).toFixed(0) + 's.');
const waits = all.flatMap(r => r.waits);
log('Departure waits: median', median(waits).toFixed(0) + 's, over 60s:', waits.filter(w => w > 60).length, 'of', waits.length, '; longest', Math.max(0, ...waits).toFixed(0) + 's');
const trips = all.flatMap(r => r.trips);
log('Trip lengths: median', median(trips).toFixed(0) + 's, longest', Math.max(0, ...trips).toFixed(0) + 's');
log('Seeker rides by mode (count, mean seconds):', [...rides].sort((a, b) => b[1] - a[1]).map(([m, n]) => m + ' ' + n + ' (' + (rideSecs.get(m)! / n).toFixed(0) + 's)').join(', '));
log('');
log('Questions the bots chose (asked / ruled something out). Never-split ones are the weak spots:');
for (const [id, s] of [...questionStats].sort((a, b) => b[1].asked - a[1].asked))
  log('  ' + id.padEnd(28), String(s.asked).padStart(4), String(s.split).padStart(4), s.asked && s.split / s.asked < 0.5 ? '  WEAK (' + (100 * s.split / s.asked).toFixed(0) + '% useful)' : '');
const best = new Map<string, number>();
for (const r of all) for (const id of r.useless) best.set(id, (best.get(id) ?? 0) + 1);
if (best.size) {
  log('Best available question still split nothing (bot gave up asking):');
  for (const [id, n] of [...best].sort((a, b) => b[1] - a[1]).slice(0, 12)) log('  ' + id.padEnd(28), n + 'x');
}
if (process.env.SIM_REPORT !== 'off') writeFileSync(new URL('./seektopia-sim-report.txt', import.meta.url), out.join('\n') + '\n');
