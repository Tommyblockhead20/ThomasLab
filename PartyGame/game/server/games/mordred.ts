// Minions of Mordred: a quest party that is being led astray, played from the villains' side of the table as much as the heroes'.
//
// Up to five quests, first side to three. Each quest is ridden on a map of three or four stops (shared/mordred-maps.ts), most of it in fog: the next stop
// has names, the one after is shapes, and the rest is hidden. How hard the map is follows how the game is going (see level). At every stop:
//  1. scout   Everyone sends a scout to look at one of the ways on, and FOG of the time the scout is wrong. Minions roaming free
//             walk up to two roads instead, to lay a trap (one each a quest, and one more between them in the smallest groups) or take a local's place (both in one turn, up to PAIRS_UP_TO players).
//             Traps go down before anyone looks. The TV only says how many scouts are out, since roamers take longer.
//     Only the roamers know where the traps are. A Minion in the party has to work it out, from their own scout (who is as often
//     wrong as anybody's) and from whatever the roamers can say out loud.
//  2. talk    The party argues and votes on the way. Votes are secret until they're all in. Roamers vote too, for nothing.
//  3. tally   Who voted for what, then the party walks there (arrive). A tie goes to the leader, a different player each vote.
// Two traps lose the first quest, and one loses any other. There is no final accusation: hiding still pays, because heroes who find each other outvote the rest.
//
// Nothing about sides reaches the TV before the finale, and scores are only added then, because a score that moves gives it away.
import type { Rng } from '../../shared/rng';
import { LEVELS, named, PICKS, type Shape } from '../../shared/mordred-maps';
import { ahead, ALIASES, CAMP, canTrap, cap, CARD_IDS, CARDS, EASIER, ending, EXTRA_TRAP_UP_TO, exits, fill, FOG, fogOf, FOLK, HILL, hitsFor, HOMECOMING, lineTime, NEW_CARDS, NOT_ROAMING, ORDER, PAIRS_UP_TO, QUESTS, sidePath, SPLIT, TRAP_LINES, TRIP, WALK, WANDERERS, within, type CardId, type Spot } from '../../shared/mordred-rules';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import type { StatRow } from '../../shared/types';
import { botDumb } from '../framework/bots';
import { assignRoles, BaseGame, GameError, type GameContext, type GameModule } from '../framework/game';

type Side = 'good' | 'evil';
type Deed = 'search' | 'trap' | 'pose';
interface Act { place: number; deed: Deed; about?: number; clear?: boolean; /** The second job, in small groups. */ also?: Act }
interface Report { place: number; deed: 'search' | 'raven'; /** What came back: is it safe? */ clear: boolean; /** Can't be wrong. */ sure?: boolean }
interface Ballot { quest: number; step: number; /** By player, as the TV showed them. */ shown: Record<string, number>; options: number[]; chosen: number; hit: boolean; /** Where the traps were when they voted. */ traps: number[]; known: boolean; claims: Claim[]; /** Somebody's ballot was lost, so the numbers prove nothing. */ missing: boolean }
interface Claim { id: string; place: number; clear: boolean; true: boolean; /** How often a scout gets that place wrong. */ fog: number }
/** Why a quest is as hard as it is. For the playtest logs. */
type Why = 'host' | 'short' | 'start' | 'even' | 'good-just' | 'good-easily' | 'evil-just' | 'evil-easily' | 'comeback';
/** One vote, for the playtest logs: only counts, and nothing about who. */
interface Turn { ways: number; trapped: number; hit: boolean; goodRight: number; goodWrong: number; minionRight: number; minionWrong: number; tie: boolean; scoutsRight: number; scoutsWrong: number; cutOff: number; cards: CardId[] }
interface QuestState {
  shape: Shape;
  level: number;
  why: Why;
  /** Which of the quest's places each spot on the map has turned out to be, and who is in. Nothing in here yet: still in the fog. */
  places: Map<number, number>;
  folk: Map<number, string>;
  /** A wanderer who'll turn up somewhere along the way. */
  stray: string | null;
  /** Every spot that has been on the TV. */
  sighted: Set<number>;
  /** Places everybody knows the name of. A roamer who went on ahead has seen more, which nobody else hears about: see `found`. */
  named: Set<number>;
  found: Map<string, Set<number>>;
  snares: number;
  turns: Turn[];
  turn: { scoutsRight: number; scoutsWrong: number; cutOff: number; cards: CardId[] };
  roamers: Set<string>;
  at: number;
  step: number;
  path: number[];
  hits: number[];
  /** Whose each trap is. Nobody's, for an old snare. */
  traps: Map<number, string>;
  posers: Map<number, { by: string; about: number; clear: boolean }>;
  /** Places where the party was lied to about the way it went on to take, so everybody can tell that was no local. */
  caught: Set<number>;
  supply: Map<string, number>;
  pos: Map<string, number>;
  acts: Map<string, Act>;
  reports: Map<string, Report[]>;
  local: { place: number; about: number; clear: boolean; line: string; lore: string; /** Somebody bought a round. */ more?: { about: number; clear: boolean; line: string } } | null;
  /** Whose vote has gone missing. */
  ballots: Set<string>;
  /** Sharp Eyes: whose scout can't be wrong this turn. */
  sure: Set<string>;
  /** Loose Helmet: who has been looked at this turn. */
  peeked: string[];
  votes: Map<string, number>;
  /** Cards played on this vote. */
  played: Map<string, { card: CardId; /** Both Ways: the vote the TV doesn't show. */ also?: number }>;
  claims: Claim[];
  trapLine: string;
  /** Safe at the last place before the end of the road, and whoever lives there says so. */
  bye: { who: string; line: string; lore: string } | null;
  won: boolean | null;
}

export class Mordred extends BaseGame {
  roles = new Map<string, Side>();
  alias = new Map<string, number>();
  cards = new Map<string, CardId>();
  used = new Set<string>();
  /** What people call their own scouts: a card everybody has, good for one use. Only ever sent back to them. */
  scoutNames = new Map<string, string>();
  /** Whose card is new this quest. */
  private dealt = new Set<string>();
  /** Loose Helmet: who each player has looked at. */
  private seen = new Map<string, Set<string>>();
  /** Who breaks ties, and the order it goes round in. */
  private line: string[] = [];
  leader = '';
  ready = new Set<string>();
  quests: number;
  need: number;
  no = 0;
  /** Wanderers who have turned up already. */
  private wandered = new Set<string>();
  q!: QuestState;
  outcomes: boolean[] = [];
  /** For each quest: was it close? See `level`. */
  private close: boolean[] = [];
  /** The maps ridden so far, and how hard each was. */
  private rode: { map: string; level: number }[] = [];
  /** The map for the next quest. Picked while everybody is looking at something else, so that the TV can paint it in the meantime. */
  private next: { shape: Shape; level: number; why: Why } | null = null;
  history: Ballot[] = [];
  /** 'good' or 'evil' once it's over. */
  winner: Side | null = null;
  tally = new Map<string, { sprung: number; laid: number; right: number; wrong: number; votes: number; fooled: number }>();
  /** Balance tool: how well bot heroes read the evidence. 1 misses nothing, 0 suspects nobody. */
  static wits = 1;
  /** Balance tool: how often a bot Minion works for Mordred when it could play innocent instead. */
  static nerve = 0.7;
  /** Bots only: every way the Minions could be spread round the table, and how well each fits what everyone has seen. */
  private guesses: { key: string; sets: { evil: Set<string>; weight: number }[] } = { key: '', sets: [] };
  /** Bots only, for the vote they're on: which Minions are up to something, and what each bot says it will vote for. */
  private bold = new Map<string, boolean>();
  private leans = new Map<string, number>();

