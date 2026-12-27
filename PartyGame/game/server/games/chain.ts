// Chain of Custody — hidden-team telephone with drawings.
//
// Setup
//  - A lineup of 8 suspects, each with K details (hat, pet, ride…). One suspect is the murderer.
//  - Players split into a good team and an evil team (murderer + accomplices) by the table below.
//    Evil players know each other and see the lineup (and the real suspect) from the start; good players
//    only learn the lineup at the accusation.
//  - Every player gets one TRUE clue: one detail of the real suspect. Details are dealt round-robin so
//    several players usually hold the same detail (redundancy).
//
// Chains
//  - Every clue starts a chain. Links alternate draw → describe → draw. Each link sees
//    only the link before it. Routing is a Latin square: every stage is a permutation of the players, so
//    everyone does the same amount of work, no player appears twice in a chain, and the router retries
//    until at least one chain is untouched by the evil team (and at least one is touched).
//
// Accusation
//  1. Silent accusation: everyone picks a suspect from the final links alone. Good wins if a strict
//     majority of ALL good players picked the real suspect (evil votes are cast but not counted).
//  2. If that fails (and the second chance is on): the real suspect is revealed, every chain is replayed
//     link by link with its authors, the room talks, and everyone picks exactly E players (E = evil count,
//     public). The E most-voted players are accused; a tie at the boundary goes to a runoff; a runoff that
//     is still tied means the evil team escapes. Good wins only if the accused set IS the evil team.
import { adultOk, adultOnly, type Rating } from '../../shared/types';
import { nextBotStrokes } from '../framework/bot-doodles';
import { botDumb, botGood } from '../framework/bots';
import { cleanText } from '../../shared/text';
import type { Rng } from '../../shared/rng';
import { BaseGame, FOUND_MS, GameError, assignRoles, tally, type GameContext, type GameModule } from '../framework/game';
import { seen } from '../seen';
import { CATEGORIES, CATEGORY_BY_KEY, CRIMES, SUSPECT_NAMES, narrowCategory, type AttrCategory } from './chain-content';

export type ChainRole = 'murderer' | 'accomplice' | 'detective';
type LinkKind = 'draw' | 'write';

/** Good / evil split by player count, from the design brief. */
export const TEAM_TABLE: Record<number, [number, number]> = {
  // 4 players: a lone murderer. With 3-link chains each player misses exactly one chain, so one chain is always clean.
  4: [3, 1],
  5: [3, 2],
  6: [4, 2],
  7: [4, 3],
  8: [5, 3],
  9: [5, 4],
  10: [6, 4],
  11: [6, 5],
  12: [7, 5],
};

export function evilCount(n: number, adjust = 0): number {
  const base = TEAM_TABLE[Math.max(4, Math.min(12, n))]?.[1] ?? Math.round(n * 0.4);
  // Evil is never zero and always a strict minority.
  return Math.max(1, Math.min(Math.ceil(n / 2) - 1, base + adjust));
}

const LINEUP = 8;
const WRITE_TIME = 25;
const ACCUSE_TIME = 75;
const HUNT_TIME = 45;
const RUNOFF_TIME = 30;
const MAX_TEXT = 80;

export interface Suspect {
  name: string;
  attrs: Record<string, string>; // category key -> option key
}

interface Link {
  by: string;
  kind: LinkKind;
  pad?: string;
  text?: string;
  missing: boolean;
}

interface Chain {
  owner: string;
  cat: string;
  /** route[s] = player handling stage s. */
  route: string[];
  links: Link[];
}

/**
 * Latin-square routing. route[c][s] = player index for chain c at stage s.
 * Each stage is a permutation (equal work), players in a chain are distinct, chain c starts with player c.
 * Retries until at least one chain has no evil player at all and at least one has an evil player.
 * Second pass: when `stages` is longer than `lap` (distinct players per chain), the extra stages go back
 * through the same lap players in a fresh order, never handing a link straight back to its author.
 * Every stage is still a permutation, so the work stays equal.
 */
export function routeChains(n: number, stages: number, evil: boolean[], rng: Rng, attempts = 400, lap = stages): { route: number[][]; clean: number } {
  const s = Math.min(stages, n, lap);
  let best: number[][] | null = null,
    bestClean = -1;
  const pool = Array.from({ length: n - 1 }, (_, i) => i + 1);
  for (let a = 0; a < attempts; a++) {
    const offs = [0, ...rng.sample(pool, s - 1)];
    const first = offs.slice();
    while (offs.length < stages) {
      // Each extra lap visits every lap player once (no repeats within the lap), never the previous author.
      const lapStart = s + Math.floor((offs.length - s) / s) * s;
      const used = offs.slice(lapStart);
      const prev = offs[offs.length - 1];
      const fresh = first.filter((o) => o !== prev && !used.includes(o));
      offs.push(rng.pick(fresh.length ? fresh : first.filter((o) => o !== prev)));
    }
    const route = Array.from({ length: n }, (_, c) => offs.map((o) => (c + o) % n));
    const clean = route.filter((r) => r.every((p) => !evil[p])).length;
    const touched = n - clean;
    const ok = clean >= 1 && touched >= 1;
    if (ok) return { route, clean };
    if (clean > bestClean) [best, bestClean] = [route, clean];
  }
  return { route: best!, clean: bestClean };
}

/**
 * Builds a lineup where only the real suspect matches every detail that was dealt as a clue.
 * Every other suspect differs from the real one in exactly two dealt details where it can (three only if it must),
 * so the whole lineup looks alike and a single bent clue really matters. The frame target is one of them.
 */
