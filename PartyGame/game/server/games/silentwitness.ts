// Silent Witness — two anonymous witnesses sketch the culprit. One of them is lying.
//
// Roles (5–12 players): one murderer, one TRUE witness (knows the murderer), one FALSE witness (knows the
// murderer and is told to frame a decoy — an innocent investigator), everyone else investigates.
// Every player is also a public suspect with four overlapping traits (hair, eyewear, shirt, headwear).
// The witnesses appear only as "Witness A" and "Witness B": random, anonymous labels that stay fixed for
// the whole game.
//
// Each round (3–4):
//  1. Everyone votes, in secret, on which trait the witnesses must sketch (categories are not repeated).
//  2. EVERYONE sketches with limited ink. Witnesses sketch the trait (true: the murderer's, false: the
//     decoy's); everyone else sketches a prediction. Because every phone is drawing, nobody can spot the
//     witnesses by who is busy.
//  3. The two witness sketches are shown side by side (plus a few anonymous predictions, for fun).
//  4. Verified evidence: "the murderer does NOT have V" — never true of the murderer, and never about the
//     decoy's own values while another clue is available, so the liar is caught by reasoning, not handed over.
//  5. Discussion, then a PUBLIC trust vote: Witness A or Witness B. The true witness must be careful —
//     the murderer is watching who trusts whom.
// Finally a secret accusation. Plurality wins; a tie or no votes means nobody is arrested. If the murderer
// is caught, they get one guess at the true witness: right, and the murderer's side steals the win.
import { adultOk, adultOnly, type Rating } from '../../shared/types';
import { nextBotStrokes } from '../framework/bot-doodles';
import { botDumb, botGood } from '../framework/bots';
import type { Rng } from '../../shared/rng';
import { ACHIEVEMENT_TARGETS } from '../../shared/achievements';
import { BaseGame, FOUND_MS, GameError, assignRoles, tally, type GameContext, type GameModule } from '../framework/game';
import { CATS, CAT_KEYS, CRIMES, valueOf, type TraitCat, type Traits } from './witness-content';

const BRIEF_TIME = 25;
const CAT_VOTE_TIME = 20;
const SHOWCASE_TIME = 14;
const EVIDENCE_TIME = 10;
const TRUST_TIME = 20;
const ACCUSE_TIME = 45;
const LAST_CHANCE_TIME = 30;

export type Role = 'murderer' | 'true' | 'false' | 'investigator';
export type Label = 'A' | 'B';

export interface Evidence {
  cat: TraitCat;
  value: string;
}

const differ = (a: Traits, b: Traits) => CAT_KEYS.filter((c) => a[c] !== b[c]).length;
const key = (t: Traits) => CAT_KEYS.map((c) => t[c]).join('|');

/**
 * Deals unique suspect traits. The murderer shares every one of their values with at least one other
 * player (one sketch never names them alone), and the decoy differs from the murderer in 2–3 traits
 * (framing them is plausible but not identical).
 */
export function makeSuspects(ids: string[], murderer: string, decoy: string, rng: Rng, attempts = 400): Map<string, Traits> {
  const roll = (): Traits => Object.fromEntries(CAT_KEYS.map((c) => [c, rng.pick(CATS[c].values).key])) as Traits;
  let fallback: Map<string, Traits> | null = null;
  for (let a = 0; a < attempts; a++) {
    const out = new Map<string, Traits>();
    const seen = new Set<string>();
    for (const id of ids) {
      let t = roll();
      for (let i = 0; i < 50 && seen.has(key(t)); i++) t = roll();
      if (seen.has(key(t))) break;
      seen.add(key(t));
      out.set(id, t);
    }
    if (out.size !== ids.length) continue;
    const m = out.get(murderer)!;
    const d = out.get(decoy)!;
    const shared = CAT_KEYS.every((c) => ids.some((id) => id !== murderer && out.get(id)![c] === m[c]));
    const diff = differ(m, d);
    if (diff >= 2 && diff <= 3) {
      if (shared) return out;
      fallback ??= out;
    }
  }
  if (fallback) return fallback;
  // Never crash: build it by hand.
  const out = new Map<string, Traits>();
  ids.forEach((id, i) => out.set(id, Object.fromEntries(CAT_KEYS.map((c, j) => [c, CATS[c].values[(i + j * (i % 3)) % 4].key])) as Traits));
  return out;
}

