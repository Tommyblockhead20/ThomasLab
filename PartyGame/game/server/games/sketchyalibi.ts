// Sketchy Alibi — everyone draws their alibi; one of you never knew where the party was.
//
// Each mystery ("case"):
//  1. Every player gets a public character (The Chef, The Pilot…) with public tags (staff/guest, hat,
//     uniform, tools, gloves). Innocent players secretly learn the event; the murderer only gets a hint
//     (none / vague / two possible events, a room setting).
//  2. Everyone draws what they were doing when the lights went out.
//  3. The event and the crime are revealed. Each player defends their drawing out loud.
//  4. Verified evidence #1: one tag of the murderer's character that at least two players share.
//  5. A second drawing about the scene (now everyone knows the event, so consistency is what counts).
//  6. Gallery + discussion, then evidence #2: another of the murderer's tags, chosen so that at least
//     two players still match both clues. Optional tampering: the murderer may swap clue #2 for a false
//     one (a tag they do NOT have, shared by at least two innocents). Off by default; announced when on.
//  7. Secret vote. Most votes is accused; a tie goes to a runoff between the tied players; a runoff that
//     is still tied means the murderer escapes.
//
// Evidence only ever describes the murderer's character, never where anyone was, so it can never
// contradict an innocent player's honest drawing.
import { botDumb, botGood, botWeighted } from '../framework/bots';
import { nextBotStrokes } from '../framework/bot-doodles';
import type { Rng } from '../../shared/rng';
import { BaseGame, GameError, assignRoles, tally, type GameContext, type GameModule } from '../framework/game';
import { CHARACTERS, EVENTS, FIRST_PROMPT, MURDERER_FIRST_PROMPT, SECOND_PROMPTS, TAGS, TAG_KEYS, type AlibiEvent, type AlibiTag, type Character } from './alibi-content';

const BRIEF_TIME = 20;
const REVEAL_TIME = 14;
const EVIDENCE_TIME = 10;
const LAB_TIME = 12;
const GALLERY_TIME = 75;
const VOTE_TIME = 45;
const RUNOFF_TIME = 30;

export interface CasePlan {
  cast: Map<string, Character>;
  evidence: [AlibiTag, AlibiTag];
  decoy: AlibiTag | null;
}

const has = (ch: Character, t: AlibiTag) => ch.tags.includes(t);
/** Players still matching after clue 1 / after both clues (out of n). */
export const MIN_AFTER_1 = (n: number) => Math.min(n - 1, Math.max(3, Math.ceil(n * 0.6)));
export const MIN_AFTER_2 = (n: number) => (n >= 5 ? Math.max(3, Math.ceil(n * 0.4)) : 2);

/**
 * Deals characters and picks the two verified clues.
 * Clue 1: a tag of the murderer's that 2+ players have (preferring tags that do not cover everyone).
 * Clue 2: another of the murderer's tags such that 2+ players match BOTH clues — the evidence narrows
 * the field but never names the murderer outright. Retries the deal until such clues exist.
 */
export function planCase(ids: string[], murderer: string, rng: Rng, attempts = 500): CasePlan {
  const n = ids.length;
  let fallback: CasePlan | null = null;
  let fairFallback: CasePlan | null = null;
  for (let a = 0; a < attempts; a++) {
    const chars = rng.sample(CHARACTERS, n);
    const cast = new Map(ids.map((id, i) => [id, chars[i]]));
    const m = cast.get(murderer)!;
    const count = (pred: (ch: Character) => boolean) => [...cast.values()].filter(pred).length;
    const shared = m.tags.filter((t) => count((ch) => has(ch, t)) >= 2);
    const firstChoices = shared.filter((t) => count((ch) => has(ch, t)) < n);
    for (const t1 of rng.shuffle(firstChoices.length ? firstChoices : shared)) {
      const seconds = shared.filter((t2) => t2 !== t1 && count((ch) => has(ch, t1) && has(ch, t2)) >= 2);
      if (!seconds.length) continue;
      // Prefer a second clue that actually narrows things down.
      const narrowing = seconds.filter((t2) => count((ch) => has(ch, t1) && has(ch, t2)) < count((ch) => has(ch, t1)));
      // Keep the room in play: clue 1 leaves most players suspect, and both clues together still leave
      // about half (never fewer than 3 once there are 5+ players), so the drawings decide the case.
      const both = (t2: AlibiTag) => count((ch) => has(ch, t1) && has(ch, t2));
      const fair = count((ch) => has(ch, t1)) >= MIN_AFTER_1(n) ? narrowing.filter((t2) => both(t2) >= MIN_AFTER_2(n)) : [];
      const t2 = rng.pick(fair.length ? fair : narrowing.length ? narrowing : seconds);
      const decoys = TAG_KEYS.filter((t) => !has(m, t) && ids.filter((id) => id !== murderer && has(cast.get(id)!, t)).length >= 2);
      const plan: CasePlan = { cast, evidence: [t1, t2], decoy: decoys.length ? rng.pick(decoys) : null };
      if (fair.length && plan.decoy) return plan;
      if (fair.length) fairFallback ??= plan;
      fallback ??= plan;
    }
  }
  if (fairFallback) return fairFallback;
  if (fallback) return fallback;
  // Practically unreachable with 4+ players, but never crash: fall back to the murderer's own tags.
  const chars = rng.sample(CHARACTERS, n);
  const cast = new Map(ids.map((id, i) => [id, chars[i]]));
  const m = cast.get(murderer)!;
  return { cast, evidence: [m.tags[0], m.tags[m.tags.length > 1 ? 1 : 0]], decoy: null };
}