export function buildLineup(cats: AttrCategory[], covered: string[], rng: Rng, size = LINEUP): { suspects: Suspect[]; culprit: number; frame: number } {
  const names = rng.sample(SUSPECT_NAMES, size);
  const pickAttrs = () => Object.fromEntries(cats.map((c) => [c.key, rng.pick(c.options).key]));
  const real = pickAttrs();
  const diffs = (a: Record<string, string>) => covered.filter((k) => a[k] !== real[k]).length;
  const shares = (a: Record<string, string>) => cats.some((c) => a[c.key] === real[c.key]);
  const sig = (a: Record<string, string>) => cats.map((c) => a[c.key]).join('|');
  const seen = new Set([sig(real)]);
  // Frame target: the real suspect with exactly two dealt details changed.
  const frameAttrs = { ...real };
  const swap = rng.sample(covered, Math.min(2, covered.length));
  for (const k of swap) frameAttrs[k] = rng.pick(cats.find((c) => c.key === k)!.options.filter((x) => x.key !== real[k])).key;
  seen.add(sig(frameAttrs));
  const others: Record<string, string>[] = [];
  const free = cats.filter((c) => !covered.includes(c.key));
  for (let tries = 0; others.length < size - 2 && tries < 5000; tries++) {
    // Start from the real suspect and change exactly two dealt details (three after many tries), plus the odd
    // undealt one, so every suspect is a near-miss of the real one.
    const a = { ...real };
    const n = Math.min(covered.length, tries < 3000 ? 2 : 3);
    for (const k of rng.sample(covered, n)) a[k] = rng.pick(cats.find((c) => c.key === k)!.options.filter((x) => x.key !== real[k])).key;
    for (const c of free) if (rng.chance(0.4)) a[c.key] = rng.pick(c.options).key;
    if (diffs(a) < Math.min(2, covered.length) || !shares(a) || seen.has(sig(a))) continue;
    seen.add(sig(a));
    others.push(a);
  }
  const all = rng.shuffle([real, frameAttrs, ...others]);
  return {
    suspects: all.map((attrs, i) => ({ name: names[i], attrs })),
    culprit: all.indexOf(real),
    frame: all.indexOf(frameAttrs),
  };
}

/** Accused set from the hunt vote: top `k` by votes. Returns the players tied at the boundary when it is not clear. */
export function huntResult(votes: string[][], k: number): { accused: string[]; tied: string[]; slots: number } {
  const t = tally(votes.flat());
  if (t.length === 0) return { accused: [], tied: [], slots: k };
  if (t.length <= k) return { accused: t.map((x) => x.option), tied: [], slots: 0 };
  const cut = t[k - 1].count;
  if (t[k].count !== cut) return { accused: t.slice(0, k).map((x) => x.option), tied: [], slots: 0 };
  const sure = t.filter((x) => x.count > cut).map((x) => x.option);
  return { accused: sure, tied: t.filter((x) => x.count === cut).map((x) => x.option), slots: k - sure.length };
}

export class ChainOfCustody extends BaseGame {
  roles = new Map<string, ChainRole>();
  evil: string[] = [];
  cats: AttrCategory[] = [];
  suspects: Suspect[] = [];
  culprit = 0;
  frame = 0;
  crime = '';
  villain: string;
  /** Small rooms (4-5) play two short cases instead of looping each chain back through the same players. */
  cases = 1;
  caseNo = 1;
  pastAwards: { title: string; playerId: string; detail: string; icon: string }[] = [];
  earnedAch = new Map<string, Set<string>>();
  clues = new Map<string, string>(); // player -> category key
  chains: Chain[] = [];
  stages = 0;
  stage = -1;
  kinds: LinkKind[] = [];
  /** player -> chain index for the current stage. */
  task = new Map<string, number>();
  pads = new Map<string, string>(); // player -> pad for the current stage
  done = new Set<string>();
  ready = new Set<string>();
  accuseVotes = new Map<string, number>();
  goodWonAccuse = false;
  reviewIndex = -1;
  huntVotes = new Map<string, string[]>();
  runoffVotes = new Map<string, string[]>();
  hunt: { accused: string[]; tied: string[]; slots: number } | null = null;
  runoff: { tied: string[]; slots: number } | null = null;
  accused: string[] = [];
  winner: 'good' | 'evil' | null = null;
  how = '';
  deltas: Record<string, number> = {};
  botStrokes = new Map<string, number>();

  constructor(ctx: GameContext) {
    super(ctx);
    const ids = ctx.ids();
    const n = ids.length;
    const s = ctx.settings;
    const mature = adultOk(ctx.global.rating);
    this.villain = mature ? 'murderer' : 'culprit';
    // Auto: two cases at 4-5 players, where one lap is only 2-3 links long.
    const want = Number(s.cases) || 0;
    this.cases = want ? Math.max(1, Math.min(2, want)) : n <= 5 ? 2 : 1;
    this.setupCase();
    ctx.narrate(
      `Welcome to Chain of Custody. ${this.cases > 1 ? 'Two cases tonight. Case one. ' : ''}${this.crime} Everyone has one true clue. Pass it along carefully. Some of you won't.`,
      true,
    );
    this.go('intro', 12, () => this.startRoles(), { fixed: true });
  }