/**
 * One piece of verified evidence: a value the murderer does NOT have, that at least one suspect has
 * (so it rules someone out). Avoids the decoy's own values while possible, so it never directly exposes
 * the false witness's sketch; repeats nothing.
 */
export function pickEvidence(suspects: Map<string, Traits>, murderer: string, decoy: string, used: Evidence[], rng: Rng): Evidence | null {
  const m = suspects.get(murderer)!;
  const d = suspects.get(decoy)!;
  const all: (Evidence & { hits: number })[] = [];
  for (const cat of CAT_KEYS)
    for (const v of CATS[cat].values) {
      if (v.key === m[cat] || used.some((u) => u.cat === cat && u.value === v.key)) continue;
      const hits = [...suspects.values()].filter((t) => t[cat] === v.key).length;
      if (hits) all.push({ cat, value: v.key, hits });
    }
  const safe = all.filter((e) => d[e.cat] !== e.value);
  const pool = safe.length ? safe : all;
  if (!pool.length) return null;
  // Prefer clues that rule out more than one person, but keep some variety.
  const strong = pool.filter((e) => e.hits >= 2);
  const e = rng.pick(strong.length && rng.chance(0.7) ? strong : pool);
  return { cat: e.cat, value: e.value };
}

interface RoundState {
  n: number;
  cat: TraitCat | null;
  catVotes: Map<string, TraitCat>;
  pads: Map<string, string>;
  evidence: Evidence | null;
  trust: Map<string, Label>;
  predictions: string[];
}

export class SilentWitness extends BaseGame {
  villain: string;
  mature: boolean;
  rounds: number;
  roles: Map<string, Role>;
  murderer: string;
  trueW: string;
  falseW: string;
  decoy: string;
  labels: Map<string, Label>;
  suspects: Map<string, Traits>;
  crime: string;
  /** Low-count questioning: [asker, target] pairs for this discussion. */
  pairs: [string, string][] = [];
  roundNo = 0;
  cur!: RoundState;
  history: RoundState[] = [];
  usedCats: TraitCat[] = [];
  evidence: Evidence[] = [];
  ready = new Set<string>();
  done = new Set<string>();
  accuseVotes = new Map<string, string>();
  accused: string | null = null;
  caught = false;
  guess: string | null = null;
  outcome: 'escaped' | 'found' | 'solved' | null = null;
  deltas: Record<string, number> = {};
  botStrokes = new Map<string, number>();

  constructor(ctx: GameContext) {
    super(ctx);
    const ids = ctx.ids();
    if (ids.length < 5) throw new GameError('Silent Witness needs at least 5 players.');
    this.mature = adultOk(ctx.global.rating);
    this.villain = this.mature ? 'murderer' : 'culprit';
    this.rounds = Math.max(3, Math.min(4, Number(ctx.settings.rounds) || 3));
    const forced: Record<string, Role> = {};
    const alias: Record<string, Role> = { murderer: 'murderer', true: 'true', witness: 'true', truewitness: 'true', false: 'false', falsewitness: 'false', investigator: 'investigator', good: 'investigator', evil: 'murderer' };
    for (const [id, r] of Object.entries(ctx.forcedRoles ?? {})) if (alias[String(r).toLowerCase()]) forced[id] = alias[String(r).toLowerCase()];
    this.roles = assignRoles<Role>(ids, [['murderer', 1], ['true', 1], ['false', 1]], 'investigator', ctx.rng, forced);
    const who = (r: Role) => [...this.roles].find(([, x]) => x === r)![0];
    this.murderer = who('murderer');
    this.trueW = who('true');
    this.falseW = who('false');
    this.decoy = ctx.rng.pick(ids.filter((id) => this.roles.get(id) === 'investigator'));
    const [la, lb]: Label[] = ctx.rng.chance(0.5) ? ['A', 'B'] : ['B', 'A'];
    this.labels = new Map([
      [this.trueW, la],
      [this.falseW, lb],
    ]);
    this.suspects = makeSuspects(ids, this.murderer, this.decoy, ctx.rng);
    this.crime = ctx.rng.pick(CRIMES[this.mature ? 'mature' : 'family']);
    ctx.narrate(`Welcome to Silent Witness. ${this.crime} Two witnesses saw everything, but they won't say a word. They'll draw. One of them is lying.`, true);
    this.go('intro', 12, () => this.briefing(), { fixed: true });
  }