/** Plurality winner, or the tied leaders. */
export function voteResult(votes: Iterable<string>): { top: string | null; tied: string[] } {
  const t = tally(votes);
  if (!t.length) return { top: null, tied: [] };
  const lead = t.filter((x) => x.count === t[0].count).map((x) => x.option);
  return lead.length === 1 ? { top: lead[0], tied: [] } : { top: null, tied: lead };
}

interface CaseState {
  n: number;
  event: AlibiEvent;
  decoyEvent: AlibiEvent;
  pairHint: string;
  murderer: string;
  plan: CasePlan;
  crime: string;
  prompt2: string;
  pads1: Map<string, string>;
  pads2: Map<string, string>;
  order: string[];
  tampered: boolean;
  votes: Map<string, string>;
  runoffVotes: Map<string, string>;
  tied: string[];
  accused: string | null;
  caught: boolean;
  how: string;
  deltas: Record<string, number>;
}

export class SketchyAlibi extends BaseGame {
  villain: string;
  mature: boolean;
  cases: number;
  caseNo = 0;
  cur!: CaseState;
  history: CaseState[] = [];
  pastMurderers = new Set<string>();
  usedEvents = new Set<string>();
  ready = new Set<string>();
  done = new Set<string>();
  defenseIdx = -1;
  /** Who is defending right now: one player, or a batch of 2–3 in big rooms. */
  speakers: string[] = [];
  talked = new Set<string>();
  /** Small rooms: another player gets to ask the speaker one question out loud. */
  asker: string | null = null;
  evidenceShown = 0;
  botStrokes = new Map<string, number>();

  constructor(ctx: GameContext) {
    super(ctx);
    this.mature = ctx.global.rating === 'mature';
    this.villain = this.mature ? 'murderer' : 'culprit';
    this.cases = Math.max(1, Math.min(3, Number(ctx.settings.cases) || 2));
    ctx.narrate(`Welcome to Sketchy Alibi. Everyone was at the same event except one of you, who has no idea where it was. Draw your alibi.`, true);
    this.go('intro', 10, () => this.startCase(), { fixed: true });
  }

  // ---------- helpers ----------
  private s() {
    return this.ctx.settings;
  }
  private award(id: string, pts: number) {
    if (!pts) return;
    this.ctx.addScore(id, pts);
    this.cur.deltas[id] = (this.cur.deltas[id] ?? 0) + pts;
  }
  private who() {
    return `the ${this.villain}`;
  }
  /** Evidence sentence for clue i (0/1), honouring tampering for clue #2. */
  evidenceText(i: number): string {
    const tag = this.evidenceTag(i);
    const real = !(i === 1 && this.cur.tampered);
    const tpl = real ? TAGS[tag].evidence : TAGS[tag].decoy;
    return tpl.replace('{who}', this.villain);
  }
  private evidenceTag(i: number): AlibiTag {
    return i === 1 && this.cur.tampered && this.cur.plan.decoy ? this.cur.plan.decoy : this.cur.plan.evidence[i];
  }
  private tamperOn() {
    return this.s().tamper === true && !!this.cur.plan.decoy;
  }