  /** Fresh roles, crime, clues, lineup and chains for one case. */
  private setupCase() {
    const ctx = this.ctx;
    const ids = ctx.ids();
    const n = ids.length;
    const s = ctx.settings;
    const mature = adultOk(ctx.global.rating);
    // New to this group first; once it has had them all, start over.
    const crimes = mature ? CRIMES.mature : CRIMES.family, had = ctx.used('chain');
    if (crimes.every((c) => had.has(c))) for (const c of crimes) if (c !== this.crime) had.delete(c);
    this.crime = ctx.rng.pick(seen.freshest('chain', crimes.filter((c) => !had.has(c)), (c) => c));
    had.add(this.crime);
    seen.add('chain', [this.crime]);

    // Roles
    const e = evilCount(n, Number(s.evil) || 0);
    const forced: Record<string, ChainRole> = {};
    for (const [id, r] of Object.entries(ctx.forcedRoles)) {
      const role = r === 'evil' ? 'accomplice' : r === 'good' ? 'detective' : r;
      if (role === 'murderer' || role === 'accomplice' || role === 'detective') forced[id] = role;
    }
    this.roles = assignRoles<ChainRole>(ids, [['murderer', 1], ['accomplice', e - 1]], 'detective', ctx.rng, forced);
    this.evil = ids.filter((id) => this.roles.get(id) !== 'detective');

    // Clues and lineup
    const k = Math.max(3, Math.min(6, Number(s.attributes) || 5));
    this.cats = ctx.rng.sample(CATEGORIES, k).map((c) => narrowCategory(c, (xs) => ctx.rng.pick(xs)));
    const dealOrder = ctx.rng.shuffle(ids);
    this.clues.clear();
    dealOrder.forEach((id, i) => this.clues.set(id, this.cats[i % k].key));
    const covered = [...new Set(this.clues.values())];
    const lineup = buildLineup(this.cats, covered, ctx.rng);
    this.suspects = lineup.suspects;
    this.culprit = lineup.culprit;
    this.frame = lineup.frame;

    // Chains
    // A lap longer than the good team could never avoid the evil team, so each chain's distinct players are capped
    // there (one pass, no looping back). Small rooms make up for the short chains by playing two cases.
    // Auto: 4 links for 6-8, 5 for 9+, as long as the lap allows.
    const autoStages = n <= 8 ? 4 : 5;
    const lap = Math.max(2, n - this.evil.length);
    this.stages = Math.max(2, Math.min(lap, Number(s.stages) || autoStages));
    this.kinds = Array.from({ length: this.stages }, (_, i) => (i % 2 === 0 ? 'draw' : 'write'));
    const { route } = routeChains(n, this.stages, ids.map((id) => this.evil.includes(id)), ctx.rng, 400, lap);
    this.chains = ids.map((owner, c) => ({ owner, cat: this.clues.get(owner)!, route: route[c].map((p) => ids[p]), links: [] }));
  }

  /** Clears everything one case leaves behind before the next one. */
  private resetCase() {
    this.stage = -1;
    this.task.clear();
    this.pads.clear();
    this.done.clear();
    this.ready.clear();
    this.accuseVotes.clear();
    this.goodWonAccuse = false;
    this.reviewIndex = -1;
    this.huntVotes.clear();
    this.runoffVotes.clear();
    this.hunt = null;
    this.runoff = null;
    this.accused = [];
    this.winner = null;
    this.how = '';
    this.deltas = {};
    this.botStrokes.clear();
  }

  // ---------- helpers ----------
  private isEvil(id: string) {
    return this.evil.includes(id);
  }
  private good() {
    return this.ctx.ids().filter((id) => !this.isEvil(id));
  }
  private realValue(cat: string) {
    return this.suspects[this.culprit].attrs[cat];
  }
  private optionLabel(cat: string, key: string) {
    return CATEGORY_BY_KEY[cat].options.find((x) => x.key === key)?.label ?? key;
  }
  clueText(cat: string) {
    const c = CATEGORY_BY_KEY[cat];
    const who = `the ${this.villain}`;
    return c.clue.replace('{Who}', who[0].toUpperCase() + who.slice(1)).replace('{who}', who).replace('{v}', this.optionLabel(cat, this.realValue(cat)));
  }
  private award(id: string, pts: number) {
    if (!pts) return;
    this.ctx.addScore(id, pts);
    this.deltas[id] = (this.deltas[id] ?? 0) + pts;
  }

  // ---------- flow ----------
  private startRoles() {
    this.ready.clear();
    this.ctx.narrate('Check your phone, secretly. You have a role and one true clue.', true);
    this.go('roles', 20, () => this.nextStage());
  }

  private nextStage(): void {
    this.stage++;
    if (this.stage >= this.stages) return this.startAccuse();
    this.done.clear();
    this.task.clear();
    this.pads.clear();
    this.botStrokes.clear();
    const kind = this.kinds[this.stage];
    this.chains.forEach((ch, c) => {
      const p = ch.route[this.stage];
      if (!p) return;
      this.task.set(p, c);
      if (kind === 'draw') this.pads.set(p, this.ctx.pads.create(p, { inkMax: null }));
    });
    const first = this.stage === 0;
    this.ctx.narrate(
      first ? 'Draw your clue. No letters or numbers!' : kind === 'draw' ? 'Draw what you were handed.' : 'Describe the drawing in a few words.',
      true,
      first ? 'start' : undefined,
    );
    this.ctx.sfx('start');
    this.go('link', kind === 'draw' ? Number(this.ctx.settings.drawTime) || 45 : WRITE_TIME, () => this.endStage());
  }

  /** What the player working on chain `c` at the current stage is shown. */
  private inputFor(c: number): { kind: 'clue' | 'draw' | 'text'; pad?: string; text?: string; lost?: boolean } {
    const ch = this.chains[c];
    for (let i = this.stage - 1; i >= 0; i--) {
      const l = ch.links[i];
      if (l && !l.missing) return l.kind === 'draw' ? { kind: 'draw', pad: l.pad } : { kind: 'text', text: l.text };
    }
    // Stage 0, or every earlier link went missing: work from the original written clue.
    return { kind: 'clue', text: this.clueText(ch.cat), lost: this.stage > 0 };
  }