  // ---------- helpers ----------
  private s() {
    return this.ctx.settings;
  }
  private award(id: string, pts: number) {
    if (!pts) return;
    this.ctx.addScore(id, pts);
    this.deltas[id] = (this.deltas[id] ?? 0) + pts;
  }
  private who(tpl: string) {
    return tpl.replace('{who}', this.villain);
  }
  /** Suspects ruled out by the verified evidence so far. */
  private cleared() {
    return this.ctx.ids().filter((id) => this.evidence.some((e) => this.suspects.get(id)![e.cat] === e.value));
  }
  private labelOwner(l: Label) {
    return [...this.labels].find(([, x]) => x === l)![0];
  }

  // ---------- flow ----------
  private briefing() {
    this.ready.clear();
    this.ctx.narrate('Check your phone in secret. Everyone is a suspect, and everyone will draw.', true);
    this.go('briefing', BRIEF_TIME, () => this.startRound());
  }

  private startRound() {
    this.roundNo++;
    this.cur = { n: this.roundNo, cat: null, catVotes: new Map(), pads: new Map(), evidence: null, trust: new Map(), predictions: [] };
    const options = this.catOptions();
    if (options.length === 1) {
      this.cur.cat = options[0];
      return this.startSketch();
    }
    this.ctx.narrate(`Round ${this.roundNo}. Which detail should the witnesses sketch? Vote in secret.`, true);
    this.go('catVote', CAT_VOTE_TIME, () => this.endCatVote());
  }

  catOptions() {
    return CAT_KEYS.filter((c) => !this.usedCats.includes(c));
  }

  private endCatVote() {
    if (this.phase !== 'catVote') return;
    const t = tally(this.cur.catVotes.values());
    const opts = this.catOptions();
    const top = t.length ? t.filter((x) => x.count === t[0].count).map((x) => x.option) : opts;
    this.cur.cat = this.ctx.rng.pick(top);
    this.startSketch();
  }

  private startSketch() {
    const cat = this.cur.cat!;
    this.usedCats.push(cat);
    this.done.clear();
    this.botStrokes.clear();
    const ink = Number(this.s().ink) || 60;
    for (const id of this.ctx.ids()) this.cur.pads.set(id, this.ctx.pads.create(id, { inkMax: ink }));
    this.ctx.narrate(`Everybody sketch: the ${this.villain}'s ${CATS[cat].label.toLowerCase()}. No words.`, true, 'start');
    this.ctx.sfx('start');
    this.go('sketch', Number(this.s().drawTime) || 40, () => this.endSketch());
  }

  private endSketch() {
    if (this.phase !== 'sketch') return;
    for (const pad of this.cur.pads.values()) this.ctx.pads.lock(pad);
    const preds = this.ctx.ids().filter((id) => !this.labels.has(id) && !this.ctx.pads.isBlank(this.cur.pads.get(id)!));
    this.cur.predictions = this.ctx.rng.shuffle(preds.map((id) => this.cur.pads.get(id)!)).slice(0, 6);
    this.ctx.narrate(`Here is what our witnesses saw.`, true);
    this.ctx.sfx('reveal');
    this.go('showcase', SHOWCASE_TIME, () => this.showEvidence(), { fixed: true });
  }

  private showEvidence() {
    const e = pickEvidence(this.suspects, this.murderer, this.decoy, this.evidence, this.ctx.rng);
    this.cur.evidence = e;
    if (e) {
      this.evidence.push(e);
      this.ctx.narrate(`Verified evidence. ${this.who(valueOf(e.cat, e.value).not)}`, true);
    } else this.ctx.narrate('The lab found nothing new this round.', true);
    this.ctx.sfx('sting');
    this.go('evidence', EVIDENCE_TIME, () => this.startDiscuss(), { fixed: true });
  }

  private startDiscuss() {
    const ids = this.ctx.rng.shuffle([...this.ctx.activeIds()]);
    const mode = String(this.s().pairTalk ?? 'auto');
    this.pairs = [];
    if (mode === 'on' || (mode === 'auto' && ids.length <= 6)) {
      for (let i = 0; i + 1 < ids.length; i += 2) this.pairs.push([ids[i], ids[i + 1]]);
      if (ids.length % 2 && ids.length > 1) this.pairs.push([ids[ids.length - 1], ids[0]]);
    }
    if (this.pairs.length) {
      const [a, b] = this.pairs[0];
      this.ctx.narrate(`Questioning time. ${this.ctx.name(a)}, ask ${this.ctx.name(b)} which witness they trust and why. Then the next pair.`, true);
    } else this.ctx.narrate('Talk it over. Which witness do you believe?', true, 'talk');
    this.go('discuss', this.scaled(Number(this.s().discussTime) || 60, 5), () => this.startTrust());
  }