  // ---------- flow ----------
  private startCase() {
    this.caseNo++;
    const ids = this.ctx.ids();
    const rng = this.ctx.rng;
    // A new murderer every case when possible. Dev "force role" applies to the first case.
    const forced: Record<string, 'murderer' | 'innocent'> = {};
    if (this.caseNo === 1) for (const [id, raw] of Object.entries(this.ctx.forcedRoles)) {
      const r = raw === 'evil' ? 'murderer' : raw === 'good' ? 'innocent' : raw;
      if (r === 'murderer' || r === 'innocent') forced[id] = r;
    }
    let pool = ids.filter((id) => !this.pastMurderers.has(id));
    if (!pool.length) pool = ids;
    const roles = assignRoles<'murderer' | 'innocent'>(pool, [['murderer', 1]], 'innocent', rng, forced);
    const murderer = [...roles].find(([, r]) => r === 'murderer')?.[0] ?? rng.pick(ids);
    this.pastMurderers.add(murderer);
    const freshEvents = EVENTS.filter((e) => !this.usedEvents.has(e.key));
    const event = rng.pick(freshEvents.length ? freshEvents : EVENTS);
    this.usedEvents.add(event.key);
    const decoyEvent = rng.pick(EVENTS.filter((e) => e.key !== event.key));
    this.cur = {
      n: this.caseNo,
      event,
      decoyEvent,
      pairHint: `It was either ${rng.shuffle([event.name, decoyEvent.name]).join(' or ')}.`,
      murderer,
      plan: planCase(ids, murderer, rng),
      crime: this.mature ? event.crime.mature : event.crime.family,
      prompt2: rng.pick(SECOND_PROMPTS),
      pads1: new Map(),
      pads2: new Map(),
      order: rng.shuffle(ids),
      tampered: false,
      votes: new Map(),
      runoffVotes: new Map(),
      tied: [],
      accused: null,
      caught: false,
      how: '',
      deltas: {},
    };
    this.ready.clear();
    this.evidenceShown = 0;
    this.ctx.narrate(`Mystery ${this.caseNo}${this.cases > 1 ? ` of ${this.cases}` : ''}. Here is who everyone is. Check your phone in secret: one of you does not know where you all were.`, true);
    this.go('briefing', BRIEF_TIME, () => this.startDraw(1));
  }

  private startDraw(round: 1 | 2) {
    this.done.clear();
    this.botStrokes.clear();
    const pads = round === 1 ? this.cur.pads1 : this.cur.pads2;
    for (const id of this.ctx.ids()) pads.set(id, this.ctx.pads.create(id, { inkMax: null }));
    const dt = Number(this.s().drawTime) || 45;
    this.ctx.narrate(round === 1 ? 'Draw what you were doing when the lights went out.' : `One more drawing. ${this.cur.prompt2}`, true);
    this.ctx.sfx('start');
    this.go(round === 1 ? 'draw1' : 'draw2', round === 1 ? dt : Math.max(30, dt - 15), () => this.endDraw());
  }

  private endDraw() {
    const round = this.phase === 'draw1' ? 1 : this.phase === 'draw2' ? 2 : 0;
    if (!round) return;
    for (const pad of (round === 1 ? this.cur.pads1 : this.cur.pads2).values()) this.ctx.pads.lock(pad);
    if (round === 1) {
      this.ctx.narrate(`We were all at ${this.cur.event.name}. ${this.cur.crime} One of you didn't know where you were. Let's hear your alibis.`, true);
      this.ctx.sfx('sting');
      this.go('reveal', REVEAL_TIME, () => this.nextDefense(), { fixed: true });
    } else {
      this.ctx.narrate('Here is everyone, side by side. Talk it over.', true);
      this.go('gallery', GALLERY_TIME, () => this.startLab());
    }
  }

  /**
   * Defenses per slot. Auto: one at a time up to 8 players, pairs at 9+, so the defense stretch
   * stays about the same length however many people play. Assumption, untested with real players.
   */
  defenseBatch(n = this.ctx.activeIds().length) {
    const set = Number(this.s().defenseBatch);
    if (set >= 1 && set <= 3) return set;
    return n >= 9 ? 2 : 1;
  }

  /** Cross-examination: on with 6 or fewer players (or forced on/off by the setting). */
  crossExam(n = this.ctx.activeIds().length) {
    const set = this.s().crossExam;
    if (set === true || set === 'on') return true;
    if (set === false || set === 'off') return false;
    return n <= 6;
  }