  constructor(ctx: GameContext) {
    super(ctx);
    this.quests = Number(ctx.settings.quests) === 3 ? 3 : 5;
    this.need = Math.ceil(this.quests / 2);
    const ids = ctx.ids(), split = this.split(ids.length);
    const forced: Record<string, Side> = {};
    for (const [id, r] of Object.entries(ctx.forcedRoles)) if (r === 'good' || r === 'evil') forced[id] = r;
    // The filler has no quota of its own, so somebody pinned to Good needs one.
    this.roles = assignRoles<Side>(ids, [['evil', split.undercover + split.roamers], ['good', split.good]], 'good', ctx.rng, forced);
    const names = ctx.rng.shuffle(ALIASES.map((_, i) => i));
    this.line = ctx.rng.shuffle([...ids]);
    ids.forEach((id, i) => {
      this.alias.set(id, names[i % names.length]);
      if (ctx.settings.cards !== false) this.cards.set(id, ctx.rng.pick(CARD_IDS));
      this.tally.set(id, { sprung: 0, laid: 0, right: 0, wrong: 0, votes: 0, fooled: 0 });
    });
    this.pickMap();
    const count = ['no', 'one', 'two', 'three', 'four', 'five', 'six'], evil = split.undercover + split.roamers, wrong = this.fog;
    this.tour = [
      `Camelot has been robbed! ${this.quests === 3 ? 'Three' : 'Five'} treasures are gone, and each quest rides out for one. Whichever side ends up with ${count[this.need]} of them rules Britain.`,
      `${cap(count[split.good])} of you are true knights. The other ${count[evil]} are Minions of Mordred in borrowed armor, and only the Minions know who’s who.`,
      `At every stop, your scout looks at one of the ways on, and tells you if it’s clear or trapped.${wrong ? ` About one time in ${count[Math.round(1 / wrong)] ?? Math.round(1 / wrong)}, they’re wrong.` : ''}`,
      `Meanwhile, ${count[split.roamers]} of the Minions slip away to lay traps, and dress up as the locals to give bad directions. Real locals never lie.`,
      `Tell everyone what your scout saw, or don’t. Then vote. The Minions who slipped away vote too, but it doesn’t count. If it’s a tie, the leader’s pick wins.`,
      'It takes two traps to lose the first quest. After that, it only takes one.',
    ];
    this.go('intro', this.tourLimit(0), () => this.startRoles(), { fixed: true });
    // Skipped rules have already moved on by the time this runs.
    const seq = this.phaseSeq;
    queueMicrotask(() => { if (this.phaseSeq === seq) this.tourStep(0, seq); });
  }

  private tour: string[] = [];
  private tourAt = 0;
  private tourSecs = (k: number) => 2.5 + this.tour[k].length / 15;
  private tourLimit = (k: number) => this.tour.slice(k).reduce((a, _, i) => a + BaseGame.sayLimit(this.tourSecs(k + i), k + i === 0), 1);
  /** The TV shows one rule at a time, for as long as the narrator is reading it. */
  private tourStep(k: number, seq: number) {
    if (this.phaseSeq !== seq) return;
    if (k >= this.tour.length) return this.startRoles();
    this.tourAt = k;
    const scale = this.ctx.global.timerScale || 1;
    if (k) this.ctx.retime?.(this.tourLimit(k) * scale);
    this.sayThen(k ? this.tour[k] : `Minions of Mordred. ${this.tour[k]}`, this.tourSecs(k) * scale, k === 0, () => this.tourStep(k + 1, seq));
    this.ctx.update();
  }

  // ---------- helpers ----------
  private split(n: number) {
    return SPLIT[Math.max(5, Math.min(11, n))];
  }
  private evil(id: string) {
    return this.roles.get(id) === 'evil';
  }
  private get quest() {
    return QUESTS[ORDER[this.no - 1]];
  }
  private get m() {
    return this.q.shape;
  }
  /** The ways on from where the party is. */
  private get ways() {
    return exits(this.q.shape, this.q.at);
  }
  /** Only for places that are out of the fog. */
  private place(node: number) {
    return this.quest.places[this.q.places.get(node)!].name;
  }
  /** What a roamer's phone calls a place, in the fog or out of it. */
  private called(node: number, id?: string) {
    if (this.q.named.has(node) || (id ? this.q.found.get(id)?.has(node) : this.q.places.has(node))) return this.place(node);
    // On arriving, the next stop has no names either until the scouts go out.
    const from = this.ways.filter((n) => this.q.named.has(n) && exits(this.m, n).includes(node)).map((n) => this.place(n));
    return from.length ? `past ${from.join(from.length > 2 ? ', ' : ' and ')}` : 'deep in the fog';
  }
  private get lives() {
    return hitsFor(this.no);
  }
  /** Everybody, in leading order, starting with this one. */
  private from(id: string) {
    const i = Math.max(0, this.line.indexOf(id));
    return [...this.line.slice(i), ...this.line.slice(0, i)];
  }
  private get fog() {
    const set = this.ctx.settings.fog;
    return typeof set === 'number' ? set : FOG;
  }
  /** How often scouts get this place wrong. */
  private fogAt(node: number) {
    return this.fog ? fogOf(this.m, node) ?? this.fog : 0;
  }
  /** How hard the next quest is: about how many games in a hundred Good would win on maps like it. Whoever is running away with it gets a harder third quest, and harder still if neither win was close. */
  private level(): { level: number; why: Why } {
    const set = Number(this.ctx.settings.level), [a, b] = this.outcomes;
    if (LEVELS.includes(set)) return { level: set, why: 'host' };
    if (this.quests === 3) return { level: 50, why: 'short' };
    if (this.outcomes.length < 2) return { level: 50, why: 'start' };
    if (a !== b) return { level: 50, why: 'even' };
    // The side that was behind won the third one, so it's a fair fight again.
    if (this.outcomes.length > 2) return { level: 50, why: 'comeback' };
    // Close: Good rode into a trap on the way to winning one, or lost one with only the end of the road left to go.
    const close = this.close.some(Boolean);
    if (a) return close ? { level: 30, why: 'good-just' } : { level: 20, why: 'good-easily' };
    return close ? { level: 70, why: 'evil-just' } : { level: 80, why: 'evil-easily' };
  }
  /** Loose Helmet waits until Mordred needs just one more. */
  private get loose() {
    return this.outcomes.filter((won) => !won).length >= this.need - 1;
  }
  private soon(ms: number, fn: () => void) {
    const seq = this.phaseSeq;
    this.ctx.after(ms, () => this.phaseSeq === seq && fn());
  }

  // ---------- flow ----------
  private startRoles() {
    this.ready.clear();
    this.ctx.narrate('Your phone says whose side you’re on, and what to call yourself. Keep the first part quiet.', true);
    this.go('roles', 40, () => this.startQuest());
  }

  /** One of the three maps this hard for a group this size, and not one they have been on if that can be helped. */
  private pickMap() {
    const { level, why } = this.level(), n = this.ctx.ids().length, easier = n <= EXTRA_TRAP_UP_TO ? EASIER : 0, maps = PICKS[Math.max(5, Math.min(11, n))][Math.min(LEVELS.length - 1, LEVELS.indexOf(level) + easier)], rode = this.rode.map((x) => x.map), fresh = maps.filter((x) => !rode.includes(x));
    this.next = { shape: named(this.ctx.rng.pick(fresh.length ? fresh : maps.filter((x) => x !== rode.at(-1)))), level, why };
  }
  private rows(m: Shape) {
    return Array.from({ length: Math.max(...m.layer) }, (_, l) => m.layer.filter((x) => x === l + 1).length);
  }

  private startQuest() {
    this.no++;
    this.ready.clear();
    const { rng } = this.ctx, ids = this.ctx.ids(), n = ids.length;
    const here = new Set(this.ctx.activeIds());
    const evil = ids.filter((id) => this.evil(id)), able = evil.filter((id) => here.has(id));
    // Drawn afresh every quest, so sitting one out never clears anybody.
    const roamers = rng.sample(able.length ? able : evil, this.split(n).roamers);
    if (!this.next) this.pickMap();
    const { shape, level, why } = this.next!;
    this.next = null;
    this.rode.push({ map: shape.name, level });
    const strays = WANDERERS.filter((w) => !this.wandered.has(w.name));
    this.q = {
      shape, level, why, places: new Map(), folk: new Map(), stray: strays.length && rng.chance(0.85) ? rng.pick(strays).name : null, sighted: new Set(), named: new Set(), found: new Map(), snares: 0, turns: [], turn: { scoutsRight: 0, scoutsWrong: 0, cutOff: 0, cards: [] },
      roamers: new Set(roamers), at: CAMP, step: 1, path: [], hits: [], traps: new Map(), posers: new Map(), caught: new Set(),
      supply: new Map(roamers.map((id, i) => [id, i === 0 && n <= EXTRA_TRAP_UP_TO ? 2 : 1])),
      pos: new Map(ids.map((id) => [id, CAMP])), acts: new Map(), reports: new Map(ids.map((id) => [id, []])),
      local: null, ballots: new Set(), sure: new Set(), peeked: [], votes: new Map(), played: new Map(), claims: [], trapLine: '', bye: null, won: null,
    };
    for (let i = 0; i < (shape.snares ?? 0); i++) {
      const spots = shape.layer.map((_, x) => x).filter((x) => canTrap(shape, x, this.q.traps.keys(), CAMP));
      if (!spots.length) break;
      this.q.traps.set(rng.pick(spots), '');
      this.q.snares++;
    }
    this.unveil();
    this.dealt.clear();
    if (this.quests === 5 && this.no === NEW_CARDS) for (const id of this.used) {
      this.cards.set(id, rng.pick(CARD_IDS.filter((c) => c !== this.cards.get(id))));
      this.dealt.add(id);
    }
    for (const id of this.dealt) this.used.delete(id);
    const last = this.outcomes.length === this.quests - 1;
    const { snares } = this.q, old = snares === 0 ? '' : ` ${snares === 1 ? 'There’s an old snare' : `There are ${snares === 2 ? 'two' : 'three'} old snares`} out there from the last war, and nobody remembers where.`;
    this.ctx.narrate(`Quest ${this.no}. ${this.quest.from} says: ${this.quest.ask}${old}`, true, last ? 'last' : this.no === 1 ? 'start' : undefined);
    this.ctx.sfx('open');
    this.go('brief', 30, () => this.startScout());
  }