  private submitText(id: string, raw: unknown) {
    if (this.phase !== 'link' || this.kinds[this.stage] !== 'write') throw new GameError('Not describing right now.');
    const c = this.task.get(id);
    if (c === undefined) throw new GameError('You have nothing to describe.');
    if (this.done.has(id)) throw new GameError('Already sent.');
    const text = cleanText(raw, MAX_TEXT);
    if (!text) throw new GameError('Write a short description.');
    this.chains[c].links[this.stage] = { by: id, kind: 'write', text, missing: false };
    this.markDone(id);
  }

  private submitDrawing(id: string) {
    if (this.phase !== 'link' || this.kinds[this.stage] !== 'draw') throw new GameError('Not drawing right now.');
    if (this.done.has(id)) throw new GameError('Already sent.');
    const pad = this.pads.get(id);
    if (!pad) throw new GameError('You have nothing to draw.');
    if (this.ctx.pads.isBlank(pad)) throw new GameError('Draw something first!');
    this.ctx.pads.lock(pad);
    this.markDone(id);
  }

  private markDone(id: string) {
    this.done.add(id);
    this.ctx.update();
    if (this.allIn(this.done)) {
      const seq = this.phaseSeq;
      this.ctx.after(400, () => this.phaseSeq === seq && this.endStage());
    }
  }

  private endStage() {
    if (this.phase !== 'link') return;
    const kind = this.kinds[this.stage];
    this.chains.forEach((ch, c) => {
      const p = ch.route[this.stage];
      if (!p) return;
      if (kind === 'draw') {
        const pad = this.pads.get(p)!;
        this.ctx.pads.lock(pad);
        ch.links[this.stage] = { by: p, kind, pad, missing: this.ctx.pads.isBlank(pad) };
      } else if (!ch.links[this.stage]) {
        ch.links[this.stage] = { by: p, kind, missing: true };
      }
      void c;
    });
    this.nextStage();
  }

  /** The newest surviving link of a chain — what the room sees at the accusation. */
  private finalLink(ch: Chain): Link | null {
    for (let i = ch.links.length - 1; i >= 0; i--) if (ch.links[i] && !ch.links[i].missing) return ch.links[i];
    return null;
  }

  private startAccuse() {
    this.accuseVotes.clear();
    this.ctx.narrate(`Here is the evidence, and here are the suspects. In total silence, pick the ${this.villain}.`, true, 'vote');
    this.ctx.sfx('reveal');
    this.go('accuse', this.scaled(ACCUSE_TIME, 5), () => this.endAccuse());
  }

  private endAccuse() {
    if (this.phase !== 'accuse') return;
    const good = this.good();
    const right = good.filter((id) => this.accuseVotes.get(id) === this.culprit);
    this.goodWonAccuse = right.length * 2 > good.length;
    // Spotting the culprit is worth more the fewer teammates did: 300, +100 for each good player who missed.
    for (const id of right) this.award(id, 300 + 100 * (good.length - right.length));
    const name = this.suspects[this.culprit].name;
    this.ctx.narrate('The votes are in.', true);
    this.ctx.sfx('drum');
    // The TV's spotlight takes its time finding them, so the name waits for it.
    this.ctx.after(FOUND_MS, () => {
      if (this.phase !== 'accuseReveal') return;
      this.ctx.sfx(this.goodWonAccuse ? 'win' : 'buzz');
      this.ctx.narrate(this.goodWonAccuse ? `Most of the good team picked ${name}, and that's right! Case closed.` : `The ${this.villain} was ${name}. Not enough of the good team saw it.${this.ctx.settings.secondChance === false ? '' : ' Someone bent the evidence. Time to find out who.'}`, false, this.goodWonAccuse ? 'caught' : 'escaped');
    });
    this.go('accuseReveal', 10, () => this.afterAccuse(), { fixed: true });
  }

  private afterAccuse() {
    // A correct accusation still replays the chains (so everyone sees how the evidence travelled), then ends.
    if (this.goodWonAccuse) {
      this.reviewIndex = -1;
      return this.nextReview();
    }
    if (this.ctx.settings.secondChance === false) return this.finishGame('evil', 'The good team could not agree on the real suspect.');
    this.reviewIndex = -1;
    this.nextReview();
  }

  private reviewSeconds(ch: Chain) {
    return 4 + 2.5 * ch.links.length;
  }

  private nextReview(): void {
    this.reviewIndex++;
    const ch = this.chains[this.reviewIndex];
    if (!ch) return this.goodWonAccuse ? this.finishGame('good', 'The good team named the real suspect at the first accusation.') : this.startDebate();
    if (this.reviewIndex === 0)
      this.ctx.narrate(this.goodWonAccuse ? 'Here are the full chains. See who tried to bend the evidence.' : 'Now the full chains. Watch where the evidence changed, and who changed it.', true);
    this.go('review', this.reviewSeconds(ch), () => this.nextReview(), { fixed: true });
  }

  private startDebate() {
    if (this.ctx.settings.discussion === false) return this.startHunt();
    this.ctx.narrate(`Talk it over. There are ${this.evil.length} evil players. Who bent the evidence?`, true, 'talk');
    this.go('debate', this.scaled(60, 5), () => this.startHunt());
  }

  private startHunt() {
    this.huntVotes.clear();
    this.ctx.narrate(`Pick exactly ${this.evil.length} players: the whole evil team.`, true);
    this.go('hunt', this.scaled(HUNT_TIME, 2), () => this.endHunt());
  }