  private nextDefense(): void {
    const active = this.ctx.activeIds();
    const size = this.defenseBatch(active.length);
    const batch: string[] = [];
    while (batch.length < size) {
      this.defenseIdx++;
      const id = this.cur.order[this.defenseIdx];
      if (!id) break;
      if (active.includes(id)) batch.push(id);
    }
    this.talked.clear();
    this.asker = null;
    if (!batch.length) {
      this.defenseIdx = -1;
      this.speakers = [];
      return this.showEvidence(0);
    }
    this.speakers = batch;
    if (batch.length === 1 && this.crossExam(active.length)) {
      // The asker is the next active player in turn order, so everyone asks once and is asked once.
      const order = this.cur.order.filter((x) => active.includes(x));
      const i = order.indexOf(batch[0]);
      this.asker = order[(i + 1) % order.length] !== batch[0] ? order[(i + 1) % order.length] : null;
    }
    const names = batch.map((x) => this.ctx.name(x)).join(' and ');
    this.ctx.narrate(
      batch.length > 1 ? `${names}, explain your drawings, one after the other.` : this.asker ? `${names}, explain your drawing. Then ${this.ctx.name(this.asker)} gets one question.` : `${names}, explain your drawing.`,
      true,
    );
    const base = Number(this.s().defenseTime) || 25;
    const secs = batch.length > 1 ? Math.round(base * batch.length * 0.8) : this.asker ? base + 10 : base;
    this.go('defense', secs, () => this.nextDefense());
  }

  private showEvidence(i: 0 | 1) {
    this.evidenceShown = i + 1;
    this.ctx.narrate(`Verified evidence: ${this.evidenceText(i)}`, true);
    this.ctx.sfx('reveal');
    this.go(i === 0 ? 'evidence1' : 'evidence2', EVIDENCE_TIME, () => (i === 0 ? this.startDraw(2) : this.startVote()), { fixed: true });
  }

  /** With tampering on, the lab phase gives the murderer a secret chance to swap clue #2. */
  private startLab() {
    if (!this.tamperOn()) return this.showEvidence(1);
    this.done.clear();
    this.ctx.narrate('The lab is testing one more piece of evidence. Somebody may have tampered with it.', true);
    this.go('lab', LAB_TIME, () => this.showEvidence(1), { fixed: true });
  }

  private startVote() {
    this.cur.votes.clear();
    this.ctx.narrate(`Time to vote, in secret. Who is the ${this.villain}?`, true);
    this.go('vote', this.scaled(VOTE_TIME, 2), () => this.endVote());
  }

  private endVote() {
    if (this.phase !== 'vote') return;
    for (const [id, target] of this.cur.votes) {
      if (id === this.cur.murderer) continue;
      if (target === this.cur.murderer) this.award(id, 300);
      else this.award(this.cur.murderer, 100);
    }
    const r = voteResult(this.cur.votes.values());
    this.cur.tied = r.tied;
    this.cur.accused = r.top;
    if (!r.top && !r.tied.length) {
      this.cur.how = 'Nobody voted, so the trail went cold.';
      this.ctx.narrate('Nobody voted!', true);
    } else if (r.tied.length) this.ctx.narrate(`A tie between ${r.tied.map((id) => this.ctx.name(id)).join(' and ')}. Runoff!`, true);
    else this.ctx.narrate(`The room accuses ${this.ctx.name(r.top!)}.`, true);
    this.ctx.sfx('drum');
    this.go('voteReveal', 8, () => (this.cur.tied.length ? this.startRunoff() : this.judge()), { fixed: true });
  }

  private startRunoff() {
    this.cur.runoffVotes.clear();
    this.ctx.narrate('Runoff vote. Pick one of the tied players.', true);
    this.go('runoff', this.scaled(RUNOFF_TIME, 2), () => this.endRunoff());
  }

  private endRunoff() {
    if (this.phase !== 'runoff') return;
    for (const [id, target] of this.cur.runoffVotes) if (id !== this.cur.murderer && target === this.cur.murderer) this.award(id, 200);
    const r = voteResult(this.cur.runoffVotes.values());
    if (r.top) {
      this.cur.accused = r.top;
      this.cur.tied = [];
    } else {
      this.cur.accused = null;
      this.cur.how = 'The runoff was still tied, so nobody was arrested.';
    }
    this.judge();
  }