  /** The fog lifts off the next stop: every way on gets a name, and somebody who's in. The one after that shows up as shapes. */
  private unveil() {
    const q = this.q, { rng } = this.ctx, fresh = this.ways.filter((n) => !q.places.has(n));
    for (const n of fresh) this.settle(n);
    for (const n of this.ways) q.named.add(n);
    if (q.stray && fresh.length && rng.chance(0.5)) {
      q.folk.set(rng.pick(fresh), q.stray);
      this.wandered.add(q.stray);
      q.stray = null;
    }
    for (const n of this.ways) for (const x of [n, ...exits(this.m, n)]) q.sighted.add(x);
  }

  /** Make up our minds what a spot is, and who's in. */
  private settle(n: number) {
    const q = this.q, { rng } = this.ctx, { places } = this.quest, end = !exits(this.m, n).length, used = new Set(q.places.values());
    let pool = places.map((_, i) => i).filter((i) => !used.has(i));
    if (!pool.length) {
      // Out of names. Take one back from somewhere they rode straight past, and only from somewhere they looked at if there's nowhere else.
      const left = ahead(this.m, q.at), past = [...q.places].filter(([x]) => !q.path.includes(x) && !left.includes(x)), [old, i] = past.find(([x]) => !q.named.has(x)) ?? past[0];
      q.places.delete(old);
      q.folk.delete(old);
      q.named.delete(old);
      for (const seen of q.found.values()) seen.delete(old);
      pool = [i];
    }
    const fit = pool.filter((i) => places[i].who.some((w) => w.bye) === end), i = rng.pick(fit.length ? fit : pool), who = places[i].who.filter((w) => !end || w.bye);
    q.places.set(n, i);
    q.folk.set(n, rng.pick(who.length ? who : places[i].who).name);
  }

  private startScout() {
    const q = this.q;
    q.acts.clear();
    q.votes.clear();
    q.played.clear();
    q.claims = [];
    this.bold.clear();
    this.leans.clear();
    q.ballots.clear();
    q.sure.clear();
    q.peeked = [];
    q.local = null;
    q.turn = { scoutsRight: 0, scoutsWrong: 0, cutOff: 0, cards: [] };
    this.unveil();
    const here = new Set(this.ctx.activeIds()), after = this.from(this.leader).slice(1);
    this.leader = after.find((id) => here.has(id)) ?? after[0];
    const who = this.ctx.name(this.leader);
    this.ctx.narrate(this.history.length ? `Scouts out again. ${who} leads.` : `Send out your scouts. Everybody. ${who} leads first, and breaks the tie if there is one.`, true);
    this.go('scout', Number(this.ctx.settings.scoutTime) || 60, () => this.endScout());
  }

  private endScout() {
    if (this.phase !== 'scout') return;
    const q = this.q, { rng } = this.ctx;
    // Traps are already down by now, so everyone sees the place as the party would find it.
    for (const [id, a] of q.acts) {
      if (a.deed === 'search') {
        const clear = !q.traps.has(a.place), sure = q.sure.has(id);
        const wrong = !sure && rng.chance(this.fogAt(a.place));
        q.reports.get(id)!.push({ place: a.place, deed: 'search', clear: wrong ? !clear : clear, sure });
        if (!q.roamers.has(id)) q.turn[wrong ? 'scoutsWrong' : 'scoutsRight']++;
      }
    }
    if (q.at !== CAMP) {
      const about = q.posers.get(q.at)?.about ?? rng.pick(this.ways);
      q.local = { place: q.at, about, ...this.hear(q.at, about), lore: FOLK[q.folk.get(q.at)!].lore };
    }
    q.claims = this.botClaims();
    this.ctx.narrate(q.local ? `${cap(q.folk.get(q.at)!)} says: ${q.local.lore} ${q.local.line}` : 'Your scouts are back. Talk it over, then vote.', true, 'talk');
    // The local gets the screen to themselves first, and that doesn't come out of anybody's arguing time.
    this.go('talk', this.scaled(Number(this.ctx.settings.talkTime) || 90, 3, 7) + (q.local ? Math.round((lineTime(q.local.lore) + lineTime(q.local.line)) / 1000) : 0), () => this.endTalk());
  }

  /** What the local at a place says about somewhere further on. One of the Minions in a costume lies. */
  private answer(place: number, about: number): boolean {
    const real = !this.q.traps.has(about), poser = this.q.posers.get(place);
    return poser ? (poser.about === about ? poser.clear : !real) : real;
  }

  /** The same, word for word. */
  private hear(place: number, about: number) {
    const clear = this.answer(place, about);
    return { clear, line: fill(this.ctx.rng.pick(FOLK[this.q.folk.get(place)!][clear ? 'clear' : 'danger']), this.place(about)) };
  }

  private endTalk() {
    if (this.phase !== 'talk') return;
    const q = this.q, options = this.ways, { rng } = this.ctx;
    const weight = new Map(options.map((o) => [o, 0]));
    for (const [id, to] of q.votes) if (!q.roamers.has(id) && !q.ballots.has(id)) {
      const { card, also } = q.played.get(id) ?? {};
      weight.set(to, weight.get(to)! + (card === 'double' ? 2 : 1));
      if (also !== undefined) weight.set(also, weight.get(also)! + 1);
    }
    const top = Math.max(...weight.values()), tied = options.filter((o) => weight.get(o) === top);
    const word = [...q.played].find(([id, p]) => p.card === 'tiebreak' && !q.roamers.has(id) && !q.ballots.has(id) && tied.includes(q.votes.get(id)!));
    // The leader's own vote settles it, or else that of whoever leads next. Roaming or robbed of a ballot, it's all the same: a leader who was passed over would be given away.
    const says = this.from(this.leader).find((id) => tied.includes(q.votes.get(id)!));
    const chosen = q.votes.get((tied.length > 1 && word?.[0]) || says || '') ?? rng.pick(tied);
    const shown: Record<string, number> = Object.fromEntries(q.votes);
    const hit = q.traps.has(chosen);
    for (const [id, to] of q.votes) {
      const t = this.tally.get(id)!;
      t.votes++;
      if (q.traps.has(to)) t.wrong++;
      else t.right++;
    }
    const count = (evil: boolean, trap: boolean) => [...q.votes].filter(([id, to]) => !q.roamers.has(id) && this.evil(id) === evil && q.traps.has(to) === trap).length;
    q.turns.push({ ways: options.length, trapped: options.filter((o) => q.traps.has(o)).length, hit, goodRight: count(false, false), goodWrong: count(false, true), minionRight: count(true, true), minionWrong: count(true, false), tie: tied.length > 1, ...q.turn, cards: [...q.turn.cards, ...[...q.played.values()].map((x) => x.card), ...[...q.sure].map(() => 'sharp' as CardId)] });
    this.history.push({ quest: this.no, step: q.step, shown, options, chosen, hit, traps: [...q.traps.keys()], known: false, claims: q.claims, missing: q.ballots.size > 0 });
    this.ctx.narrate(`The votes are in.${q.ballots.size ? ' Well, most of them. A ballot has gone missing, and nobody knows whose.' : ''} The party is going by ${this.place(chosen)}.`, true, 'vote');
    this.ctx.sfx('drum');
    this.go('tally', 9, () => this.arrive(), { fixed: true });
  }