  private submitHunt(id: string, picks: unknown, runoff: boolean) {
    const want = runoff ? this.runoff!.slots : this.evil.length;
    const allowed = runoff ? this.runoff!.tied : this.ctx.ids();
    const store = runoff ? this.runoffVotes : this.huntVotes;
    if (store.has(id)) throw new GameError('Already voted.');
    if (!Array.isArray(picks)) throw new GameError(`Pick ${want}.`);
    const set = [...new Set(picks.filter((p): p is string => typeof p === 'string'))];
    if (set.length !== want) throw new GameError(`Pick exactly ${want}.`);
    if (set.some((p) => !allowed.includes(p))) throw new GameError('Pick from the list.');
    if (set.includes(id)) throw new GameError("You can't pick yourself.");
    store.set(id, set);
    this.ctx.update();
    if (this.allIn(store)) {
      const seq = this.phaseSeq;
      this.ctx.after(400, () => this.phaseSeq === seq && (runoff ? this.endRunoff() : this.endHunt()));
    }
  }

  private endHunt() {
    if (this.phase !== 'hunt') return;
    this.hunt = huntResult([...this.huntVotes.values()], this.evil.length);
    // Good players: 250 per evil player named, +300 for naming the whole evil team exactly. Evil players lose
    // 75 for every good player who named them. Being named while good costs nothing.
    this.scoreBallots(this.huntVotes, 250, 300);
    this.runoff = this.hunt.tied.length ? { tied: this.hunt.tied, slots: this.hunt.slots } : null;
    this.accused = this.hunt.accused;
    this.ctx.narrate('The votes are in.', true);
    this.ctx.sfx('drum');
    this.go('huntReveal', 9, () => (this.runoff ? this.startRunoff() : this.judgeHunt()), { fixed: true });
    // Not before the spotlight has found them.
    const seq = this.phaseSeq;
    this.ctx.after(FOUND_MS, () => {
      if (this.phaseSeq !== seq || this.phase !== 'huntReveal') return;
      const tie = this.runoff, names = this.accused.map((id) => this.ctx.name(id));
      if (tie) this.ctx.narrate(`It's a tie. ${tie.tied.length} players are tied for ${tie.slots} ${tie.slots === 1 ? 'spot' : 'spots'}. Runoff!`, false, 'tie');
      else if (names.length) this.ctx.narrate(`You’re accusing ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}.`);
    });
  }

  private startRunoff() {
    this.runoffVotes.clear();
    this.go('runoff', this.scaled(RUNOFF_TIME, 2), () => this.endRunoff());
  }

  private endRunoff() {
    if (this.phase !== 'runoff' || !this.runoff) return;
    // The runoff counts too: 150 per evil player picked from the tied list, -75 per good vote for an evil player.
    this.scoreBallots(this.runoffVotes, 150, 0);
    const r = huntResult([...this.runoffVotes.values()], this.runoff.slots);
    const filtered = { accused: r.accused.filter((p) => this.runoff!.tied.includes(p)), tied: r.tied };
    if (r.tied.length || filtered.accused.length < this.runoff.slots) {
      this.accused = [...this.accused, ...filtered.accused];
      return this.finishGame('evil', 'The runoff was still tied, so the evil team slipped away.');
    }
    this.accused = [...this.accused, ...filtered.accused];
    this.runoff = null;
    this.judgeHunt();
  }

  private scoreBallots(votes: Map<string, string[]>, perHit: number, exactBonus: number) {
    for (const [id, picks] of votes) {
      if (this.isEvil(id)) continue;
      const hits = picks.filter((p) => this.isEvil(p));
      this.award(id, perHit * hits.length + (exactBonus && hits.length === this.evil.length && picks.length === hits.length ? exactBonus : 0));
      for (const e of hits) this.award(e, -75);
    }
  }

  private judgeHunt() {
    const caught = this.accused.length === this.evil.length && this.evil.every((id) => this.accused.includes(id));
    const n = this.accused.filter((id) => this.isEvil(id)).length;
    if (caught) this.finishGame('good', 'The good team named the whole evil team.');
    else this.finishGame('evil', `The good team accused the wrong people (${n} of ${this.evil.length} evil players caught).`);
  }

  private finishGame(winner: 'good' | 'evil', how: string) {
    this.winner = winner;
    this.how = how;
    this.ctx.playtest?.record('case-result', {
      case: this.caseNo, winner, correctAccusation: this.goodWonAccuse, evilPlayers: this.evil.length,
      accusationVotes: this.accuseVotes.size, huntVoters: this.huntVotes.size,
      chains: this.chains.map(chain => ({ total: chain.route.length, missing: chain.links.filter(link => link?.missing).length })),
    });
    // Team bonuses are kept below what sharp individual play earns, so a good detective on a losing team can still
    // outscore the evil players who beat them.
    if (winner === 'good') for (const id of this.good()) this.award(id, this.goodWonAccuse ? 600 : 400);
    else for (const id of this.evil) this.award(id, this.roles.get(id) === 'murderer' ? 700 : 600);
    const murderer = this.evil.find((id) => this.roles.get(id) === 'murderer')!;
    this.ctx.narrate(
      winner === 'good' ? `Case closed! The ${this.villain} was ${this.ctx.name(murderer)}.` : `The evil team gets away with it! ${this.ctx.name(murderer)} was the ${this.villain} all along.`,
      true,
      winner === 'good' ? 'win' : 'lose',
    );
    this.ctx.sfx(winner === 'good' ? 'win' : 'lose');
    this.go('verdict', 12, () => this.end(), { fixed: true });
  }