  private judge() {
    const c = this.cur;
    c.caught = c.accused === c.murderer;
    this.ctx.playtest?.record('case-result', {
      case: c.n, scenario: c.event.key, caught: c.caught, tampered: c.tampered,
      votes: c.votes.size, runoffVotes: c.runoffVotes.size, tied: c.tied.length,
    });
    if (c.caught) {
      c.how = `${this.ctx.name(c.murderer)} was caught.`;
      for (const id of this.ctx.ids()) if (id !== c.murderer) this.award(id, 500);
    } else {
      if (c.accused) c.how = `${this.ctx.name(c.accused)} was innocent.`;
      this.award(c.murderer, 1500);
    }
    this.ctx.narrate(
      c.caught
        ? `${this.ctx.name(c.murderer)} was the ${this.villain}! Caught red-handed.`
        : `${c.how} The real ${this.villain} was ${this.ctx.name(c.murderer)}, and they got away with it.`,
      true,
    );
    this.ctx.sfx(c.caught ? 'win' : 'lose');
    this.go('caseVerdict', 14, () => this.afterCase(), { fixed: true });
  }

  private afterCase() {
    this.history.push(this.cur);
    if (this.caseNo < this.cases) return this.startCase();
    this.end();
  }

  private end() {
    const awards = [];
    const right = new Map<string, number>();
    const against = new Map<string, number>();
    for (const c of this.history) {
      for (const [id, t] of c.votes) {
        if (id !== c.murderer && t === c.murderer) right.set(id, (right.get(id) ?? 0) + 1);
        if (t !== c.murderer) against.set(t, (against.get(t) ?? 0) + 1);
      }
    }
    const sharp = [...right].sort((a, b) => b[1] - a[1])[0];
    if (sharp) awards.push({ title: 'Sharp Eye', playerId: sharp[0], detail: `Voted for the ${this.villain} ${sharp[1]} ${sharp[1] === 1 ? 'time' : 'times'}.`, icon: '🔎' });
    const escaped = this.history.find((c) => !c.caught);
    if (escaped) awards.push({ title: 'Perfect Alibi', playerId: escaped.murderer, detail: `Never knew it was ${escaped.event.name}, and got away with it.`, icon: '🎭' });
    else if (this.history.length) {
      const c = this.history[0];
      awards.push({ title: 'Caught Out', playerId: c.murderer, detail: `Didn't know it was ${c.event.name}. Everyone noticed.`, icon: '🚔' });
    }
    const sus = [...against].sort((a, b) => b[1] - a[1])[0];
    if (sus && sus[1] > 0) awards.push({ title: 'Suspiciously Innocent', playerId: sus[0], detail: `Innocent, yet drew ${sus[1]} ${sus[1] === 1 ? 'vote' : 'votes'}.`, icon: '😇' });
    const caught = this.history.filter((c) => c.caught).length;
    const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
      { label: 'Right votes', value: right.get(id) ?? 0 },
      { label: 'Times innocent but suspected', value: against.get(id) ?? 0, lower: true },
      { label: `Cases as the ${this.villain}`, value: `${this.history.filter((c) => c.murderer === id).length} (${this.history.filter((c) => c.murderer === id && !c.caught).length} escaped)` },
    ]]));
    this.ctx.finish({
      stats,
      headline: caught === this.history.length ? 'Every case solved' : caught === 0 ? `No ${this.villain} was caught` : `${caught} of ${this.history.length} cases solved`,
      awards,
      verdict: this.history.map((c) => `Case ${c.n}: ${this.ctx.name(c.murderer)} ${c.caught ? 'was caught' : 'escaped'}.`).join(' '),
    });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    switch (type) {
      case 'ready': {
        if (this.phase !== 'briefing') throw new GameError('Not now.');
        this.ready.add(id);
        this.ctx.update();
        if (this.allIn(this.ready)) {
          const seq = this.phaseSeq;
          this.ctx.after(500, () => this.phaseSeq === seq && this.startDraw(1));
        }
        return;
      }
      case 'draw': {
        if (this.phase !== 'draw1' && this.phase !== 'draw2') throw new GameError('Not drawing right now.');
        if (this.done.has(id)) throw new GameError('Already sent.');
        const pad = (this.phase === 'draw1' ? this.cur.pads1 : this.cur.pads2).get(id);
        if (!pad) throw new GameError('You have nothing to draw.');
        if (this.ctx.pads.isBlank(pad)) throw new GameError('Draw something first!');
        this.ctx.pads.lock(pad);
        this.done.add(id);
        this.ctx.update();
        if (this.allIn(this.done)) {
          const seq = this.phaseSeq;
          this.ctx.after(400, () => this.phaseSeq === seq && this.endDraw());
        }
        return;
      }
      case 'doneTalking':
        if (this.phase !== 'defense' || !this.speakers.includes(id)) throw new GameError("It isn't your turn.");
        this.talked.add(id);
        if (this.speakers.every((x) => this.talked.has(x) || !this.ctx.activeIds().includes(x))) return this.nextDefense();
        return this.ctx.update();
      case 'lab': {
        // Everyone gets two buttons during the lab so the murderer's tap is not a tell.
        if (this.phase !== 'lab') throw new GameError('Not now.');
        if (this.done.has(id)) throw new GameError('Already chosen.');
        this.done.add(id);
        if (id === this.cur.murderer) this.cur.tampered = data?.swap === true && !!this.cur.plan.decoy;
        this.ctx.update();
        return;
      }
      case 'vote':
      case 'runoff': {
        const runoff = type === 'runoff';
        if (this.phase !== (runoff ? 'runoff' : 'vote')) throw new GameError('Not voting right now.');
        const store = runoff ? this.cur.runoffVotes : this.cur.votes;
        if (store.has(id)) throw new GameError('Already voted.');
        const target = data?.player;
        const options = this.voteOptions(id, runoff);
        if (typeof target !== 'string' || !options.includes(target)) throw new GameError('Pick someone from the list.');
        store.set(id, target);
        this.ctx.update();
        const voters = runoff ? this.ctx.activeIds().filter((x) => this.voteOptions(x, true).length > 0) : this.ctx.activeIds();
        if (this.allIn(store, voters)) {
          const seq = this.phaseSeq;
          this.ctx.after(400, () => this.phaseSeq === seq && (runoff ? this.endRunoff() : this.endVote()));
        }
        return;
      }
    }
    throw new GameError('Unknown action.');
  }

  private voteOptions(id: string, runoff: boolean) {
    return (runoff ? this.cur.tied : this.ctx.ids()).filter((x) => x !== id);
  }

  advance() {
    switch (this.phase) {
      case 'intro':
        return this.startCase();
      case 'briefing':
        return this.startDraw(1);
      case 'draw1':
      case 'draw2':
        return this.endDraw();
      case 'reveal':
      case 'defense':
        return this.nextDefense();
      case 'evidence1':
        return this.startDraw(2);
      case 'gallery':
        return this.startLab();
      case 'lab':
        return this.showEvidence(1);
      case 'evidence2':
        return this.startVote();
      case 'vote':
        return this.endVote();
      case 'voteReveal':
        return this.cur.tied.length ? this.startRunoff() : this.judge();
      case 'runoff':
        return this.endRunoff();
      case 'caseVerdict':
        return this.afterCase();
    }
  }

  /** Host "skip" during defenses jumps past all of them. */
  skip() {
    if (this.phase === 'defense' || this.phase === 'reveal') {
      this.defenseIdx = this.cur.order.length;
      return this.nextDefense();
    }
    this.advance();
  }

  onLeave(id: string) {
    if (this.phase === 'defense' && this.speakers.includes(id) && this.speakers.every((x) => x === id || this.talked.has(x) || !this.ctx.activeIds().includes(x))) return this.nextDefense();
    const stores: Record<string, { has(id: string): boolean }> = { briefing: this.ready, draw1: this.done, draw2: this.done, vote: this.cur?.votes, runoff: this.cur?.runoffVotes };
    const store = stores[this.phase];
    if (store && this.allIn(store)) {
      const seq = this.phaseSeq;
      this.ctx.after(300, () => this.phaseSeq === seq && this.advance());
    }
  }

  // ---------- views ----------
  private castView() {
    return this.ctx.ids().map((id) => {
      const ch = this.cur.plan.cast.get(id)!;
      return { id, name: ch.name, emoji: ch.emoji, tags: ch.tags.map((t) => ({ key: t, label: TAGS[t].label, emoji: TAGS[t].emoji })) };
    });
  }

  private evidenceView() {
    return Array.from({ length: this.evidenceShown }, (_, i) => {
      const tag = this.evidenceTag(i);
      return { tag, label: TAGS[tag].label, emoji: TAGS[tag].emoji, text: this.evidenceText(i), suspect: i === 1 && this.tamperOn() };
    });
  }

  /** Players matching every clue shown so far (as the room would compute it). */
  private matching() {
    const tags = Array.from({ length: this.evidenceShown }, (_, i) => this.evidenceTag(i));
    return this.ctx.ids().filter((id) => tags.every((t) => this.cur.plan.cast.get(id)!.tags.includes(t)));
  }

  private eventRevealed() {
    return !['intro', 'briefing', 'draw1'].includes(this.phase);
  }

  screenView() {
    const base: Record<string, unknown> = { phase: this.phase, villain: this.villain, caseNo: this.caseNo, cases: this.cases, tamper: this.s().tamper === true };
    if (this.phase === 'intro' || !this.cur) return base;
    const c = this.cur;
    const shared = { ...base, cast: this.castView(), event: this.eventRevealed() ? { name: c.event.name, scene: c.event.scene } : null, crime: this.eventRevealed() ? c.crime : null };
    const pads = (m: Map<string, string>) => Object.fromEntries(m);
    switch (this.phase) {
      case 'briefing':
        return { ...shared, done: [...this.ready] };
      case 'draw1':
      case 'draw2':
        return { ...shared, prompt: this.phase === 'draw2' ? c.prompt2 : null, evidence: this.evidenceView(), done: [...this.done] };
      case 'reveal':
        return { ...shared, pads1: pads(c.pads1) };
      case 'defense': {
        const id = this.speakers[0];
        return {
          ...shared,
          speaker: id,
          pad: c.pads1.get(id),
          speakers: this.speakers.map((s) => ({ id: s, pad: c.pads1.get(s), done: this.talked.has(s) })),
          asker: this.asker,
          n: this.defenseIdx + 2 - this.speakers.length,
          total: c.order.length,
        };
      }
      case 'evidence1':
      case 'evidence2':
      case 'lab':
        return { ...shared, evidence: this.evidenceView(), matching: this.matching(), labbing: this.phase === 'lab' };
      case 'gallery':
      case 'vote':
        return { ...shared, prompt: c.prompt2, pads1: pads(c.pads1), pads2: pads(c.pads2), evidence: this.evidenceView(), matching: this.matching(), done: this.phase === 'vote' ? [...c.votes.keys()] : undefined };
      case 'voteReveal':
      case 'runoff':
        return {
          ...shared,
          counts: Object.fromEntries(tally(c.votes.values()).map((x) => [x.option, x.count])),
          accused: c.accused,
          tied: c.tied,
          pads1: pads(c.pads1),
          done: this.phase === 'runoff' ? [...c.runoffVotes.keys()] : undefined,
        };
      case 'caseVerdict':
        return {
          ...shared,
          murderer: c.murderer,
          caught: c.caught,
          accused: c.accused,
          how: c.how,
          tampered: c.tampered,
          realEvidence: c.tampered ? TAGS[c.plan.evidence[1]].evidence.replace('{who}', this.villain) : null,
          pad1: c.pads1.get(c.murderer),
          pad2: c.pads2.get(c.murderer),
          deltas: c.deltas,
          last: this.caseNo >= this.cases,
        };
    }
    return shared;
  }

  /** Innocents learn the event; the murderer gets only the hint until the public reveal. */
  private secretFor(id: string) {
    const c = this.cur;
    const murderer = id === c.murderer;
    const ch = c.plan.cast.get(id);
    const out: Record<string, unknown> = {
      murderer,
      character: ch ? { name: ch.name, emoji: ch.emoji, tags: ch.tags.map((t) => TAGS[t].label) } : null,
    };
    if (!murderer || this.eventRevealed()) out.event = { name: c.event.name, scene: c.event.scene };
    if (murderer && !this.eventRevealed()) {
      const hint = this.s().hint ?? 'vague';
      out.hint =
        hint === 'none'
          ? 'No hint. You have no idea where you were. Bluff.'
          : hint === 'pair'
            ? c.pairHint
            : c.event.vague;
    }
    return out;
  }

  playerView(id: string) {
    const base: Record<string, unknown> = { phase: this.phase, villain: this.villain, caseNo: this.caseNo, cases: this.cases };
    if (this.phase === 'intro' || !this.cur) return base;
    const c = this.cur;
    const me = { ...base, ...this.secretFor(id) };
    switch (this.phase) {
      case 'briefing':
        return { ...me, ready: this.ready.has(id) };
      case 'draw1':
      case 'draw2': {
        const first = this.phase === 'draw1';
        const prompt = first ? (id === c.murderer ? MURDERER_FIRST_PROMPT : FIRST_PROMPT.replace('{event}', c.event.name)) : c.prompt2;
        return { ...me, prompt, pad: (first ? c.pads1 : c.pads2).get(id), done: this.done.has(id) };
      }
      case 'defense':
        return { ...me, speaking: this.speakers.includes(id) && !this.talked.has(id), speakers: this.speakers, partners: this.speakers.filter((x) => x !== id), speaker: this.speakers[0], asker: this.asker, asking: this.asker === id };
      case 'lab':
        return {
          ...me,
          chosen: this.done.has(id),
          ...(id === c.murderer && c.plan.decoy ? { decoy: TAGS[c.plan.decoy].label, real: TAGS[c.plan.evidence[1]].label } : {}),
        };
      case 'vote':
        return { ...me, options: this.voteOptions(id, false), voted: c.votes.get(id) ?? null };
      case 'runoff':
        return { ...me, options: this.voteOptions(id, true), voted: c.runoffVotes.get(id) ?? null };
      case 'caseVerdict':
        return { ...me, caught: c.caught };
    }
    return me;
  }

  // ---------- bots ----------
  botAct(id: string) {
    const r = this.ctx.rng;
    const c = this.cur;
    switch (this.phase) {
      case 'briefing':
        if (!this.ready.has(id)) this.action(id, 'ready', {});
        return;
      case 'draw1':
      case 'draw2': {
        if (this.done.has(id)) return;
        const pad = (this.phase === 'draw1' ? c.pads1 : c.pads2).get(id);
        const prompt = this.phase === 'draw1' ? (id === c.murderer ? MURDERER_FIRST_PROMPT : FIRST_PROMPT.replace('{event}', c.event.name)) : c.prompt2;
        const s = nextBotStrokes(pad, prompt, r);
        if (!s) return this.action(id, 'draw', {});
        try {
          for (const x of s) this.ctx.pads.stroke(id, pad, x);
        } catch {
          return this.action(id, 'draw', {});
        }
        return;
      }
      case 'defense':
        // Dumb bots pass straight away; smart ones "talk" for a moment first.
        if (this.speakers.includes(id) && !this.talked.has(id) && (botDumb(this.ctx.global) || r.chance(0.5))) this.action(id, 'doneTalking', {});
        return;
      case 'lab':
        // Smart murderers usually plant the decoy; dumb ones never bother.
        if (!this.done.has(id)) this.action(id, 'lab', { swap: botGood(this.ctx.global, r, 1.4) });
        return;
      case 'vote':
      case 'runoff': {
        const runoff = this.phase === 'runoff';
        if ((runoff ? c.runoffVotes : c.votes).has(id)) return;
        const opts = this.voteOptions(id, runoff);
        if (!opts.length) return;
        const g = this.ctx.global;
        let pick: string;
        if (botDumb(g)) pick = r.pick(opts);
        else {
          // Smart bots cannot judge drawings, so they use the evidence, a small "read" on the murderer,
          // and the votes already cast. The murderer blends in by piling onto a suspect who fits.
          const fits = opts.filter((x) => this.matching().includes(x));
          const pool = fits.length ? fits : opts;
          const tally = new Map<string, number>();
          for (const v of (runoff ? c.runoffVotes : c.votes).values()) tally.set(v, (tally.get(v) ?? 0) + 1);
          const innocentPool = pool.filter((x) => x !== c.murderer);
          if (id === c.murderer) pick = botWeighted(g, r, innocentPool.length ? innocentPool : pool, (x) => 1 + (tally.get(x) ?? 0));
          else pick = botWeighted(g, r, pool, (x) => (x === c.murderer ? 1.6 : 1) + 0.5 * (tally.get(x) ?? 0));
        }
        return this.action(id, runoff ? 'runoff' : 'vote', { player: pick });
      }
    }
  }

  debug() {
    const c = this.cur;
    if (!c) return { phase: this.phase };
    return {
      phase: this.phase,
      case: `${this.caseNo}/${this.cases}`,
      event: c.event.name,
      murderer: this.ctx.name(c.murderer),
      cast: Object.fromEntries([...c.plan.cast].map(([id, ch]) => [this.ctx.name(id), `${ch.name} [${ch.tags.join(', ')}]`])),
      evidence: c.plan.evidence,
      decoy: c.plan.decoy,
      tampered: c.tampered,
      votes: Object.fromEntries([...c.votes].map(([a, b]) => [this.ctx.name(a), this.ctx.name(b)])),
      tied: c.tied.map((x) => this.ctx.name(x)),
      accused: c.accused && this.ctx.name(c.accused),
    };
  }
}

export const sketchyalibi: GameModule = { id: 'sketchyalibi', create: (ctx) => new SketchyAlibi(ctx) };