  private arrive() {
    if (this.phase !== 'tally') return;
    const q = this.q, b = this.history.at(-1)!;
    for (const l of [q.local, q.local?.more]) if (l?.about === b.chosen && l.clear === b.hit) q.caught.add(q.at);
    q.at = b.chosen;
    q.path.push(b.chosen);
    if (b.hit) {
      // Nobody gets the credit for an old snare.
      const by = this.tally.get(q.traps.get(b.chosen)!);
      if (by) by.sprung++;
      q.traps.delete(b.chosen);
      q.hits.push(b.chosen);
      q.trapLine = this.ctx.rng.pick(TRAP_LINES);
    }
    const lost = q.hits.length >= this.lives, who = q.folk.get(b.chosen)!;
    q.bye = !b.hit && !this.ways.length ? { who, line: FOLK[who].bye ?? 'That’s the end of the road, right there. You can’t miss it.', lore: FOLK[who].lore } : null;
    this.ctx.sfx('whoosh');
    this.go('arrive', q.bye ? Math.round((TRIP + lineTime(q.bye.lore) + lineTime(q.bye.line)) / 1000) : 9, () => this.afterArrive(), { fixed: true });
    this.soon(TRIP, () => {
      this.ctx.sfx(b.hit ? 'crash' : 'correct');
      if (b.hit) this.ctx.narrate(`It’s a trap! ${q.trapLine}${lost ? '' : ' One more of those and the quest is over.'}`, true, 'lose');
      else this.ctx.narrate(`${cap(this.place(b.chosen))}, safe and sound.${q.bye ? ` ${cap(who)} says: ${q.bye.lore} ${q.bye.line}` : ''}`, true, 'good');
    });
  }

  private afterArrive() {
    const q = this.q;
    if (q.hits.length >= this.lives) return this.endQuest(false);
    if (!this.ways.length) return this.endQuest(true);
    q.step++;
    this.startScout();
  }

  private endQuest(won: boolean) {
    const line = won ? this.quest.win : this.quest.lose;
    this.q.won = won;
    this.outcomes.push(won);
    const good = this.outcomes.filter(Boolean).length, bad = this.outcomes.length - good;
    const q = this.q, late = !won && !this.ways.length, snares = [...q.traps.values()].filter((by) => !by).length;
    this.close.push(won ? q.hits.length > 0 : late);
    this.ctx.playtest?.record('quest-result', {
      quest: this.no, players: this.ctx.ids().length, bots: this.ctx.ids().filter((id) => this.ctx.isBot(id)).length, level: q.level, why: q.why, map: q.shape.name, won, late, hits: q.hits.length, stop: q.step,
      laid: q.traps.size - snares + q.hits.length - (q.snares - snares), snares: q.snares, snaresSprung: q.snares - snares, disguises: q.posers.size, disguisesMet: q.path.filter((n) => q.posers.has(n)).length, disguisesCaught: q.caught.size,
      // The rules it was ridden under, so that old logs still make sense after a change.
      lives: this.lives, fog: this.fog, supply: q.roamers.size + (this.ctx.ids().length <= EXTRA_TRAP_UP_TO ? 1 : 0), walk: WALK, secret: true, maps: 4, cards: this.ctx.settings.cards !== false, turns: q.turns,
    });
    if (good >= this.need) this.winner = 'good';
    else if (bad >= this.need) this.winner = 'evil';
    else this.pickMap();
    // The traps they missed stay secret, or the votes would sort everybody out, and so do costumes nobody has seen through: a local who was real
    // told the truth, so knowing which is which would give the traps away too. With nothing left to play for, it all comes out.
    if (this.winner) for (const b of this.history) b.known = true;
    this.ctx.narrate(line, true);
    this.ctx.sfx(won ? 'win' : 'lose');
    this.go('questEnd', won ? 18 : 13, () => (this.winner ? this.finale() : this.startQuest()), { fixed: true });
    if (won) this.soon(HOMECOMING, () => this.ctx.narrate(`King Arthur says: ${this.quest.thanks}`, true));
  }

  private finale() {
    const good = this.winner === 'good';
    for (const id of this.ctx.ids()) {
      const t = this.tally.get(id)!;
      // The whole side wins together. The other side is placed by how well each of them did.
      this.ctx.addScore(id, this.roles.get(id) === this.winner ? 2000 : this.evil(id) ? t.sprung * 100 + t.wrong * 25 : t.right * 50);
    }
    this.ctx.playtest?.record('game-result', { players: this.ctx.ids().length, bots: this.ctx.ids().filter((id) => this.ctx.isBot(id)).length, winner: this.winner, outcomes: this.outcomes, levels: this.rode.map((x) => x.level), maps: this.rode.map((x) => x.map), settings: { quests: this.quests, level: Number(this.ctx.settings.level) || 0, fog: this.fog, cards: this.ctx.settings.cards !== false } });
    this.ctx.narrate(`${good ? 'Camelot stands!' : 'Camelot falls.'} ${ending(this.outcomes, good)} Now, helmets off.`, true, good ? 'caught' : 'escaped');
    this.ctx.sfx('sting');
    this.go('finale', 19, () => this.end(), { fixed: true });
  }

  private end() {
    const ids = this.ctx.ids(), good = this.winner === 'good', home = this.outcomes.flatMap((won, i) => (won ? [QUESTS[ORDER[i]].prize] : [])).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const best = (who: string[], by: (id: string) => number) => who.filter((id) => by(id) > 0).sort((a, b) => by(b) - by(a))[0];
    const heroes = ids.filter((id) => !this.evil(id)), minions = ids.filter((id) => this.evil(id)), t = (id: string) => this.tally.get(id)!;
    const awards = [];
    const trapper = best(minions, (id) => t(id).sprung);
    if (trapper) awards.push({ title: 'Trapmaster', playerId: trapper, detail: `The party walked into ${t(trapper).sprung} of their traps.`, icon: '🕸️' });
    const compass = best(heroes, (id) => (t(id).votes >= 3 ? t(id).right / t(id).votes : 0));
    if (compass) awards.push({ title: 'True North', playerId: compass, detail: `Picked a safe way ${t(compass).right} times out of ${t(compass).votes}.`, icon: '🧭' });
    const lost = best(heroes, (id) => t(id).wrong);
    if (lost && lost !== compass) awards.push({ title: 'Honorary Minion', playerId: lost, detail: `A true knight, and voted for ${t(lost).wrong} ${t(lost).wrong === 1 ? 'trap' : 'traps'} anyway.`, icon: '🤦' });
    const face = best(minions, (id) => t(id).fooled);
    if (face) awards.push({ title: 'Master of Disguise', playerId: face, detail: `Took a local’s place ${t(face).fooled} ${t(face).fooled === 1 ? 'time' : 'times'}.`, icon: '🎭' });
    const stats: Record<string, StatRow[]> = Object.fromEntries(ids.map((id) => [id, [
      { label: 'Votes for a safe way', value: t(id).right },
      { label: 'Votes for a trap', value: t(id).wrong, lower: true },
      { label: 'Side', value: this.evil(id) ? 'Minion of Mordred' : 'True knight' },
      ...(this.evil(id) ? [{ label: 'Traps sprung', value: `${t(id).sprung} of ${t(id).laid}` }] : []),
    ]]));
    const enough = ACHIEVEMENT_TARGETS.mm_min_votes, achievements: Record<string, EarnedAchievement[]> = {};
    for (const id of ids) {
      const { right, wrong, votes, sprung } = t(id), list: EarnedAchievement[] = (achievements[id] = []);
      if (votes >= enough && !wrong) list.push({ id: 'mm_safe', value: right });
      else if (votes >= enough && right === wrong) list.push({ id: 'mm_coin', value: wrong });
      if (good && !this.evil(id)) list.push('mm_win');
      if (!good && this.evil(id) && sprung >= ACHIEVEMENT_TARGETS.mm_traitor_traps) list.push({ id: 'mm_traitor', value: sprung });
      if (this.scoutNames.has(id)) list.push('mm_scout');
    }
    this.ctx.finish({
      achievements,
      headline: good ? `${home.replace(/ and The /, ' and the ').replace(/, The /, ', the ')} came home.` : home ? `Only ${home.replace(/^The /, 'the ')} came home.` : 'Not one treasure came home.',
      verdict: good ? 'Camelot stands' : 'Camelot falls',
      awards, stats,
    });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    if (!this.roles.has(id)) throw new GameError('You’re not in this game.');
    const q = this.q;
    switch (type) {
      case 'ready':
        if (this.phase !== 'roles' && this.phase !== 'brief') throw new GameError('Not now.');
        this.ready.add(id);
        this.ctx.update();
        if (this.allIn(this.ready)) this.soon(500, () => this.advance());
        return;
      case 'scoutName': {
        const name = String(data?.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 24);
        if (this.phase !== 'scout' || this.ctx.settings.cards === false) throw new GameError('Not now.');
        if (this.scoutNames.has(id)) throw new GameError('Your scout has a name already.');
        if (!name) throw new GameError('Type a name first.');
        this.scoutNames.set(id, name);
        this.ctx.update(id);
        return;
      }
      case 'scout': {
        if (this.phase !== 'scout') throw new GameError('The scouts are already out.');
        // A scout can be sent somewhere else until everyone's are out, which gives people something to do while the roamers are busy.
        if (q.acts.has(id) && q.roamers.has(id)) throw new GameError('Your scout is already out.');
        const act = this.readAct(id, data);
        if (data?.card === true) {
          if (this.cards.get(id) !== 'sharp' || this.used.has(id)) throw new GameError('You can’t play that now.');
          if (q.roamers.has(id)) throw new GameError('You know where the traps are. Keep that for later.');
          this.used.add(id);
          q.sure.add(id);
        }
        this.scout(id, act);
        return;
      }
      case 'vote': {
        if (this.phase !== 'talk') throw new GameError('Not voting right now.');
        if (q.votes.has(id)) throw new GameError('Already voted.');
        const options = this.ways, to = data?.to;
        if (!options.includes(to)) throw new GameError('Pick one of the ways on.');
        const card = data?.card === true ? this.cards.get(id) : undefined;
        if (data?.card === true) {
          if (!card || this.used.has(id) || CARDS[card].when !== 'vote') throw new GameError('You can’t play that now.');
          if (q.roamers.has(id) && NOT_ROAMING.includes(card)) throw new GameError('Keep that for when your vote counts.');
          if (card === 'both' && options.length < 3) throw new GameError('There are only two ways on. Keep that for later.');
          if (card === 'both' && (!options.includes(data?.also) || data.also === to)) throw new GameError('Pick a second way.');
          this.used.add(id);
          q.played.set(id, { card, also: card === 'both' ? data.also : undefined });
        }
        q.votes.set(id, to);
        this.ctx.update();
        if (this.allIn(q.votes)) this.soon(600, () => this.endTalk());
        return;
      }
    }
    if (type === 'card') return this.playCard(id, data);
    throw new GameError('Unknown action.');
  }