  private startTrust() {
    this.ctx.narrate('Public vote: do you trust Witness A or Witness B?', true);
    this.go('trust', this.scaled(TRUST_TIME, 1), () => this.endTrust());
  }

  private endTrust() {
    if (this.phase !== 'trust') return;
    const good = this.labels.get(this.trueW)!;
    for (const [id, l] of this.cur.trust) if (this.roles.get(id) === 'investigator' && l === good) this.award(id, 100);
    this.ctx.playtest?.record('trust-result', {
      round: this.cur.n, category: this.cur.cat, votes: this.cur.trust.size,
      trustedTrueWitness: [...this.cur.trust.values()].filter(label => label === good).length,
    });
    this.ctx.sfx('drum');
    this.go('trustReveal', 8, () => this.afterRound(), { fixed: true });
  }

  private afterRound() {
    this.history.push(this.cur);
    if (this.roundNo < this.rounds && this.catOptions().length) return this.startRound();
    this.startAccuse();
  }

  private startAccuse() {
    this.accuseVotes.clear();
    this.ctx.narrate(`Final accusation, in secret. Who is the ${this.villain}? A tie means nobody is arrested.`, true, 'vote');
    this.go('accuse', this.scaled(ACCUSE_TIME, 3), () => this.endAccuse());
  }

  private endAccuse() {
    if (this.phase !== 'accuse') return;
    for (const [id, t] of this.accuseVotes) if (this.roles.get(id) === 'investigator' && t === this.murderer) this.award(id, 200);
    const t = tally(this.accuseVotes.values());
    const lead = t.length ? t.filter((x) => x.count === t[0].count) : [];
    this.accused = lead.length === 1 ? lead[0].option : null;
    this.caught = this.accused === this.murderer;
    this.ctx.narrate('The votes are in.', true);
    this.ctx.sfx('drum');
    // The TV's spotlight takes its time finding them, so the name waits for it.
    const said = !t.length ? 'Nobody voted!' : !this.accused ? "It's a tie, so nobody is arrested." : `The room accuses ${this.ctx.name(this.accused)}.`;
    this.ctx.after(FOUND_MS, () => { if (this.phase === 'accuseReveal') this.ctx.narrate(said); });
    this.go('accuseReveal', 8, () => (this.caught ? this.startLastChance() : this.verdict()), { fixed: true });
  }

  private startLastChance() {
    this.ctx.narrate(`Caught! But the ${this.villain} gets one last chance. Find the true witness, and you still win.`, true);
    this.go('lastChance', LAST_CHANCE_TIME, () => this.verdict());
  }

  private verdict() {
    if (this.phase === 'verdict') return;
    const team = [this.murderer, this.falseW];
    if (!this.caught) {
      this.outcome = 'escaped';
      this.award(this.murderer, 1500);
      this.award(this.falseW, 1200);
    } else if (this.guess === this.trueW) {
      this.outcome = 'found';
      for (const id of team) this.award(id, 1200);
    } else {
      this.outcome = 'solved';
      this.award(this.trueW, 1500);
      for (const [id, r] of this.roles) if (r === 'investigator') this.award(id, 1000);
    }
    this.ctx.playtest?.record('case-result', { outcome: this.outcome, caught: this.caught, accusationVotes: this.accuseVotes.size });
    const m = this.ctx.name(this.murderer);
    this.ctx.narrate(
      this.outcome === 'escaped'
        ? `The ${this.villain} was ${m}, and they got away with it.`
        : this.outcome === 'found'
          ? `${m} was caught, but found the true witness, ${this.ctx.name(this.trueW)}. The ${this.villain}'s side wins!`
          : `${m} was caught, and the true witness, ${this.ctx.name(this.trueW)}, stayed hidden. Justice!`,
      true,
      this.outcome === 'solved' ? 'caught' : 'escaped',
    );
    this.ctx.sfx(this.outcome === 'solved' ? 'win' : 'lose');
    this.go('verdict', 16, () => this.end(), { fixed: true });
  }