  private end() {
    const awards = [];
    const good = this.good();
    const sharp = good.filter((id) => this.accuseVotes.get(id) === this.culprit);
    if (sharp.length) awards.push({ title: 'First Hunch', playerId: this.ctx.rng.pick(sharp), detail: `Picked ${this.suspects[this.culprit].name} at the first accusation.`, icon: '🔎' });
    if (this.huntVotes.size) {
      const t = new Map(tally([...this.huntVotes.values()].flat()).map((x) => [x.option, x.count]));
      const ghost = this.evil.slice().sort((a, b) => (t.get(a) ?? 0) - (t.get(b) ?? 0))[0];
      if (ghost) awards.push({ title: 'Smooth Operator', playerId: ghost, detail: `Evil, and only ${t.get(ghost) ?? 0} ${(t.get(ghost) ?? 0) === 1 ? 'vote' : 'votes'} against them.`, icon: '🎭' });
      const framed = good.slice().sort((a, b) => (t.get(b) ?? 0) - (t.get(a) ?? 0))[0];
      if (framed && (t.get(framed) ?? 0) > 0) awards.push({ title: 'Wrongly Accused', playerId: framed, detail: `Innocent, but ${t.get(framed)} people voted for them.`, icon: '😇' });
    }
    // Faithful courier: a good player whose every link in a clean chain kept the truth is hard to judge
    // automatically, so the last award celebrates the murderer instead.
    const murderer = this.evil.find((id) => this.roles.get(id) === 'murderer')!;
    awards.push({ title: this.winner === 'evil' ? 'Got Away With It' : 'Caught Red-Handed', playerId: murderer, detail: `The ${this.villain}, secretly ${this.suspects[this.culprit].name} all along.`, icon: this.winner === 'evil' ? '🏃' : '🚔' });
    const huntCounts = new Map(tally([...this.huntVotes.values()].flat()).map((x) => [x.option, x.count]));
    const unanimousGood = this.goodWonAccuse && good.length > 0 && good.every((g) => this.accuseVotes.get(g) === this.culprit);
    for (const id of this.ctx.ids()) {
      const evil = this.evil.includes(id);
      const give = (aid: string) => {
        if (!this.earnedAch.has(id)) this.earnedAch.set(id, new Set());
        this.earnedAch.get(id)!.add(aid);
      };
      if (this.winner === 'good' && !evil && unanimousGood) give('cc_hunch');
      if (this.winner === 'evil' && evil && (huntCounts.get(id) ?? 0) === 0) give('cc_saboteur');
      const ballot = this.huntVotes.get(id) ?? [];
      const exactHunt = ballot.length === this.evil.length && this.evil.every((e) => ballot.includes(e));
      if (this.winner === 'good' && !this.goodWonAccuse && !evil && exactHunt) give('cc_dragnet');
    }
    const verdict = this.winner === 'good' ? `Good team wins! ${this.how}` : `Evil team wins! ${this.how}`;
    if (this.cases > 1) {
      for (const a of awards) a.detail = `Case ${this.caseNo}: ${a.detail}`;
      this.pastAwards.push(...awards);
    }
    if (this.caseNo < this.cases) {
      this.caseNo++;
      this.resetCase();
      this.setupCase();
      this.ctx.narrate(`Case ${this.caseNo}. New roles, new clues. ${this.crime}`, true);
      this.go('intro', 10, () => this.startRoles(), { fixed: true });
      return;
    }
    if (this.cases > 1) awards.splice(0, awards.length, ...this.pastAwards);
    const evilSide = (id: string) => this.evil.includes(id);
    const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
      { label: 'Score', value: this.ctx.scores.get(id) ?? 0 },
      { label: 'Last role', value: `${String(this.roles.get(id) ?? '?')} (${evilSide(id) ? 'evil' : 'good'})` },
      { label: 'Your side', value: (this.winner === 'evil') === evilSide(id) ? 'Won' : 'Lost' },
      ...(evilSide(id) ? [] : [{ label: 'First accusation', value: this.accuseVotes.get(id) === this.culprit ? 'Right' : 'Wrong' }]),
    ]]));
    const achievements = Object.fromEntries([...this.earnedAch].map(([id, s]) => [id, [...s]]));
    this.ctx.finish({ headline: this.winner === 'good' ? `The good team caught the ${this.villain}` : `The ${this.villain} got away with it`, awards, verdict, stats, achievements });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    switch (type) {
      case 'ready':
        if (this.phase !== 'roles') throw new GameError('Not now.');
        this.ready.add(id);
        this.ctx.update();
        if (this.allIn(this.ready)) {
          const seq = this.phaseSeq;
          this.ctx.after(500, () => this.phaseSeq === seq && this.nextStage());
        }
        return;
      case 'draw':
        return this.submitDrawing(id);
      case 'write':
        return this.submitText(id, data?.text);
      case 'accuse': {
        if (this.phase !== 'accuse') throw new GameError('Not accusing right now.');
        if (this.accuseVotes.has(id)) throw new GameError('Already voted.');
        const i = Number(data?.suspect);
        if (!Number.isInteger(i) || i < 0 || i >= this.suspects.length) throw new GameError('Pick a suspect.');
        this.accuseVotes.set(id, i);
        this.ctx.update();
        if (this.allIn(this.accuseVotes)) {
          const seq = this.phaseSeq;
          this.ctx.after(500, () => this.phaseSeq === seq && this.endAccuse());
        }
        return;
      }
      case 'hunt':
        if (this.phase !== 'hunt') throw new GameError('Not voting right now.');
        return this.submitHunt(id, data?.players, false);
      case 'runoff':
        if (this.phase !== 'runoff') throw new GameError('Not voting right now.');
        return this.submitHunt(id, data?.players, true);
    }
    throw new GameError('Unknown action.');
  }

  advance() {
    switch (this.phase) {
      case 'intro':
        return this.startRoles();
      case 'roles':
        return this.nextStage();
      case 'link':
        return this.endStage();
      case 'accuse':
        return this.endAccuse();
      case 'accuseReveal':
        return this.afterAccuse();
      case 'review':
        return this.nextReview();
      case 'debate':
        return this.startHunt();
      case 'hunt':
        return this.endHunt();
      case 'huntReveal':
        return this.runoff ? this.startRunoff() : this.judgeHunt();
      case 'runoff':
        return this.endRunoff();
      case 'verdict':
        return this.end();
    }
  }

  /** Host "skip" during the chain review jumps straight to the discussion. */
  skip() {
    if (this.phase === 'review') {
      this.reviewIndex = this.chains.length;
      return this.nextReview();
    }
    this.advance();
  }

  onLeave() {
    const stores: Record<string, { has(id: string): boolean }> = { roles: this.ready, link: this.done, accuse: this.accuseVotes, hunt: this.huntVotes, runoff: this.runoffVotes };
    const store = stores[this.phase];
    if (store && this.allIn(store)) {
      const seq = this.phaseSeq;
      this.ctx.after(300, () => this.phaseSeq === seq && this.advance());
    }
  }

  // ---------- views ----------
  private suspectsView() {
    return this.suspects.map((s, i) => ({
      i,
      name: s.name,
      attrs: this.cats.map((c) => {
        const opt = c.options.find((x) => x.key === s.attrs[c.key])!;
        return { cat: c.name, label: opt.label, emoji: opt.emoji, kind: c.key, key: opt.key };
      }),
    }));
  }

  private linkView(l: Link | null | undefined) {
    if (!l) return null;
    return { by: l.by, kind: l.kind, pad: l.missing ? undefined : l.pad, text: l.missing ? undefined : l.text, missing: l.missing };
  }

  private chainsView(withAuthors: boolean) {
    return this.chains.map((ch, c) => ({
      n: c + 1,
      owner: withAuthors ? ch.owner : undefined,
      clue: withAuthors ? this.clueText(ch.cat) : undefined,
      links: withAuthors ? ch.links.map((l) => this.linkView(l)) : undefined,
      final: withAuthors ? undefined : (() => {
        const f = this.finalLink(ch);
        return f ? { kind: f.kind, pad: f.pad, text: f.text } : null;
      })(),
    }));
  }

  private accuseTally() {
    const counts = Array(this.suspects.length).fill(0);
    for (const v of this.accuseVotes.values()) counts[v]++;
    return counts;
  }

  screenView() {
    const base = { phase: this.phase, villain: this.villain, crime: this.crime, evilCount: this.evil.length, players: this.ctx.ids().length, caseNo: this.caseNo, cases: this.cases };
    switch (this.phase) {
      case 'intro':
        return { ...base, stages: this.stages, kinds: this.kinds };
      case 'roles':
        return { ...base, done: [...this.ready] };
      case 'link':
        return { ...base, stage: this.stage, stages: this.stages, kind: this.kinds[this.stage], kinds: this.kinds, done: [...this.done] };
      case 'accuse':
        return { ...base, suspects: this.suspectsView(), evidence: this.chainsView(false), done: [...this.accuseVotes.keys()] };
      case 'accuseReveal':
        return { ...base, suspects: this.suspectsView(), evidence: this.chainsView(false), counts: this.accuseTally(), culprit: this.culprit, goodWon: this.goodWonAccuse, secondChance: this.ctx.settings.secondChance !== false };
      case 'review': {
        const all = this.chainsView(true);
        return { ...base, culprit: this.culprit, suspect: this.suspectsView()[this.culprit], chain: all[this.reviewIndex], goodWon: this.goodWonAccuse, n: this.reviewIndex + 1, total: this.chains.length, links: this.chains[this.reviewIndex].links.length };
      }
      case 'debate':
      case 'hunt':
        return { ...base, culprit: this.culprit, suspect: this.suspectsView()[this.culprit], chains: this.chainsView(true), done: this.phase === 'hunt' ? [...this.huntVotes.keys()] : undefined };
      case 'huntReveal':
      case 'runoff':
        return {
          ...base,
          counts: Object.fromEntries(tally([...this.huntVotes.values()].flat()).map((x) => [x.option, x.count])),
          accused: this.hunt?.accused ?? [],
          tied: this.runoff?.tied ?? [],
          slots: this.runoff?.slots ?? 0,
          done: this.phase === 'runoff' ? [...this.runoffVotes.keys()] : undefined,
        };
      case 'verdict':
        return {
          ...base,
          winner: this.winner,
          how: this.how,
          evil: this.evil,
          murderer: this.evil.find((id) => this.roles.get(id) === 'murderer'),
          accused: this.accused,
          culprit: this.culprit,
          suspect: this.suspectsView()[this.culprit],
          deltas: this.deltas,
        };
    }
    return base;
  }

  /** What only this player may know: their role, their clue and (evil only) the team and the lineup. */
  private secretFor(id: string) {
    const role = this.roles.get(id) ?? 'detective';
    const clue = this.clues.get(id);
    const out: Record<string, unknown> = { role, clue: clue ? this.clueText(clue) : null };
    if (role !== 'detective') {
      const s = this.ctx.settings;
      out.secret = {
        team: s.evilKnowsTeam === false ? null : this.evil.filter((x) => x !== id).map((x) => ({ id: x, murderer: this.roles.get(x) === 'murderer' })),
        suspects: s.evilSeesProfiles === false ? null : this.suspectsView(),
        culprit: s.evilSeesProfiles === false ? null : this.culprit,
        frame: s.evilSeesProfiles === false ? null : this.frame,
        frameHint:
          s.evilSeesProfiles === false
            ? null
            : this.cats
                .filter((c) => this.suspects[this.frame].attrs[c.key] !== this.realValue(c.key))
                .map((c) => `${this.optionLabel(c.key, this.realValue(c.key))} → ${this.optionLabel(c.key, this.suspects[this.frame].attrs[c.key])}`),
      };
    }
    return out;
  }

  playerView(id: string) {
    const base = { phase: this.phase, villain: this.villain, evilCount: this.evil.length, ...this.secretFor(id) };
    switch (this.phase) {
      case 'roles':
        return { ...base, crime: this.crime, ready: this.ready.has(id) };
      case 'link': {
        const c = this.task.get(id);
        if (c === undefined) return base;
        const kind = this.kinds[this.stage];
        return {
          ...base,
          stage: this.stage,
          stages: this.stages,
          kind,
          input: this.inputFor(c),
          pad: kind === 'draw' ? this.pads.get(id) : undefined,
          done: this.done.has(id),
        };
      }
      case 'accuse':
        return { ...base, suspects: this.suspectsView(), voted: this.accuseVotes.get(id) ?? null };
      case 'hunt':
        return { ...base, want: this.evil.length, options: this.ctx.ids().filter((x) => x !== id), voted: this.huntVotes.get(id) ?? null };
      case 'runoff':
        return { ...base, want: this.runoff?.slots ?? 0, options: (this.runoff?.tied ?? []).filter((x) => x !== id), voted: this.runoffVotes.get(id) ?? null, canVote: (this.runoff?.tied ?? []).filter((x) => x !== id).length >= (this.runoff?.slots ?? 0) };
      case 'verdict':
        return { ...base, winner: this.winner, mine: this.isEvil(id) ? 'evil' : 'good' };
    }
    return base;
  }

  // ---------- bots ----------
  botAct(id: string) {
    const r = this.ctx.rng;
    const g = this.ctx.global;
    const dumb = botDumb(g);
    const evil = this.isEvil(id);
    switch (this.phase) {
      case 'roles':
        if (!this.ready.has(id)) this.action(id, 'ready', {});
        return;
      case 'link': {
        if (this.done.has(id)) return;
        const c = this.task.get(id);
        if (c === undefined) return;
        if (this.kinds[this.stage] === 'draw') {
          const s = nextBotStrokes(this.pads.get(id), this.inputFor(c).text, r);
          if (!s) return this.action(id, 'draw', {});
          try {
            for (const x of s) this.ctx.pads.stroke(id, this.pads.get(id), x);
          } catch {
            return this.action(id, 'draw', {});
          }
          return;
        }
        // Bots "read" the drawing by peeking at the truth (developer tool only). Evil bots push the frame.
        const cat = this.chains[c].cat;
        const frameVal = this.suspects[this.frame].attrs[cat];
        const truth = this.optionLabel(cat, this.realValue(cat));
        // Dumb bots write a random value; smart ones mostly pass the truth along (evil ones push the frame).
        const text = dumb ? this.optionLabel(cat, r.pick(this.cats.find((c) => c.key === cat)!.options).key) : evil && frameVal !== this.realValue(cat) ? this.optionLabel(cat, frameVal) : botGood(g, r, 1.45) ? truth : this.optionLabel(cat, r.pick(this.cats.find((c) => c.key === cat)!.options).key);
        return this.action(id, 'write', { text: `someone with ${text}` });
      }
      case 'accuse':
        if (this.accuseVotes.has(id)) return;
        return this.action(id, 'accuse', { suspect: dumb ? r.int(this.suspects.length) : evil ? this.frame : botGood(g, r, 1.1) ? this.culprit : r.int(this.suspects.length) });
      case 'hunt': {
        if (this.huntVotes.has(id)) return;
        const others = this.ctx.ids().filter((x) => x !== id);
        const weight = (x: string) => (!dumb && !evil && this.isEvil(x) ? 2.2 : 1) * r.next();
        const picks = others.sort((a, b) => weight(b) - weight(a)).slice(0, this.evil.length);
        return this.action(id, 'hunt', { players: picks });
      }
      case 'runoff': {
        if (this.runoffVotes.has(id) || !this.runoff) return;
        const opts = this.runoff.tied.filter((x) => x !== id);
        if (opts.length < this.runoff.slots) return;
        return this.action(id, 'runoff', { players: r.sample(opts, this.runoff.slots) });
      }
    }
  }

  debug() {
    return {
      phase: this.phase,
      case: `${this.caseNo}/${this.cases}`,
      stage: `${this.stage + 1}/${this.stages}`,
      roles: Object.fromEntries([...this.roles].map(([id, r]) => [this.ctx.name(id), r])),
      culprit: this.suspects[this.culprit]?.name,
      frame: this.suspects[this.frame]?.name,
      clues: Object.fromEntries([...this.clues].map(([id, c]) => [this.ctx.name(id), this.clueText(c)])),
      chains: this.chains.map((ch) => ({ owner: this.ctx.name(ch.owner), route: ch.route.map((p) => this.ctx.name(p)), links: ch.links.map((l) => (l ? `${this.ctx.name(l.by)}:${l.kind}${l.missing ? ' (missing)' : l.text ? ` "${l.text}"` : ''}` : '-')) })),
      accuseVotes: Object.fromEntries([...this.accuseVotes].map(([id, v]) => [this.ctx.name(id), this.suspects[v].name])),
      hunt: this.hunt,
      winner: this.winner,
    };
  }
}

export const chain: GameModule = { id: 'chain', create: (ctx) => new ChainOfCustody(ctx) };