  /** The cards that do something straight away, while everybody is arguing. */
  private playCard(id: string, data: any) {
    const q = this.q, card = this.cards.get(id), who = data?.id as string;
    if (this.phase !== 'talk' || !card || this.used.has(id) || CARDS[card].when !== 'talk') throw new GameError('You can’t play that now.');
    if (card === 'raven') {
      if (!this.ways.includes(data?.place)) throw new GameError('Pick one of the ways on.');
      if (q.roamers.has(id)) throw new GameError('You know where the traps are. Keep that for later.');
      q.reports.set(id, [...(q.reports.get(id) ?? []), { place: data.place, deed: 'raven', sure: true, clear: !q.traps.has(data.place) }]);
    } else if (card === 'round') {
      const rest = q.local ? this.ways.filter((n) => n !== q.local!.about) : [];
      if (!q.local || q.local.more) throw new GameError(q.local ? 'They’ve had enough already.' : 'There’s nobody here to buy one for.');
      const about = this.ctx.rng.pick(rest);
      q.local.more = { about, ...this.hear(q.at, about) };
      this.ctx.narrate(`Somebody buys ${q.folk.get(q.at)} a drink. ${q.local.more.line}`, true);
    } else {
      if (who === id || !this.roles.has(who)) throw new GameError('Pick one of the others.');
      if (card === 'ballot') q.ballots.add(who);
      else {
        if (!this.loose) throw new GameError('Not until Mordred is one treasure from winning.');
        this.seen.set(id, new Set([...(this.seen.get(id) ?? []), who]));
        // Out loud, so that anybody can say it was them, and say what they like about it.
        q.peeked.push(who);
        this.ctx.narrate(`Somebody has had a look under ${this.ctx.name(who)}’s helmet.`, true);
      }
    }
    this.used.add(id);
    q.turn.cards.push(card);
    if (card === 'round') this.ctx.sfx('pop');
    this.ctx.update();
  }

  private get pairs() {
    return this.roles.size <= PAIRS_UP_TO;
  }

  /** Where this player's scout can get to: the ways on, or for a roamer anywhere two roads off that still matters. With nothing like that in reach, wherever gets them closest to catching up. */
  private reach(id: string) {
    if (!this.q.roamers.has(id)) return this.ways;
    const go = within(this.m, this.q.pos.get(id) ?? CAMP).filter((n) => n !== CAMP), next = ahead(this.m, this.q.at), near = go.filter((n) => next.includes(n));
    if (near.length) return near.sort((a, b) => a - b);
    const gap = (n: number) => { let d = 1; while (d < 9 && !within(this.m, n, d).some((x) => next.includes(x))) d++; return d; };
    const least = Math.min(...go.map(gap));
    return go.filter((n) => gap(n) === least).sort((a, b) => a - b);
  }
  /** The party has gone somewhere this roamer can't get to in one go. */
  private behind(id: string) {
    const next = ahead(this.m, this.q.at);
    return this.q.roamers.has(id) && !this.reach(id).some((n) => next.includes(n));
  }
  /** Where a roamer who has gone to `via` can still get to with what's left of the two roads. */
  private roadsLeft(id: string, via: number) {
    const from = this.q.pos.get(id) ?? CAMP, used = [0, 1].find((d) => within(this.m, from, d).includes(via)) ?? WALK;
    return within(this.m, via, WALK - used);
  }
  /** The next stop's places that a roamer could take over, and which way each could send the party. Pointless at the last stop, where nobody asks the way. */
  private costumes(id: string) {
    if (!this.q.roamers.has(id)) return [];
    const reach = this.reach(id);
    return this.ways.filter((n) => reach.includes(n) && !this.q.posers.has(n) && exits(this.m, n).length).map((place) => ({ place, about: exits(this.m, place) }));
  }

  private readAct(id: string, data: any): Act {
    const act = this.readDeed(id, data);
    if (data?.also === undefined || data.also === null) return act;
    if (!this.pairs || !this.q.roamers.has(id) || act.deed === 'pose') throw new GameError('Your scout only has time for one thing.');
    const also = this.readDeed(id, data.also);
    if (also.deed !== 'pose') throw new GameError('Your scout only has time for one thing.');
    if (!this.roadsLeft(id, act.place).includes(also.place)) throw new GameError('That’s too far to walk in one go.');
    return { ...act, also };
  }
  private readDeed(id: string, data: any): Act {
    const q = this.q, place = data?.place, deed = data?.deed as Deed, roaming = q.roamers.has(id);
    if (!this.reach(id).includes(place)) throw new GameError('Your scout can’t get there.');
    if (deed === 'search') return { place, deed };
    if (deed === 'trap') {
      if (!roaming) throw new GameError('You can’t do that.');
      if (!(q.supply.get(id)! > 0)) throw new GameError('You’re out of traps.');
      if (q.traps.has(place)) throw new GameError('There’s a trap there already.');
      if (!ahead(this.m, q.at).includes(place)) throw new GameError('The party has gone another way.');
      if (!canTrap(this.m, place, q.traps.keys(), q.at)) throw new GameError('That would leave no safe way through.');
      return { place, deed };
    }
    if (deed === 'pose') {
      if (!roaming) throw new GameError('You can’t do that.');
      if (q.posers.has(place)) throw new GameError('One of you is already in that costume.');
      const spot = this.costumes(id).find((x) => x.place === place);
      if (!spot) throw new GameError('Nobody there would be asked the way.');
      if (!spot.about.includes(data?.about)) throw new GameError('Pick somewhere further on.');
      return { place, deed, about: data.about, clear: data?.clear === true };
    }
    throw new GameError('Pick something to do there.');
  }

  private perform(id: string, act: Act) {
    const q = this.q, t = this.tally.get(id)!;
    if (act.deed === 'trap') {
      q.traps.set(act.place, id);
      q.supply.set(id, q.supply.get(id)! - 1);
      t.laid++;
    } else if (act.deed === 'pose') {
      q.posers.set(act.place, { by: id, about: act.about!, clear: act.clear! });
      t.fooled++;
    }
  }

  private scout(id: string, act: Act) {
    const q = this.q;
    if (this.behind(id)) q.turn.cutOff++;
    this.perform(id, act);
    if (act.also) this.perform(id, act.also);
    q.pos.set(id, act.also?.place ?? act.place);
    // Standing in the fog, a roamer can see where they are. Nobody else hears, so naming it out loud too soon would give them away.
    if (q.roamers.has(id) && !q.named.has(act.place) && ahead(this.m, q.at).includes(act.place)) {
      if (!q.places.has(act.place)) this.settle(act.place);
      q.found.set(id, new Set([...(q.found.get(id) ?? []), act.place]));
    }
    if (!q.reports.has(id)) q.reports.set(id, []);
    q.acts.set(id, act);
    this.ctx.update();
    if (this.allIn(q.acts)) this.soon(600, () => this.endScout());
  }