  private end() {
    const awards = [];
    if (this.outcome === 'solved') awards.push({ title: 'Silent Hero', playerId: this.trueW, detail: 'The true witness, and nobody found out.', icon: '🤐' });
    else if (this.outcome === 'found') awards.push({ title: 'Witness Hunter', playerId: this.murderer, detail: 'Caught, but took the true witness down too.', icon: '🎯' });
    else awards.push({ title: 'Clean Getaway', playerId: this.murderer, detail: 'Walked out the front door.', icon: '🚪' });
    awards.push({ title: 'Smooth Liar', playerId: this.falseW, detail: `The false witness, framing ${this.ctx.name(this.decoy)}.`, icon: '🤥' });
    const good = this.labels.get(this.trueW)!;
    const believers = new Map<string, number>();
    for (const r of this.history) for (const [id, l] of r.trust) if (this.roles.get(id) === 'investigator' && l === good) believers.set(id, (believers.get(id) ?? 0) + 1);
    const best = [...believers].sort((a, b) => b[1] - a[1])[0];
    if (best) awards.push({ title: 'Good Judge', playerId: best[0], detail: `Trusted the true witness ${best[1]} ${best[1] === 1 ? 'time' : 'times'}.`, icon: '⚖️' });
    const won = (id: string) => (id === this.murderer || id === this.falseW ? this.outcome !== 'solved' : this.outcome === 'solved');
    const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
      { label: 'Score', value: this.ctx.scores.get(id) ?? 0 },
      { label: 'Role', value: id === this.trueW ? 'True witness' : id === this.falseW ? 'False witness' : id === this.murderer ? `The ${this.villain}` : 'Investigator' },
      { label: 'Your side', value: won(id) ? 'Won' : 'Lost' },
      ...(this.roles.get(id) === 'investigator' ? [{ label: 'Trusted the true witness', value: `${believers.get(id) ?? 0} of ${this.history.length}` }] : []),
    ]]));
    const achievements = Object.fromEntries(
      this.ctx.ids().map((id) => {
        const list: string[] = [];
        if (this.outcome === 'solved' && id === this.trueW) list.push('sw_hero');
        if ((id === this.falseW && this.outcome === 'escaped' && this.accused === this.decoy) || (id === this.murderer && this.outcome === 'found')) {
          list.push('sw_frame');
        }
        if (
          this.roles.get(id) === 'investigator' &&
          this.outcome === 'solved' &&
          this.history.length >= ACHIEVEMENT_TARGETS.sw_judge_min_rounds &&
          (believers.get(id) ?? 0) === this.history.length &&
          this.accuseVotes.get(id) === this.murderer
        ) {
          list.push('sw_judge');
        }
        return [id, list];
      }),
    );
    this.ctx.finish({
      stats,
      achievements,
      headline: this.outcome === 'solved' ? `The ${this.villain} was caught` : this.outcome === 'found' ? `The ${this.villain} was caught, but found the true witness` : `The ${this.villain} got away`,
      awards,
      verdict: `${this.ctx.name(this.murderer)} was the ${this.villain}. Witness ${this.labels.get(this.trueW)} (${this.ctx.name(this.trueW)}) told the truth; Witness ${this.labels.get(this.falseW)} (${this.ctx.name(this.falseW)}) lied.`,
    });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    switch (type) {
      case 'ready': {
        if (this.phase !== 'briefing') throw new GameError('Not now.');
        this.ready.add(id);
        this.ctx.update();
        if (this.allIn(this.ready)) this.soon(() => this.startRound());
        return;
      }
      case 'cat': {
        if (this.phase !== 'catVote') throw new GameError('Not voting right now.');
        if (this.cur.catVotes.has(id)) throw new GameError('Already voted.');
        if (!this.catOptions().includes(data?.cat)) throw new GameError('Pick one of the options.');
        this.cur.catVotes.set(id, data.cat);
        this.ctx.update();
        if (this.allIn(this.cur.catVotes)) this.soon(() => this.endCatVote());
        return;
      }
      case 'draw': {
        if (this.phase !== 'sketch') throw new GameError('Not drawing right now.');
        if (this.done.has(id)) throw new GameError('Already sent.');
        const pad = this.cur.pads.get(id);
        if (!pad) throw new GameError('You have nothing to draw.');
        if (this.ctx.pads.isBlank(pad)) throw new GameError('Draw something first!');
        this.ctx.pads.lock(pad);
        this.done.add(id);
        this.ctx.update();
        if (this.allIn(this.done)) this.soon(() => this.endSketch());
        return;
      }
      case 'trust': {
        if (this.phase !== 'trust') throw new GameError('Not now.');
        if (this.cur.trust.has(id)) throw new GameError('Already voted.');
        if (data?.label !== 'A' && data?.label !== 'B') throw new GameError('Pick A or B.');
        this.cur.trust.set(id, data.label);
        this.ctx.update();
        if (this.allIn(this.cur.trust)) this.soon(() => this.endTrust());
        return;
      }
      case 'accuse': {
        if (this.phase !== 'accuse') throw new GameError('Not voting right now.');
        if (this.accuseVotes.has(id)) throw new GameError('Already voted.');
        const t = data?.player;
        if (typeof t !== 'string' || t === id || !this.ctx.ids().includes(t)) throw new GameError('Pick someone from the list.');
        this.accuseVotes.set(id, t);
        this.ctx.update();
        if (this.allIn(this.accuseVotes)) this.soon(() => this.endAccuse());
        return;
      }
      case 'guess': {
        if (this.phase !== 'lastChance' || id !== this.murderer) throw new GameError('Not your call.');
        if (this.guess) throw new GameError('Already guessed.');
        const t = data?.player;
        if (typeof t !== 'string' || t === id || !this.ctx.ids().includes(t)) throw new GameError('Pick someone from the list.');
        this.guess = t;
        this.ctx.update();
        this.soon(() => this.verdict());
        return;
      }
    }
    throw new GameError('Unknown action.');
  }

  private soon(fn: () => void) {
    const seq = this.phaseSeq;
    this.ctx.after(400, () => this.phaseSeq === seq && fn());
  }

  advance() {
    switch (this.phase) {
      case 'intro':
        return this.briefing();
      case 'briefing':
        return this.startRound();
      case 'catVote':
        return this.endCatVote();
      case 'sketch':
        return this.endSketch();
      case 'showcase':
        return this.showEvidence();
      case 'evidence':
        return this.startDiscuss();
      case 'discuss':
        return this.startTrust();
      case 'trust':
        return this.endTrust();
      case 'trustReveal':
        return this.afterRound();
      case 'accuse':
        return this.endAccuse();
      case 'accuseReveal':
        return this.caught ? this.startLastChance() : this.verdict();
      case 'lastChance':
        return this.verdict();
      case 'verdict':
        return this.end();
    }
  }

  onLeave(id: string) {
    if (this.phase === 'lastChance' && id === this.murderer) return this.soon(() => this.verdict());
    const stores: Record<string, { has(id: string): boolean } | undefined> = {
      briefing: this.ready,
      catVote: this.cur?.catVotes,
      sketch: this.done,
      trust: this.cur?.trust,
      accuse: this.accuseVotes,
    };
    const store = stores[this.phase];
    if (store && this.allIn(store)) this.soon(() => this.advance());
  }

  // ---------- views ----------
  private suspectsView() {
    return this.ctx.ids().map((id) => ({ id, traits: this.suspects.get(id)! }));
  }

  private evidenceView() {
    return this.evidence.map((e) => ({ cat: e.cat, value: e.value, label: valueOf(e.cat, e.value).label, text: this.who(valueOf(e.cat, e.value).not) }));
  }

  /** Witness sketches so far, keyed by anonymous label — never by player. */
  private sketchesView() {
    const rounds = [...this.history];
    if (this.cur && !rounds.includes(this.cur) && ['showcase', 'evidence', 'discuss', 'trust', 'trustReveal'].includes(this.phase)) rounds.push(this.cur);
    return rounds.map((r) => ({ n: r.n, cat: r.cat, catLabel: r.cat ? CATS[r.cat].label : '', A: r.pads.get(this.labelOwner('A')) ?? null, B: r.pads.get(this.labelOwner('B')) ?? null }));
  }

  /** Public trust votes (the trust vote is public by design). */
  private trustView() {
    const rounds = [...this.history];
    if (this.cur && !rounds.includes(this.cur) && this.phase === 'trustReveal') rounds.push(this.cur);
    return rounds.map((r) => ({ n: r.n, A: [...r.trust].filter(([, l]) => l === 'A').map(([id]) => id), B: [...r.trust].filter(([, l]) => l === 'B').map(([id]) => id) }));
  }

  screenView() {
    const base: Record<string, unknown> = {
      phase: this.phase,
      villain: this.villain,
      crime: this.crime,
      round: this.roundNo,
      rounds: this.rounds,
      cats: CAT_KEYS.map((c) => ({ key: c, label: CATS[c].label, emoji: CATS[c].emoji, used: this.usedCats.includes(c) })),
      suspects: this.suspectsView(),
      evidence: this.evidenceView(),
      cleared: this.cleared(),
      sketches: this.sketchesView(),
      trust: this.trustView(),
    };
    switch (this.phase) {
      case 'briefing':
        return { ...base, done: [...this.ready] };
      case 'catVote':
        return { ...base, options: this.catOptions(), done: [...this.cur.catVotes.keys()] };
      case 'sketch':
        return { ...base, cat: this.cur.cat, catLabel: CATS[this.cur.cat!].label, done: [...this.done] };
      case 'showcase':
        return { ...base, cat: this.cur.cat, catLabel: CATS[this.cur.cat!].label, predictions: this.cur.predictions };
      case 'evidence':
        return { ...base, latest: this.cur.evidence ? this.evidenceView().at(-1) : null };
      case 'discuss':
        return { ...base, pairs: this.pairs };
      case 'trust':
        return { ...base, done: [...this.cur.trust.keys()] };
      case 'accuse':
        return { ...base, done: [...this.accuseVotes.keys()] };
      case 'accuseReveal':
        return { ...base, counts: Object.fromEntries(tally(this.accuseVotes.values()).map((x) => [x.option, x.count])), accused: this.accused };
      case 'lastChance':
        return { ...base, accused: this.accused };
      case 'verdict':
        return {
          ...base,
          accused: this.accused,
          outcome: this.outcome,
          reveal: {
            murderer: this.murderer,
            trueWitness: this.trueW,
            falseWitness: this.falseW,
            decoy: this.decoy,
            trueLabel: this.labels.get(this.trueW),
            guess: this.guess,
          },
          deltas: this.deltas,
        };
    }
    return base;
  }

  private secretFor(id: string) {
    const role = this.roles.get(id)!;
    const out: Record<string, unknown> = { role, traits: this.suspects.get(id) };
    if (role === 'true' || role === 'false') {
      out.label = this.labels.get(id);
      out.target = this.ctx.name(this.murderer);
      out.targetId = this.murderer;
      out.targetTraits = this.suspects.get(this.murderer);
    }
    if (role === 'false') {
      out.frame = this.ctx.name(this.decoy);
      out.frameId = this.decoy;
      out.frameTraits = this.suspects.get(this.decoy);
    }
    return out;
  }

  playerView(id: string) {
    const base: Record<string, unknown> = { phase: this.phase, villain: this.villain, round: this.roundNo, rounds: this.rounds };
    if (this.phase === 'intro' || !this.roles.has(id)) return base;
    const me = { ...base, ...this.secretFor(id) };
    switch (this.phase) {
      case 'briefing':
        return { ...me, ready: this.ready.has(id) };
      case 'catVote':
        return { ...me, options: this.catOptions().map((c) => ({ key: c, label: CATS[c].label, emoji: CATS[c].emoji })), voted: this.cur.catVotes.get(id) ?? null };
      case 'sketch': {
        const cat = this.cur.cat!;
        const role = this.roles.get(id);
        const whose = role === 'true' ? this.murderer : role === 'false' ? this.decoy : null;
        const prompt = whose
          ? `Sketch ${valueOf(cat, this.suspects.get(whose)![cat]).label}.`
          : `Sketch your guess: the ${this.villain}'s ${CATS[cat].label.toLowerCase()}.`;
        return { ...me, cat, catLabel: CATS[cat].label, prompt, pad: this.cur.pads.get(id), ink: Number(this.s().ink) || 60, done: this.done.has(id) };
      }
      case 'discuss':
        return { ...me, askTarget: this.pairs.find((p) => p[0] === id)?.[1] ?? null, askedBy: this.pairs.find((p) => p[1] === id)?.[0] ?? null };
      case 'trust':
        return { ...me, voted: this.cur.trust.get(id) ?? null };
      case 'accuse':
        return { ...me, options: this.ctx.ids().filter((x) => x !== id), voted: this.accuseVotes.get(id) ?? null };
      case 'lastChance':
        return id === this.murderer ? { ...me, options: this.ctx.ids().filter((x) => x !== id), guessed: this.guess } : me;
      case 'verdict':
        return { ...me, outcome: this.outcome };
    }
    return me;
  }

  // ---------- bots ----------
  botAct(id: string) {
    const r = this.ctx.rng;
    const g = this.ctx.global;
    const dumb = botDumb(g);
    const role = this.roles.get(id);
    switch (this.phase) {
      case 'briefing':
        if (!this.ready.has(id)) this.action(id, 'ready', {});
        return;
      case 'catVote':
        if (!this.cur.catVotes.has(id)) this.action(id, 'cat', { cat: r.pick(this.catOptions()) });
        return;
      case 'sketch': {
        if (this.done.has(id)) return;
        const pad = this.cur.pads.get(id)!;
        const cat = this.cur.cat!;
        const whose = role === 'true' ? this.murderer : role === 'false' ? this.decoy : null;
        const prompt = whose ? valueOf(cat, this.suspects.get(whose)![cat]).label : CATS[cat].label;
        const s = nextBotStrokes(pad, prompt, r);
        if (!s) return this.action(id, 'draw', {});
        try {
          for (const x of s) this.ctx.pads.stroke(id, pad, x);
        } catch {
          // Out of ink: submit what is there.
          if (!this.ctx.pads.isBlank(pad)) this.action(id, 'draw', {});
        }
        return;
      }
      case 'trust': {
        if (this.cur.trust.has(id)) return;
        const own = this.labels.get(id);
        const good = this.labels.get(this.trueW)!;
        const bad: Label = good === 'A' ? 'B' : 'A';
        // Bots can't read sketches; investigators get a modest nudge toward the truth, witnesses sometimes back themselves.
        let pick: Label;
        if (dumb) pick = r.chance(0.5) ? 'A' : 'B';
        else if (own && r.chance(0.5)) pick = own;
        else if (role === 'investigator') pick = botGood(g, r, 1.1) ? good : bad;
        else if (role === 'murderer') pick = r.chance(0.5) ? bad : good;
        else pick = r.chance(0.5) ? 'A' : 'B';
        this.action(id, 'trust', { label: pick });
        return;
      }
      case 'accuse': {
        if (this.accuseVotes.has(id)) return;
        const others = this.ctx.ids().filter((x) => x !== id);
        const cleared = this.cleared();
        const fits = others.filter((x) => !cleared.includes(x));
        let pick: string;
        if (dumb) pick = r.pick(others);
        else if (role === 'false' && others.includes(this.decoy)) pick = this.decoy;
        else if (role === 'murderer') pick = r.pick(fits.length ? fits : others);
        else if (others.includes(this.murderer) && botGood(g, r, role === 'true' ? 1.45 : 0.75)) pick = this.murderer;
        else pick = r.pick(fits.length ? fits : others);
        this.action(id, 'accuse', { player: pick });
        return;
      }
      case 'lastChance': {
        if (id !== this.murderer || this.guess) return;
        // Guess whoever most often trusted the label that turned out to be... the bot's best read: the most loyal backer of one label.
        const loyal = new Map<string, number>();
        for (const round of this.history) for (const [v, l] of round.trust) if (v !== id) loyal.set(`${v}|${l}`, (loyal.get(`${v}|${l}`) ?? 0) + 1);
        const top = [...loyal].sort((a, b) => b[1] - a[1])[0];
        const others = this.ctx.ids().filter((x) => x !== id);
        const pick = top && !dumb && botGood(g, r, 1.1) ? top[0].split('|')[0] : r.pick(others);
        this.action(id, 'guess', { player: pick });
        return;
      }
    }
  }

  debug() {
    return {
      phase: this.phase,
      round: `${this.roundNo}/${this.rounds}`,
      murderer: this.ctx.name(this.murderer),
      trueWitness: `${this.ctx.name(this.trueW)} (${this.labels.get(this.trueW)})`,
      falseWitness: `${this.ctx.name(this.falseW)} (${this.labels.get(this.falseW)})`,
      decoy: this.ctx.name(this.decoy),
      suspects: Object.fromEntries([...this.suspects].map(([id, t]) => [this.ctx.name(id), CAT_KEYS.map((c) => t[c]).join(', ')])),
      evidence: this.evidence.map((e) => `${e.cat}≠${e.value}`),
      accused: this.accused && this.ctx.name(this.accused),
      guess: this.guess && this.ctx.name(this.guess),
    };
  }
}

export const silentwitness: GameModule = { id: 'silentwitness', create: (ctx) => new SilentWitness(ctx) };