  advance() {
    switch (this.phase) {
      case 'intro': return this.startRoles();
      case 'roles': return this.startQuest();
      case 'brief': return this.startScout();
      case 'scout': return this.endScout();
      case 'talk': return this.endTalk();
      case 'tally': return this.arrive();
      case 'arrive': return this.afterArrive();
      case 'questEnd': return this.winner ? this.finale() : this.startQuest();
      case 'finale': return this.end();
    }
  }

  onLeave() {
    const waiting: Record<string, { has(id: string): boolean } | undefined> = { roles: this.ready, brief: this.ready, scout: this.q?.acts, talk: this.q?.votes };
    const store = waiting[this.phase];
    if (store && this.allIn(store)) this.soon(300, () => this.advance());
  }

  // ---------- views ----------
  /** How each player has voted on this quest: into a trap, somewhere safe, or another way than the party went. Public: it only uses what the TV has shown. */
  private record() {
    return [...this.alias].sort(([, a], [, b]) => a - b).map(([id, alias]) => ({
      id, alias,
      marks: this.history.filter((b) => b.quest === this.no && (this.phase !== 'tally' || b !== this.history.at(-1))).map((b) => {
        if (!(id in b.shown)) return '-';
        const to = b.shown[id];
        if (b.known) return b.traps.includes(to) ? 'x' : 'o';
        return to === b.chosen ? (b.hit ? 'x' : 'o') : '?';
      }).join(''),
    }));
  }

  /** What's on the map: names on every place they have been to or been offered, clouds over the stop after that, and nothing past it. Every name comes out when the quest is over.
   *  Whoever is roaming has the whole map on their phone, with the side paths. */
  private map(id?: string) {
    const whole = id !== undefined, found = id === undefined ? undefined : this.q.found.get(id), q = this.q, m = this.m, left = ahead(m, q.at), known = new Set([CAMP, ...q.path]), over = this.phase === 'questEnd' || this.phase === 'finale', all = whole || over;
    const spots = m.layer.flatMap((layer, n): Spot[] => {
      if (!all && !q.sighted.has(n)) return [];
      const reach = left.includes(n), open = q.places.has(n) && (over || known.has(n) || q.named.has(n) || !!found?.has(n)), fog = fogOf(m, n);
      return [{
        n, layer, lane: m.lane[n], kind: open ? 'named' : reach || over ? 'fog' : 'past',
        ...(open ? { place: q.places.get(n), who: q.folk.get(n) } : {}), ...(fog === undefined ? {} : { land: fog <= HILL ? 'hill' : 'marsh' }), ...(whole ? { called: this.called(n, id) } : {}),
      }];
    });
    const kind = new Map<number, Spot['kind']>([[CAMP, 'named'], ...spots.map((s): [number, Spot['kind']] => [s.n, s.kind])]);
    const roads = [CAMP, ...spots.map((s) => s.n)].flatMap((a) => exits(m, a).filter((b) => kind.has(b) && (all || (kind.get(a) === 'named' && kind.get(b) !== 'past'))).map((b) => [a, b]));
    return {
      quest: ORDER[this.no - 1], at: q.at, path: q.path, hits: q.hits, options: ['scout', 'talk', 'tally'].includes(this.phase) ? this.ways : [], step: q.step, spots, roads, rows: this.rows(m),
      // Every road out of the last stop goes to the same door, so there is nothing to give away.
      ends: spots.filter((s) => (over || s.kind !== 'past') && !exits(m, s.n).length).map((s) => s.n), snares: q.snares, lives: this.lives,
      ...(whole ? { side: m.layer.flatMap((_, a) => m.layer.flatMap((__, b) => (a < b && sidePath(m, a, b) ? [[a, b]] : []))) } : {}),
    };
  }

  screenView() {
    const base: Record<string, unknown> = { phase: this.phase, quests: this.quests, need: this.need, no: this.no, outcomes: this.outcomes, next: this.next && { quest: ORDER[this.no], rows: this.rows(this.next.shape) } };
    if (this.phase === 'intro') return { ...base, split: this.split(this.ctx.ids().length), fog: this.fog, step: this.tourAt, text: this.tour[this.tourAt] };
    if (this.phase === 'roles') return { ...base, done: [...this.ready], cast: [...this.alias].map(([id, alias]) => ({ id, alias })), split: this.split(this.ctx.ids().length) };
    const q = this.q, last = this.history.at(-1);
    const shared = { ...base, map: this.map(), prize: this.no - 1, record: this.record(), leader: this.leader };
    switch (this.phase) {
      case 'brief': return { ...shared, done: [...this.ready] };
      // How many, but not who: the last ones in are mostly the roamers.
      case 'scout': return { ...shared, out: q.acts.size, of: this.ctx.activeIds().length };
      case 'talk': return { ...shared, done: [...q.votes.keys()], peeked: q.peeked, local: q.local, says: q.claims.map(({ id, place, clear }) => ({ id, place, clear })) };
      case 'tally': return { ...shared, options: last!.options, shown: last!.shown, votes: Object.keys(last!.shown).length, chosen: last!.chosen, missing: q.ballots.size };
      case 'arrive': return { ...shared, hit: last!.hit, trapLine: last!.hit ? q.trapLine : null, lost: q.hits.length >= this.lives, bye: q.bye };
      case 'questEnd': return { ...shared, won: q.won, left: this.winner ? [...q.traps.keys()] : [], posed: (this.winner ? [...q.posers.keys()] : [...q.caught]).map((place) => ({ place, met: q.path.includes(place) })), over: !!this.winner };
      case 'finale': return { ...shared, winner: this.winner, cast: this.ctx.ids().map((id) => ({ id, alias: this.alias.get(id), evil: this.evil(id) })) };
    }
    return shared;
  }

  playerView(id: string) {
    const base: Record<string, unknown> = { phase: this.phase, no: this.no, quests: this.quests };
    if (this.phase === 'intro' || !this.roles.has(id)) return base;
    const evil = this.evil(id), card = this.cards.get(id);
    const me: Record<string, unknown> = { ...base, alias: this.alias.get(id), scoutName: this.scoutNames.get(id) ?? '', canName: this.ctx.settings.cards !== false && !this.scoutNames.has(id), evil, card: card ?? null, cardUsed: this.used.has(id), locked: card === 'helmet' && !this.loose, seen: [...(this.seen.get(id) ?? [])].map((x) => ({ id: x, minion: this.evil(x) })) };
    if (evil) me.team = this.ctx.ids().filter((x) => x !== id && this.evil(x)).map((x) => ({ id: x }));
    if (this.phase === 'roles') return { ...me, ready: this.ready.has(id) };
    const q = this.q, roaming = q.roamers.has(id);
    me.map = this.map(roaming ? id : undefined);
    me.roaming = roaming;
    if (evil) {
      // The traps are the roamers' business. Whoever rides with the party has to be told, somehow.
      if (roaming) me.plot = { traps: [...q.traps.keys()], posers: [...q.posers].map(([place, p]) => ({ place, about: p.about, clear: p.clear })), left: q.supply.get(id) ?? 0 };
      me.team = (me.team as { id: string }[]).map((x) => ({ ...x, roaming: q.roamers.has(x.id) }));
    }
    switch (this.phase) {
      case 'brief': return { ...me, ready: this.ready.has(id), newCard: this.dealt.has(id) };
      case 'scout': {
        const act = q.acts.get(id), reach = this.reach(id), trappable = roaming && q.supply.get(id)! > 0 ? reach.filter((n) => canTrap(this.m, n, q.traps.keys(), q.at)) : [];
        return {
          ...me, sent: act?.place ?? null, sure: q.sure.has(id), reach, pairs: this.pairs, trappable, costumes: this.costumes(id), behind: this.behind(id), pos: q.pos.get(id) ?? CAMP,
          // After a trap or a look round, the costumes that are still close enough.
          onward: roaming && this.pairs ? Object.fromEntries(reach.map((n) => [n, this.roadsLeft(id, n)])) : {},
        };
      }
      case 'talk': return { ...me, voted: q.votes.get(id) ?? null, reports: this.fresh(id).map((x) => ({ ...x, fog: this.fogAt(x.place) })), tip: evil ? this.lie(id) : null, leading: this.leader === id, names: [...this.alias].filter(([x]) => x !== id).map(([x, alias]) => ({ id: x, alias })), round: !!q.local && !q.local.more };
      case 'arrive': return { ...me, hit: this.history.at(-1)!.hit };
      case 'questEnd': return { ...me, won: q.won };
      case 'finale': return { ...me, winner: this.winner };
    }
    return me;
  }

  /** Reports about the ways on. */
  private fresh(id: string) {
    const next = this.ways;
    return (this.q.reports.get(id) ?? []).filter((r) => next.includes(r.place));
  }

  /** Something for a Minion to say out loud, ready made: a trap called safe, or a safe way called trapped. In the party they only have their own scout to go on. */
  private lie(id: string): { push?: number; place: number; clear: boolean } | null {
    if (!this.q.roamers.has(id)) {
      const known = this.seenBy(id), trap = [...known].find(([, clear]) => !clear), safe = [...known].find(([, clear]) => clear);
      return trap ? { place: trap[0], clear: true } : safe ? { place: safe[0], clear: false } : null;
    }
    // Not the same one for everybody, or they'd all say the same thing.
    const n = this.alias.get(id)! + this.no + this.q.step, push = this.mark(), safe = this.ways.filter((o) => !this.q.traps.has(o));
    return push !== undefined && n % 2 ? { push, place: push, clear: true } : { push, place: safe[(n >> 1) % safe.length], clear: false };
  }
  /** What somebody's own scout, or the raven, has found out about the ways on. */
  private seenBy(id: string) {
    return new Map(this.fresh(id).sort((a, b) => Number(!!a.sure) - Number(!!b.sure)).map((x) => [x.place, x.clear]));
  }
  /** The one trap all the roamers should be hinting at: pulling in two directions lets the heroes win the vote. */
  private mark(): number | undefined {
    const traps = this.ways.filter((o) => this.q.traps.has(o));
    return traps[(this.no * 5 + this.q.step * 3) % (traps.length || 1)];
  }

  // ---------- bots ----------
  /** What each bot would say out loud: heroes report what they saw, and Minions mostly don't. The TV shows it, since bots can't talk. */
  private botClaims(): Claim[] {
    const q = this.q, options = this.ways, r = this.ctx.rng, out: Claim[] = [];
    if (botDumb(this.ctx.global)) return out;
    // Roamers first, so that the Minions in the party can listen and back them up.
    const order = [...this.ctx.activeIds()].filter((id) => this.ctx.isBot(id)).sort((a, b) => Number(q.roamers.has(b)) - Number(q.roamers.has(a)));
    for (const id of order) {
      let place: number, clear: boolean;
      if (this.evil(id) && !this.scheming(id)) {
        // Playing innocent: an honest report, or for a roamer something that would pass for one.
        const known = this.fresh(id).at(-1);
        if (!q.roamers.has(id) && !known) continue;
        place = known?.place ?? r.pick(options);
        clear = known?.clear ?? (q.traps.has(place) === r.chance(this.fogAt(place)));
      } else if (q.roamers.has(id)) {
        const mark = this.mark();
        clear = mark === undefined ? r.chance(0.5) : r.chance(0.6);
        place = mark !== undefined && clear ? mark : r.pick(options.filter((o) => !q.traps.has(o)));
      } else if (this.evil(id)) {
        const heard = r.shuffle(out.filter((c) => q.roamers.has(c.id)))[0], lie = this.lie(id);
        if (heard && (!lie || r.chance(0.5))) ({ place, clear } = heard);
        else if (lie) ({ place, clear } = lie);
        else continue;
      } else {
        const known = this.fresh(id).at(-1);
        if (!known) continue;
        ({ place, clear } = known);
      }
      out.push({ id, place, clear, true: clear === !q.traps.has(place), fog: this.fogAt(place) });
    }
    return out;
  }

  /** The susometer, 0 to 1: how likely this bot thinks it is that somebody is a Minion, from what they said, how they voted and how it all turned out.
   *  It goes through every possible team of Minions, so clearing one person makes the others look worse. Leave out `id` for the table's view. */
  private sus(p: string, id?: string): number {
    const seen = (id && this.seen.get(id)) || new Set<string>();
    let all = 0, guilty = 0;
    for (const { evil, weight } of this.teams()) {
      if (id && evil.has(id)) continue;
      if ([...seen].some((x) => evil.has(x) !== this.evil(x))) continue;
      all += weight;
      if (evil.has(p)) guilty += weight;
    }
    return all ? guilty / all : 0.5;
  }
  private teams() {
    const key = `${this.history.length}/${this.phase === 'tally'}/${this.outcomes.length}`;
    if (this.guesses.key === key) return this.guesses.sets;
    const ids = this.ctx.ids(), { undercover, roamers } = this.split(ids.length), { wits } = Mordred;
    const pick = (from: string[], n: number): string[][] => (n === 0 ? [[]] : from.length < n ? [] : [...pick(from.slice(1), n - 1).map((x) => [from[0], ...x]), ...pick(from.slice(1), n)]);
    // How much likelier each thing somebody did is from a Minion than from a hero whose scout is sometimes wrong.
    const odds = new Map(ids.map((id) => [id, 0])), add = (id: string, by: number) => odds.has(id) && odds.set(id, odds.get(id)! + by);
    const done = this.phase === 'tally' ? this.history.slice(0, -1) : this.history;
    for (const b of done) {
      // All anybody ever knows about is the way the party went.
      const trap = (at: number) => (b.known ? b.traps.includes(at) : at === b.chosen ? b.hit : null);
      for (const c of b.claims) if (trap(c.place) !== null) add(c.id, c.clear !== trap(c.place) ? Math.log(0.5 / Math.max(0.5, 1 - c.fog)) : Math.log(0.5 / Math.max(0.05, c.fog)));
      for (const [who, to] of Object.entries(b.shown)) if (trap(to) !== null) add(who, trap(to) ? Math.log(0.6 / 0.4) : Math.log(0.4 / 0.6));
    }
    // The votes that didn't count: if five people voted one way and the party went the other, some of those five were roaming.
    const quests = [...new Set(done.map((b) => b.quest))].map((no) => done.filter((b) => b.quest === no && !b.missing));
    const fits = (gone: Set<string>, b: Ballot) => {
      const n = new Map(b.options.map((o) => [o, 0]));
      for (const [who, to] of Object.entries(b.shown)) if (!gone.has(who)) n.set(to, (n.get(to) ?? 0) + 1);
      // A card could have done it instead.
      return n.get(b.chosen)! >= Math.max(...n.values()) ? 1 : 0.15;
    };
    const roaming = new Map<string, number[]>();
    for (const gone of pick(ids, roamers)) {
      const set = new Set(gone);
      roaming.set(gone.join(), quests.map((bs) => bs.reduce((x, b) => x * fits(set, b), 1)));
    }
    const sets = pick(ids, undercover + roamers).map((team) => {
      const ways = pick(team, roamers).map((r) => roaming.get(r.join())!);
      let log = team.reduce((x, id) => x + odds.get(id)!, 0);
      quests.forEach((_, i) => { log += Math.log(ways.reduce((x, w) => x + w[i], 0) / ways.length); });
      return { evil: new Set(team), log: log * wits };
    });
    const top = Math.max(...sets.map((x) => x.log));
    this.guesses = { key, sets: sets.map(({ evil, log }) => ({ evil, weight: Math.exp(log - top) })) };
    return this.guesses.sets;
  }
  /** Is this Minion going to work for Mordred on this vote, or play innocent? With nothing left to hide or everything to play for, they go for it. */
  private scheming(id: string) {
    if (!this.bold.has(id)) {
      const lost = this.outcomes.filter((won) => !won).length, now = this.q.hits.length === this.lives - 1 || Math.max(lost, this.outcomes.length - lost) >= this.need - 1;
      this.bold.set(id, this.ctx.rng.chance(now || this.sus(id) > 0.85 ? 1 : Mordred.nerve));
    }
    return this.bold.get(id)!;
  }
  /** How safe each way looks to somebody weighing up what they saw against what everyone says. People they suspect get ignored. */
  private weigh(id: string, options: number[]) {
    const q = this.q, score = new Map(options.map((o) => [o, 0]));
    const add = (o: number, clear: boolean, by: number) => score.has(o) && score.set(o, score.get(o)! + (clear ? by : -by));
    const worth = (p: number) => Math.min(4, Math.max(0, Math.log(p / Math.max(0.01, 1 - p))));
    for (const x of this.fresh(id)) add(x.place, x.clear, x.sure || x.deed === 'raven' ? 4 : worth(1 - this.fogAt(x.place)));
    for (const c of q.claims) if (c.id !== id) {
      const s = this.evil(id) ? Number(this.evil(c.id)) : this.sus(c.id, id);
      add(c.place, c.clear, worth((1 - s) * (1 - c.fog) + s * 0.45));
    }
    for (const l of [q.local, q.local?.more]) if (l) add(l.about, l.clear, 0.6);
    return score;
  }
  private best = (score: Map<number, number>) => [...score].sort((a, b) => b[1] - a[1])[0][0];
  /** What this bot says it's voting for. */
  private lean(id: string, options: number[]) {
    if (!this.leans.has(id)) {
      const mark = this.evil(id) && this.scheming(id) ? this.q.claims.find((c) => c.id === id && c.clear)?.place : undefined;
      this.leans.set(id, mark ?? this.best(new Map([...this.weigh(id, options)].map(([o, x]) => [o, x + this.ctx.rng.next() * 0.2]))));
    }
    return this.leans.get(id)!;
  }
  /** The people a hero would work with: all but cleared, and never more of them than there are heroes. */
  private friends(id: string) {
    return this.ctx.activeIds().filter((x) => x !== id).map((x) => ({ id: x, sus: this.sus(x, id) })).filter((x) => x.sus < 0.35).sort((a, b) => a.sus - b.sus).slice(0, this.split(this.ctx.ids().length).good - 1);
  }

  botAct(id: string) {
    const r = this.ctx.rng, q = this.q, dumb = botDumb(this.ctx.global);
    switch (this.phase) {
      case 'roles':
      case 'brief':
        if (!this.ready.has(id)) this.action(id, 'ready', {});
        return;
      case 'scout': {
        if (q.acts.has(id)) return;
        return this.action(id, 'scout', { ...this.botScout(id, r, dumb), card: this.cards.get(id) === 'sharp' && !this.used.has(id) && !q.roamers.has(id) && r.chance(0.12) });
      }
      case 'talk': {
        if (q.votes.has(id)) return;
        const options = this.ways, card = this.cards.get(id);
        if (card && !this.used.has(id) && CARDS[card].when === 'talk' && r.chance(0.12)) this.botCard(id, card, options, r);
        const to = dumb ? r.pick(options) : this.botVote(id, options, r);
        const play = !!card && !this.used.has(id) && CARDS[card].when === 'vote' && !q.roamers.has(id) && (card !== 'both' || options.length > 2) && r.chance(0.12);
        const data: Record<string, unknown> = { to };
        if (play) {
          data.card = true;
          if (card === 'both') data.also = dumb ? r.pick(options.filter((o) => o !== to)) : this.botVote(id, options.filter((o) => o !== to), r);
        }
        return this.action(id, 'vote', data);
      }
    }
  }

  private botScout(id: string, r: Rng, dumb: boolean): Act {
    const act = this.botDeed(id, r), q = this.q;
    if (!this.pairs || !q.roamers.has(id) || act.deed === 'pose') return act;
    const on = this.roadsLeft(id, act.place), free = this.costumes(id).map((x) => x.place).filter((n) => on.includes(n));
    if (!free.length || (dumb && r.chance(0.5))) return act;
    // Wherever the party might stand next, somebody should be there to send them on.
    const place = r.pick(free);
    return { ...act, also: { place, deed: 'pose', ...this.botPatter(place, r) } };
  }
  /** What a disguised bot will say: that a trap is safe, or, with none down yet, that somewhere is, so the next trap can go there. */
  private botPatter(place: number, r: Rng) {
    const on = exits(this.m, place), trap = on.find((n) => this.q.traps.has(n));
    return { about: trap ?? r.pick(on), clear: true };
  }

  private botDeed(id: string, r: Rng): Act {
    const q = this.q, reach = this.reach(id), next = this.ways.filter((n) => reach.includes(n)), later = reach.filter((n) => !next.includes(n));
    if (q.roamers.has(id)) {
      const can = (ns: number[]) => ns.filter((n) => canTrap(this.m, n, q.traps.keys(), q.at)), left = q.supply.get(id)!;
      // One waiting already, and not enough left to need a second: save it for the next stop.
      const hold = next.some((n) => q.traps.has(n)) && [...q.supply.values()].reduce((a, b) => a + b, 0) < this.lives - q.hits.length;
      if (left > 0 && !hold) {
        const near = can(next), far = can(later), vouched = q.posers.get(q.at), spots = near.length ? near : far;
        // Back up whoever is in costume here: put the trap where they're sending people.
        if (vouched?.clear && near.includes(vouched.about)) return { place: vouched.about, deed: 'trap' };
        if (spots.length) return { place: r.pick(spots), deed: 'trap' };
      }
      const free = this.costumes(id).map((x) => x.place);
      if (free.length && r.chance(0.7)) {
        const place = r.pick(free);
        return { place, deed: 'pose', ...this.botPatter(place, r) };
      }
      return { place: r.pick(reach), deed: 'search' };
    }
    // Heroes who have found each other share the ways out between them.
    const crew = this.evil(id) ? [] : [id, ...this.friends(id).map((x) => x.id)].sort((a, b) => this.line.indexOf(a) - this.line.indexOf(b));
    return { place: crew.length > 1 ? next[(crew.indexOf(id) + q.step) % next.length] : r.pick(next), deed: 'search' };
  }

  private botCard(id: string, card: CardId, options: number[], r: Rng) {
    if (card === 'round') return this.q.local && !this.q.local.more ? this.action(id, 'card', {}) : undefined;
    if (card === 'raven') return this.q.roamers.has(id) ? undefined : this.action(id, 'card', { place: r.chance(0.7) ? this.best(this.weigh(id, options)) : r.pick(options) });
    if (card === 'helmet' && !this.loose) return;
    // A Minion robs whoever the table trusts, and a hero whoever they suspect.
    const evil = this.evil(id), pool = this.line.filter((x) => x !== id && !this.seen.get(id)?.has(x) && (!evil || !this.evil(x)));
    if (!pool.length) return;
    const [who] = r.shuffle(pool).sort((a, b) => (evil ? this.sus(a) - this.sus(b) : this.sus(b, id) - this.sus(a, id)));
    this.action(id, 'card', { id: who });
  }

  private botVote(id: string, options: number[], r: Rng): number {
    const q = this.q;
    if (r.chance(0.06)) return r.pick(options);
    if (this.evil(id) && !this.scheming(id)) return q.roamers.has(id) ? (r.shuffle(options.filter((o) => !q.traps.has(o)))[0] ?? r.pick(options)) : this.lean(id, options);
    if (q.roamers.has(id)) return this.mark() ?? r.pick(options);
    if (this.evil(id)) {
      // Whatever looks safest is the last place to go: their own scout, the heroes (who mean what they say), and any hint from the roamers.
      const hope = new Map([...this.weigh(id, options)].map(([o, x]) => [o, r.next() * 0.3 - x])), more = (o: number, by: number) => hope.has(o) && hope.set(o, hope.get(o)! + by);
      for (const c of q.claims) if (q.roamers.has(c.id)) more(c.place, c.clear ? 1.5 : -1);
      const mark = this.mark();
      // A person who is roaming is taken to get a hint across half the time.
      if (mark !== undefined && [...q.roamers].some((x) => !this.ctx.isBot(x)) && r.chance(0.5)) more(mark, 2);
      return this.best(hope);
    }
    const score = new Map([...this.weigh(id, options)].map(([o, x]) => [o, x + r.next() * 0.2])), friends = this.friends(id);
    // Voting the same way matters more than being right alone, and most of all once they've all found each other.
    const together = friends.length >= this.split(this.ctx.ids().length).good - 1 ? 1.2 : 0.6;
    for (const f of friends) if (this.ctx.isBot(f.id)) {
      const to = this.lean(f.id, options);
      if (score.has(to)) score.set(to, score.get(to)! + together * (1 - f.sus));
    }
    return this.best(score);
  }

  debug() {
    const name = (id: string) => this.ctx.name(id);
    return {
      phase: this.phase, quest: `${this.no}/${this.quests}`, map: this.q && `${this.q.shape.name} (${this.q.level})`, outcomes: this.outcomes,
      minions: [...this.roles].filter(([, r]) => r === 'evil').map(([id]) => name(id)),
      roamers: this.q ? [...this.q.roamers].map(name) : [],
      traps: this.q ? [...this.q.traps].map(([n, by]) => `${this.called(n)} (${by ? name(by) : 'old snare'})`) : [],
      leader: this.leader && name(this.leader),
      names: Object.fromEntries([...this.alias].map(([id, a]) => [name(id), ALIASES[a].name])),
    };
  }
}

export const mordred: GameModule = { id: 'mordred', create: (ctx) => new Mordred(ctx) };
