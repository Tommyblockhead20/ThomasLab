// Zoning Out (v4) — rival developers share one small town.
// v3 (everyone picks at once) is in backups/2026-12-14-tuning/zoning-v3c/; earlier versions next to it.
//
// Start: each player is dealt 2 secret goals and keeps 1 (worth GOAL_REWARD at the end if met).
// Round: [headline if a Newspaper stands] → [law vote if a Town Hall stands] → calls: one player at a time,
// poorest first, picks a card and a plot, shown to everyone as 🚧 + icon. Instead of an empty plot you can
// challenge one someone else already called: a live auction (challenger must raise by $1, the defender only has
// to match, 2.5 s to answer, no new raises after AUCTION_CAP_MS so a level bid goes to the defender). The winner
// keeps the plot at the final bid and it is locked; the loser picks again straight away. → construction: everything
// called is built at once → payday. After the last round: loans are repaid, secret goals revealed, most cash wins.
// Specials offered in specialRounds(); most open a phone "service" (bank loan, lottery ticket, insurance, card swap).
// Rules and numbers live in shared/zoning-rules.ts.
import { botDumb } from '../framework/bots';
import {
  BUILDING_BY_ID,
  DECK,
  GOALS,
  GOAL_BY_ID,
  GOAL_REWARD,
  HAND_SIZE,
  LOAN,
  LOTTERY,
  MODS,
  MOD_BY_ID,
  SERVICES,
  SPECIALS,
  START_CASH,
  WEALTH_TAX,
  canPlace,
  canUpgrade,
  earns,
  income,
  incomeByOwner,
  makeBoard,
  money,
  neighbors,
  pickCardSet,
  place,
  placeable,
  plotPrice,
  preview,
  rivalsNext,
  specialRounds,
  type Board,
  type BuildingDef,
} from '../../shared/zoning-rules';
import { ACHIEVEMENT_TARGETS, type EarnedAchievement } from '../../shared/achievements';
import { BaseGame, GameError, clampInt, type GameContext, type GameModule } from '../framework/game';

/** Scores are cash × this, so $57 shows as 5700 points next to other games. */
const SCORE_MULT = 100;
/** Non-safe cards are only dealt while they have at least this many open plots (see deal). */
const SPARE_PLOTS = 6;
/** Chance per round that a player who owns an upgradable building is dealt its card. */
const UPGRADE_DEAL_CHANCE = 0.5;
const NEWS_SECS = 7;
const VOTE_SECS = 15;
const GOAL_SECS = 25;
/** Seconds to answer in an auction (raise / match). */
const RESPOND_SECS = 2.5;
/** After this, the challenger can't raise any more (the defender may still match). */
const AUCTION_CAP_MS = 10_000;
/** How long the auction result stays up. */
const SOLD_SECS = 3;
/** Cards in a random card set (setting cardSet = 1). */
const CARD_SET_SIZE = 14;

interface Plan {
  card: string;
  plot: number;
  /** What they'll pay at construction: plot price, or the winning bid. */
  price: number;
}
interface Built {
  id: string;
  cell: number;
  /** Card played, and what stands there now (differs for upgrades). */
  card: string;
  now: string;
  how: 'upgrade' | 'road' | 'build';
  price: number;
  once?: string;
  /** Specials: the explanation, announced to everyone. */
  about?: string;
}
interface Auction {
  plot: number;
  defender: string;
  challenger: string;
  /** The challenger's card (the defender keeps their own if they win). */
  card: string;
  bid: number;
  /** Whose answer we're waiting for. */
  turn: 'defender' | 'challenger';
  /** No more raises (set once AUCTION_CAP_MS has passed since `start`). */
  capped: boolean;
  start: number;
  /** Last thing that happened, for the TV ("raise", "match"). */
  last: { who: string; did: 'raise' | 'match' | 'fold' | 'open' };
  winner?: string;
  /** Blind mode: each side's secret top bid (null until sent). */
  blind?: { defender: number | null; challenger: number | null };
}
/** Blind mode: seconds both sides get to send one secret bid. */
const BLIND_SECS = 10;

export class Zoning extends BaseGame {
  board: Board & { map?: string };
  rounds: number;
  round = 0;
  deck: BuildingDef[];
  offerRounds: number[];
  cash = new Map<string, number>();
  hands = new Map<string, string[]>();
  plans = new Map<string, Plan>();
  built: Built[] = [];
  lastIncome: Record<string, number> = {};
  taxed: string[] = [];
  stats = new Map<string, { best: number; hurt: number; won: number }>();
  /** Specials built so far: card → owner and round. */
  specials = new Map<string, { owner: string; round: number }>();
  /** Who holds this round's special, if anyone. */
  offer: { id: string; card: string } | null = null;
  headline: string | null = null;
  vote: { options: string[]; votes: Map<string, string>; owner: string; result?: string } | null = null;
  /** Secret goals: the two offered, then the one kept. */
  goalChoices = new Map<string, string[]>();
  goals = new Map<string, string>();
  goalResults: { id: string; goal: string; met: boolean }[] = [];
  /** Calling order this round, and who still has to call (front = now). */
  order: string[] = [];
  queue: string[] = [];
  caller: string | null = null;
  auction: Auction | null = null;
  auctionSeq = 0;
  locked = new Set<number>();
  /** Bots' private maximum bid for the current auction. */
  botLimit = new Map<string, number>();
  /** Services used this round, loans taken this game, lottery tickets this round. */
  used = new Map<string, Set<string>>();
  loans = new Map<string, number>();
  tickets: string[] = [];
  pot = 0;
  lotteryWin: { id: string; amount: number } | null = null;
  repaid: Record<string, number> = {};

  constructor(ctx: GameContext) {
    super(ctx);
    const ids = ctx.ids();
    const n = ids.length;
    const r = ctx.rng;
    this.rounds = (Number(ctx.settings.rounds) ? clampInt(ctx.settings.rounds, 2, 10) : null) ?? (n <= 4 ? 6 : n <= 8 ? 5 : 4);
    const off = (k: string) => ctx.settings[k] === 0 || ctx.settings[k] === '0';
    const set = off('cardSet') ? DECK.map((b) => b.id) : pickCardSet(() => r.next(), CARD_SET_SIZE);
    this.deck = DECK.filter((b) => set.includes(b.id));
    this.offerRounds = off('specials') ? [] : specialRounds(this.rounds);
    for (const id of ids) {
      this.cash.set(id, START_CASH);
      this.stats.set(id, { best: 0, hurt: 0, won: 0 });
      this.loans.set(id, 0);
      this.goalChoices.set(id, r.sample(GOALS, 2).map((g) => g.id));
    }
    this.board = off('randomMap') ? makeBoard(n) : makeBoard(n, () => r.next(), n * this.rounds + 4);
    ctx.narrate('Welcome to Zoning Out. One at a time, buy a plot and build. Want someone else’s plot? Fight them for it.', true);
    this.go('intro', 12, () => this.startGoals(), { fixed: true });
  }

  // ---------- helpers ----------
  private cashOf(id: string) {
    return this.cash.get(id) ?? 0;
  }
  private addCash(id: string, v: number) {
    this.cash.set(id, this.cashOf(id) + v);
  }
  /** Who called plot i this round (if anyone). */
  private holder(i: number): string | null {
    for (const [id, p] of this.plans) if (p.plot === i) return id;
    return null;
  }
  private openPlots(card?: string) {
    return this.board.cells.map((_, i) => i).filter((i) => this.board.cells[i].kind === 'plot' && this.holder(i) == null && (!card || canPlace(this.board, i, card)));
  }
  /** Uncontested places `id` could play `card`: open plots plus their own matching buildings (upgrades). */
  private options(id: string, card: string) {
    const out = this.openPlots(card);
    this.board.cells.forEach((_, i) => canUpgrade(this.board, i, card, id) && this.holder(i) == null && out.push(i));
    return out;
  }
  /** Plots `id` could challenge with `card`: called by someone else, not locked, and they can afford to raise. */
  private challenges(id: string, card: string) {
    const out: number[] = [];
    for (const [h, p] of this.plans)
      if (h !== id && !this.locked.has(p.plot) && canPlace(this.board, p.plot, card) && this.cashOf(id) >= p.price + 1) out.push(p.plot);
    return out;
  }
  /** A special that stands and was built before this round. */
  private active(card: string) {
    const s = this.specials.get(card);
    return s && s.round < this.round ? s : null;
  }
  private name(id: string) {
    return this.ctx.name(id);
  }

  // ---------- goals ----------
  private startGoals() {
    this.ctx.narrate('Everyone gets a secret goal. Pick one. Nobody else will know until the very end.');
    this.go('goal', GOAL_SECS, () => this.endGoals(), { label: 'Start' });
  }
  private endGoals() {
    if (this.phase !== 'goal') return;
    for (const id of this.ctx.ids()) if (!this.goals.has(id)) this.goals.set(id, this.ctx.rng.pick(this.goalChoices.get(id)!));
    this.startRound();
  }

  // ---------- round flow ----------
  private startRound() {
    this.round++;
    this.board.round = this.round;
    this.board.mods = [];
    this.board.insured = [];
    this.board.bus = !!this.active('busdepot');
    this.plans.clear();
    this.locked.clear();
    this.used.clear();
    this.built = [];
    this.taxed = [];
    this.tickets = [];
    this.pot = 0;
    this.lotteryWin = null;
    this.headline = null;
    this.vote = null;
    this.offer = null;
    this.auction = null;
    this.caller = null;
    if (!this.openPlots().length) return this.endGame();
    this.deal();
    this.news();
  }

  private dealHand(id: string, safe: BuildingDef[], likely: BuildingDef[]) {
    const r = this.ctx.rng;
    // With every plot built on, any card will do: it can only be turned down.
    const first = r.pick(safe.length ? safe : DECK);
    const rest = r.sample(likely.filter((b) => b !== first), HAND_SIZE - 1).map((b) => b.id);
    // Sometimes swap in the card for one of your own buildings so you can upgrade it (always playable: it's yours).
    const mine = [...new Set(this.board.cells.filter((c) => c.kind === 'building' && c.owner === id && BUILDING_BY_ID[c.card!]?.upgrade).map((c) => c.card!))];
    const up = mine.filter((c) => c !== first.id && !rest.includes(c));
    if (up.length && rest.length && r.next() < UPGRADE_DEAL_CHANCE) rest[0] = r.pick(up);
    return r.shuffle([first.id, ...rest]);
  }
  /** Card pools for dealing: "safe" cards have a plot for every player; "likely" ones have a few spare. */
  private pools() {
    const n = this.ctx.activeIds().length;
    const count = new Map(this.deck.map((b) => [b.id, this.openPlots(b.id).length]));
    let safe = this.deck.filter((b) => count.get(b.id)! >= n);
    let likely = this.deck.filter((b) => count.get(b.id)! >= Math.min(n, SPARE_PLOTS));
    if (!safe.length) safe = this.deck.filter((b) => count.get(b.id)! > 0);
    if (!safe.length) safe = DECK.filter((b) => this.openPlots(b.id).length > 0);
    if (likely.length < HAND_SIZE) likely = [...new Set([...likely, ...safe])];
    return { safe, likely };
  }

  private deal() {
    const { safe, likely } = this.pools();
    for (const id of this.ctx.ids()) this.hands.set(id, this.dealHand(id, safe, likely));
    // A special as a 4th card for one random player, in the offer rounds. They can ignore it; then it goes back in the pool.
    if (this.offerRounds.includes(this.round)) {
      const pool = SPECIALS.filter((s) => !this.specials.has(s.id) && this.openPlots(s.id).length > 0);
      const who = this.ctx.activeIds();
      if (pool.length && who.length) {
        this.offer = { id: this.ctx.rng.pick(who), card: this.ctx.rng.pick(pool).id };
        this.hands.get(this.offer.id)!.push(this.offer.card);
      }
    }
  }

  private news() {
    const paper = this.active('newspaper');
    if (!paper) return this.startVote();
    const m = this.ctx.rng.pick(MODS.filter((x) => x.news));
    this.board.mods!.push(m.id);
    this.headline = m.id;
    this.ctx.sfx('sting');
    this.ctx.narrate(`Extra, extra! ${m.news} ${m.text}`);
    this.go('news', NEWS_SECS, () => this.startVote(), { fixed: true });
  }

  private startVote() {
    const hall = this.active('townhall');
    if (!hall) return this.startCalls();
    const options = this.ctx.rng.sample(MODS.filter((x) => x.law && !this.board.mods!.includes(x.id)), 2).map((x) => x.id);
    if (options.length < 2) return this.startCalls();
    this.vote = { options, votes: new Map(), owner: hall.owner };
    this.ctx.narrate(`Town Hall vote. ${MOD_BY_ID[options[0]].name}, or ${MOD_BY_ID[options[1]].name}?`);
    this.go('vote', VOTE_SECS, () => this.tally(), { label: 'Count votes' });
  }

  private tally() {
    if (this.phase !== 'vote' || !this.vote) return;
    const score = new Map(this.vote.options.map((o) => [o, 0]));
    for (const [id, o] of this.vote.votes) score.set(o, score.get(o)! + (id === this.vote.owner ? 2 : 1));
    const top = Math.max(...score.values());
    const win = this.ctx.rng.pick(this.vote.options.filter((o) => score.get(o) === top));
    this.vote.result = win;
    this.board.mods!.push(win);
    this.ctx.narrate(`The law passes: ${MOD_BY_ID[win].name}. ${MOD_BY_ID[win].text}`);
    this.startCalls();
  }

  // ---------- calls ----------
  private startCalls() {
    // Poorest first (ties random): calling early gets the plot you want, calling late gets information and challenges.
    this.order = this.ctx.rng.shuffle(this.ctx.ids()).sort((a, b) => this.cashOf(a) - this.cashOf(b));
    this.queue = [...this.order];
    this.ctx.sfx('sting');
    const first = this.order[0];
    this.ctx.narrate(
      (this.round === this.rounds ? 'Last round. ' : `Round ${this.round}. `) + `${this.name(first)} has the least cash, so ${this.name(first)} picks first.`,
    );
    this.nextCaller();
  }

  private hasMove(id: string) {
    return (this.hands.get(id) ?? []).some((c) => this.options(id, c).length > 0 || this.challenges(id, c).length > 0);
  }

  private nextCaller() {
    this.auction = null;
    while (this.queue.length) {
      const id = this.queue[0];
      if (this.plans.has(id) || !this.ctx.activeIds().includes(id) || !this.hasMove(id)) {
        this.queue.shift();
        continue;
      }
      this.caller = id;
      const set = clampInt(this.ctx.settings.turnTime, 8, 120) ?? 30;
      const secs = set < 20 ? set * 2 : set; // saved settings from before picks got twice as long (10 or 15 s) are doubled
      this.go('call', secs, () => this.autoCall(id), { label: 'Skip' });
      return;
    }
    this.caller = null;
    this.build();
  }

  /** Timed out (or left): a random uncontested move. */
  private autoCall(id: string) {
    if (this.phase !== 'call' || this.caller !== id) return;
    const m = this.randomMove(id);
    if (m) this.plans.set(id, { ...m, price: plotPrice(this.board, m.plot, m.card, id) });
    this.queue.shift();
    this.nextCaller();
  }
  private randomMove(id: string): { card: string; plot: number } | null {
    const hand = this.ctx.rng.shuffle([...(this.hands.get(id) ?? [])]).sort((a, b) => Number(!!BUILDING_BY_ID[a].tier) - Number(!!BUILDING_BY_ID[b].tier));
    for (const card of hand) {
      const open = this.options(id, card);
      if (open.length) return { card, plot: this.ctx.rng.pick(open) };
    }
    return null;
  }

  private call(id: string, card: string, plot: number) {
    if (this.phase !== 'call' || this.caller !== id) throw new GameError('Wait for your turn.');
    if (!this.hands.get(id)?.includes(card)) throw new GameError('Pick one of your cards.');
    if (!placeable(this.board, plot, card, id)) throw new GameError(`A ${BUILDING_BY_ID[card].name} can't go there.`);
    const h = this.holder(plot);
    if (h == null) {
      this.plans.set(id, { card, plot, price: plotPrice(this.board, plot, card, id) });
      this.ctx.sfx('pop');
      this.queue.shift();
      return this.nextCaller();
    }
    if (h === id) throw new GameError('You already called that plot.');
    if (this.locked.has(plot)) throw new GameError('That plot was already fought over. It’s locked.');
    const bid = this.plans.get(h)!.price + 1;
    if (this.cashOf(id) < bid) throw new GameError(`You need ${money(bid)} to challenge for it.`);
    this.startAuction(plot, h, id, card, bid);
  }

  // ---------- auctions ----------
  private startAuction(plot: number, defender: string, challenger: string, card: string, bid: number) {
    this.auction = { plot, defender, challenger, card, bid, turn: 'defender', capped: false, start: Date.now(), last: { who: challenger, did: 'open' } };
    this.botLimit.clear();
    this.auctionSeq++;
    if (this.ctx.settings.bidStyle === 'blind') {
      this.auction.blind = { defender: null, challenger: null };
      this.ctx.sfx('drum');
      this.ctx.narrate(`${this.name(challenger)} challenges ${this.name(defender)} for that plot! Secret bids, now!`);
      this.go('auction', BLIND_SECS, () => this.endBlind(), { label: 'Open the bids' });
      return;
    }
    this.ctx.sfx('drum');
    this.ctx.narrate(`${this.name(challenger)} challenges ${this.name(defender)} for that plot! ${money(bid)}!`);
    this.awaitAnswer();
  }
  private awaitAnswer() {
    const a = this.auction!;
    a.capped = Date.now() - a.start >= AUCTION_CAP_MS;
    // Past the cap the challenger can't raise, so a level bid stands: the defender wins.
    if (a.capped && a.turn === 'challenger') return this.endAuction(a.defender);
    const who = a.turn === 'defender' ? a.defender : a.challenger;
    const need = a.turn === 'defender' ? a.bid : a.bid + 1;
    const can = this.cashOf(who) >= need && this.ctx.activeIds().includes(who);
    this.go('auction', can ? RESPOND_SECS : 1.2, () => this.fold(who), { label: 'Let it go' });
  }
  private bid(id: string) {
    const a = this.auction;
    if (this.phase !== 'auction' || !a || a.winner) throw new GameError('No auction right now.');
    const side = id === a.defender ? 'defender' : id === a.challenger ? 'challenger' : null;
    if (!side) throw new GameError('This isn’t your fight.');
    if (side !== a.turn) throw new GameError('Wait for them to answer.');
    a.capped = Date.now() - a.start >= AUCTION_CAP_MS;
    if (side === 'defender') {
      if (this.cashOf(id) < a.bid) throw new GameError(`You only have ${money(this.cashOf(id))}.`);
      a.last = { who: id, did: 'match' };
      this.ctx.sfx('coin');
      if (a.capped) return this.endAuction(id);
      a.turn = 'challenger';
    } else {
      if (a.capped) throw new GameError('Time’s up. No more raises.');
      if (this.cashOf(id) < a.bid + 1) throw new GameError(`You only have ${money(this.cashOf(id))}.`);
      a.bid++;
      a.last = { who: id, did: 'raise' };
      this.ctx.sfx('coin');
      a.turn = 'defender';
    }
    this.awaitAnswer();
  }
  /** Blind mode: one secret bid each. Challenger needs strictly more; a tie goes to the defender. */
  private blindBid(id: string, amount: number) {
    const a = this.auction!;
    const side = id === a.defender ? 'defender' : id === a.challenger ? 'challenger' : null;
    if (!side) throw new GameError('This isn’t your fight.');
    const min = side === 'defender' ? this.plans.get(a.defender)!.price : a.bid;
    const v = Math.floor(amount);
    if (!(v >= min)) throw new GameError(`Bid at least ${money(min)}.`);
    if (v > this.cashOf(id)) throw new GameError(`You only have ${money(this.cashOf(id))}.`);
    a.blind![side] = v;
    this.ctx.sfx('submit', id);
    this.ctx.update();
    if (a.blind!.defender != null && a.blind!.challenger != null) {
      const seq = this.phaseSeq;
      this.ctx.after(600, () => this.phaseSeq === seq && this.endBlind());
    }
  }
  private endBlind() {
    const a = this.auction;
    if (this.phase !== 'auction' || !a?.blind || a.winner) return;
    const d = a.blind.defender ?? this.plans.get(a.defender)!.price;
    const c = a.blind.challenger ?? 0;
    // No challenger bid = they backed out.
    if (c > d) {
      a.bid = c;
      a.last = { who: a.challenger, did: 'raise' };
      return this.endAuction(a.challenger);
    }
    // The defender keeps it and pays just enough to match the challenger (never more than they bid).
    a.bid = Math.max(this.plans.get(a.defender)!.price, c);
    a.last = { who: a.defender, did: 'match' };
    this.endAuction(a.defender);
  }
  private fold(id: string) {
    const a = this.auction;
    if (this.phase !== 'auction' || !a || a.winner) return;
    if (id !== a.defender && id !== a.challenger) throw new GameError('This isn’t your fight.');
    a.last = { who: id, did: 'fold' };
    this.endAuction(id === a.defender ? a.challenger : a.defender);
  }
  private endAuction(winner: string) {
    const a = this.auction!;
    a.winner = winner;
    this.auctionSeq++;
    this.locked.add(a.plot);
    this.stats.get(winner)!.won++;
    const log = this.ctx.playtest;
    log?.record('auction-result', {
      round: this.round, plot: a.plot, challengerCard: a.card, winningBid: a.bid, challengerWon: winner === a.challenger,
      winnerSeat: log.seat(winner), blind: !!a.blind, capped: a.capped,
    });
    if (winner === a.challenger) {
      this.plans.set(a.challenger, { card: a.card, plot: a.plot, price: a.bid });
      this.plans.delete(a.defender);
      // The challenger is done; the defender picks again right away.
      if (this.queue[0] === a.challenger) this.queue.shift();
      this.queue.unshift(a.defender);
    } else {
      this.plans.get(a.defender)!.price = a.bid;
      // The challenger keeps their turn and picks somewhere else.
    }
    this.ctx.sfx('win');
    this.ctx.narrate(`${this.name(winner)} gets it for ${money(a.bid)}!`);
    this.go('auction', SOLD_SECS, () => this.nextCaller(), { fixed: true });
  }

  // ---------- services (from specials) ----------
  private service(id: string, kind: string) {
    const s = SERVICES[kind];
    const owner = this.active(kind)?.owner;
    if (!s || !owner) throw new GameError('That isn’t open in town.');
    if (!['call', 'auction'].includes(this.phase)) throw new GameError('Only while people are building.');
    const used = this.used.get(id) ?? new Set<string>();
    if (used.has(kind)) throw new GameError('Once a round.');
    if (s.cost > 0 && this.cashOf(id) < s.cost) throw new GameError(`You need ${money(s.cost)}.`);
    if (kind === 'postoffice' && this.plans.has(id)) throw new GameError('You already picked this round.');
    used.add(kind);
    this.used.set(id, used);
    this.addCash(id, -s.cost);
    if (kind === 'bank') this.loans.set(id, (this.loans.get(id) ?? 0) + 1);
    if (kind === 'lottery') {
      this.addCash(owner, LOTTERY.cut);
      this.pot += LOTTERY.ticket - LOTTERY.cut;
      this.tickets.push(id);
    }
    if (kind === 'insurance') {
      this.addCash(owner, s.cost);
      this.board.insured!.push(id);
    }
    if (kind === 'postoffice') {
      this.addCash(owner, s.cost);
      const { safe, likely } = this.pools();
      const keep = (this.hands.get(id) ?? []).filter((c) => BUILDING_BY_ID[c].tier === 'special');
      this.hands.set(id, [...this.dealHand(id, safe, likely), ...keep]);
    }
    this.ctx.sfx('coin', id);
    this.ctx.update();
  }

  // ---------- construction and payday ----------
  private build() {
    if (this.phase === 'build' || this.phase === 'payday') return;
    this.caller = null;
    this.auction = null;
    // Anyone who never got a turn (left, or had no move) gets a random uncontested spot if there is one.
    for (const id of this.ctx.activeIds()) {
      if (this.plans.has(id)) continue;
      const m = this.randomMove(id);
      if (m) this.plans.set(id, { ...m, price: plotPrice(this.board, m.plot, m.card, id) });
    }
    const ok = [...this.plans].filter(([id, p]) => placeable(this.board, p.plot, p.card, id)).map(([id, p]) => ({ id, ...p, price: Math.min(p.price, Math.max(0, this.cashOf(id))) }));
    for (const p of ok) {
      this.addCash(p.id, -p.price);
      const how = place(this.board, p.plot, p.card, p.id);
      const d = BUILDING_BY_ID[p.card];
      if (d.tier === 'special') this.specials.set(p.card, { owner: p.id, round: this.round });
      this.built.push({ id: p.id, cell: p.plot, card: p.card, now: this.board.cells[p.plot].card!, how, price: p.price, about: d.about });
    }
    for (const b of this.built) if (b.how !== 'upgrade') b.once = this.applyOnce(b);
    this.ctx.sfx('build');
    const special = this.built.find((b) => b.about);
    const once = this.built.find((b) => b.once);
    const up = this.built.find((b) => b.how === 'upgrade');
    if (special) this.ctx.narrate(`${this.name(special.id)} built the ${BUILDING_BY_ID[special.card].name}! ${special.about}`);
    else if (once) this.ctx.narrate(`${this.name(once.id)}'s ${BUILDING_BY_ID[once.card].name} opens: ${once.once}.`);
    else if (up) this.ctx.narrate(`${this.name(up.id)} upgraded to a ${BUILDING_BY_ID[up.now].name}.`);
    else this.ctx.narrate(this.ctx.rng.pick(['Construction complete. Nobody checked the permits.', 'New buildings are up. The neighbors have opinions.', 'The town grows. Mostly sideways.']));
    this.go('build', 5 + 0.8 * this.built.length + (special ? 6 : 0), () => this.payday(), { fixed: true });
  }

  /** One-time "opening" effect. Returns the text announced on the TV, if any. */
  private applyOnce(b: Built): string | undefined {
    const o = BUILDING_BY_ID[b.card].once;
    if (!o) return;
    const pay = (from: string, amount: number) => {
      const take = Math.min(amount, Math.max(0, this.cashOf(from)));
      this.addCash(from, -take);
      this.addCash(b.id, take);
      return take;
    };
    if (o.kind === 'cash') {
      this.addCash(b.id, o.amount);
      return `+${money(o.amount)} grand opening`;
    }
    if (o.kind === 'tax') {
      let got = 0;
      for (const x of this.ctx.ids()) if (x !== b.id) got += pay(x, o.amount);
      return `collected ${money(got)} from everyone`;
    }
    const near = neighbors(this.board, b.cell).filter((j) => earns(this.board.cells[j]));
    const insured = (j: number) => this.board.insured?.includes(this.board.cells[j].owner!);
    if (o.kind === 'steal') {
      let got = 0;
      for (const j of near) if (this.board.cells[j].owner !== b.id && !insured(j)) got += pay(this.board.cells[j].owner!, o.amount);
      return got ? `took ${money(got)} from the neighbors` : 'no rivals next door to rob';
    }
    for (const j of near) this.board.cells[j].off = this.round;
    return near.length ? `${near.length} neighbor${near.length > 1 ? 's' : ''} shut down this round` : 'nothing next door to shut down';
  }

  private payday() {
    const inc = incomeByOwner(this.board);
    this.lastIncome = {};
    for (const id of this.ctx.ids()) {
      const v = inc[id] ?? 0;
      this.lastIncome[id] = v;
      this.addCash(id, v);
      this.stats.get(id)!.best = Math.max(this.stats.get(id)!.best, v);
    }
    if (this.board.mods?.includes('wealthtax')) {
      const top = Math.max(...this.cash.values());
      this.taxed = this.ctx.ids().filter((id) => this.cashOf(id) === top);
      for (const id of this.taxed) {
        const t = Math.min(WEALTH_TAX, Math.max(0, this.cashOf(id)));
        this.addCash(id, -t);
        this.lastIncome[id] -= t;
      }
    }
    if (this.tickets.length) {
      const w = this.ctx.rng.pick(this.tickets);
      this.lotteryWin = { id: w, amount: this.pot + LOTTERY.bonus };
      this.addCash(w, this.lotteryWin.amount);
    }
    const best = Object.entries(inc).sort((a, b) => b[1] - a[1])[0];
    this.ctx.sfx('coin');
    if (this.lotteryWin) this.ctx.narrate(`Payday! And ${this.name(this.lotteryWin.id)} wins the lottery: ${money(this.lotteryWin.amount)}!`);
    else if (this.taxed.length) this.ctx.narrate(`Payday! And the wealth tax hits ${this.taxed.map((id) => this.name(id)).join(' and ')}.`);
    else if (best?.[1]) this.ctx.narrate(`Payday! ${this.name(best[0])} earns the most this round: ${money(best[1])}.`);
    this.go('payday', 6, () => (this.round >= this.rounds ? this.endGame() : this.startRound()), { fixed: true });
  }

  /** Loans come due, secret goals are revealed, then the results. */
  private endGame() {
    if (this.phase === 'reveal' || this.phase === 'end') return;
    const ids = this.ctx.ids();
    const bank = this.specials.get('bank')?.owner;
    this.repaid = {};
    for (const id of ids) {
      const n = this.loans.get(id) ?? 0;
      if (!n) continue;
      this.repaid[id] = n * LOAN.repay;
      this.addCash(id, -n * LOAN.repay);
      if (bank) this.addCash(bank, n * LOAN.cut);
    }
    this.goalResults = ids.map((id) => {
      const goal = this.goals.get(id) ?? this.goalChoices.get(id)![0];
      const met = GOAL_BY_ID[goal].check(this.board, id, ids);
      if (met) this.addCash(id, GOAL_REWARD);
      return { id, goal, met };
    });
    const hits = this.goalResults.filter((g) => g.met).length;
    this.ctx.sfx('drum');
    this.ctx.narrate(`Secret goals revealed! ${hits === 0 ? 'Nobody' : hits === 1 ? 'One of you' : hits + ' of you'} pulled it off, for ${money(GOAL_REWARD)} each.`);
    this.go('reveal', 6 + ids.length * 1.2, () => this.finishGame(), { fixed: true });
  }

  private finishGame() {
    if (this.phase === 'end') return;
    const ids = this.ctx.ids();
    for (const id of ids) this.ctx.addScore(id, this.cashOf(id) * SCORE_MULT);
    const ranked = ids.slice().sort((a, b) => this.cashOf(b) - this.cashOf(a));
    // "Worst neighbor": total income your buildings take away from other players' buildings right now.
    for (const [i, c] of this.board.cells.entries()) {
      if (c.kind !== 'building' || !c.owner) continue;
      const aura = BUILDING_BY_ID[c.card!].aura ?? 0;
      if (aura >= 0) continue;
      for (const j of neighbors(this.board, i)) {
        const o = this.board.cells[j];
        if (o.kind === 'building' && o.owner && o.owner !== c.owner) this.stats.get(c.owner)!.hurt -= aura;
      }
    }
    const awards = [];
    const top = (f: (id: string) => number) => {
      const b = ids.slice().sort((x, y) => f(y) - f(x))[0];
      return b && f(b) > 0 ? b : null;
    };
    const earner = top((id) => this.stats.get(id)!.best);
    if (earner) awards.push({ title: 'Best Payday', playerId: earner, detail: `${money(this.stats.get(earner)!.best)} in one round`, icon: '💰' });
    const pest = top((id) => this.stats.get(id)!.hurt);
    if (pest) awards.push({ title: 'Worst Neighbor', playerId: pest, detail: `costs rivals ${money(this.stats.get(pest)!.hurt)} a round`, icon: '🦝' });
    const fighter = top((id) => this.stats.get(id)!.won);
    if (fighter) awards.push({ title: 'Bidding War Champ', playerId: fighter, detail: `won ${this.stats.get(fighter)!.won} plot fight${this.stats.get(fighter)!.won > 1 ? 's' : ''}`, icon: '🔨' });
    const social = top((id) => rivalsNext(this.board, id));
    if (social) awards.push({ title: 'Most Connected', playerId: social, detail: `next to ${rivalsNext(this.board, social)} different rivals`, icon: '🤝' });
    this.go('end');
    const stats = Object.fromEntries(this.ctx.ids().map((id) => [id, [
      { label: 'Final cash', value: this.cashOf(id) },
      { label: 'Best payday', value: money(this.stats.get(id)!.best) },
      { label: 'Plot fights won', value: this.stats.get(id)!.won },
      { label: 'Rivals next door', value: rivalsNext(this.board, id) },
    ]]));
    const T = ACHIEVEMENT_TARGETS;
    const topCash = ranked.length ? this.cashOf(ranked[0]) : 0;
    const winners = ranked.filter(id => this.cashOf(id) === topCash);
    const leader = winners.map(id => this.name(id)).join(' and ');
    const achievements = Object.fromEntries(
      ids.map((id) => {
        const list: EarnedAchievement[] = [];
        const cash = this.cashOf(id);
        const fights = this.stats.get(id)?.won ?? 0;
        if (cash >= T.zo_tycoon_cash) list.push({ id: 'zo_tycoon', value: cash });
        if (ids.length >= 3 && cash === topCash && topCash > 0 && this.goalResults.find((g) => g.id === id)?.met) list.push('zo_planner');
        if (fights >= T.zo_shark_auctions) list.push({ id: 'zo_shark', value: fights });
        return [id, list];
      }),
    );
    this.ctx.finish({
      stats,
      achievements,
      headline: `${leader} ${winners.length === 1 ? 'wins with' : 'tie with'} ${money(topCash)}`,
      awards,
      verdict: ranked.map((id) => `${this.name(id)} ${money(this.cashOf(id))}`).join(' · '),
    });
  }

  // ---------- input ----------
  action(id: string, type: string, data: any) {
    switch (type) {
      case 'goal': {
        if (this.phase !== 'goal') throw new GameError('Goals are already picked.');
        const g = String(data?.goal ?? '');
        if (!this.goalChoices.get(id)?.includes(g)) throw new GameError('Pick one of your two goals.');
        this.goals.set(id, g);
        this.ctx.update();
        if (this.allIn(this.goals)) {
          const seq = this.phaseSeq;
          this.ctx.after(800, () => this.phaseSeq === seq && this.endGoals());
        }
        return;
      }
      case 'vote': {
        if (this.phase !== 'vote' || !this.vote) throw new GameError('Voting is closed.');
        const o = String(data?.option ?? '');
        if (!this.vote.options.includes(o)) throw new GameError('Pick one of the two laws.');
        this.vote.votes.set(id, o);
        this.ctx.update();
        if (this.allIn(this.vote.votes)) {
          const seq = this.phaseSeq;
          this.ctx.after(800, () => this.phaseSeq === seq && this.tally());
        }
        return;
      }
      case 'call':
        return this.call(id, String(data?.card ?? ''), Number(data?.plot));
      case 'bid':
        if (this.auction?.blind && !this.auction.winner && this.phase === 'auction') return this.blindBid(id, Number(data?.amount));
        return this.bid(id);
      case 'fold': {
        const a = this.auction;
        if (this.phase !== 'auction' || !a || a.winner) throw new GameError('No auction right now.');
        return this.fold(id);
      }
      case 'service':
        return this.service(id, String(data?.kind ?? ''));
    }
    throw new GameError('Unknown action.');
  }

  advance() {
    if (this.phase === 'intro') return this.startGoals();
    if (this.phase === 'goal') return this.endGoals();
    if (this.phase === 'news') return this.startVote();
    if (this.phase === 'vote') return this.tally();
    if (this.phase === 'call' && this.caller) return this.autoCall(this.caller);
    if (this.phase === 'auction' && this.auction) {
      const a = this.auction;
      if (a.winner) return this.nextCaller();
      if (a.blind) return this.endBlind();
      return this.fold(a.turn === 'defender' ? a.defender : a.challenger);
    }
    if (this.phase === 'build') return this.payday();
    if (this.phase === 'payday') return this.round >= this.rounds ? this.endGame() : this.startRound();
    if (this.phase === 'reveal') return this.finishGame();
  }
  onLeave(id: string) {
    if (this.phase === 'goal' && this.allIn(this.goals)) this.ctx.after(500, () => this.endGoals());
    if (this.phase === 'vote' && this.vote && this.allIn(this.vote.votes)) this.ctx.after(500, () => this.tally());
    if (this.phase === 'call' && this.caller === id) this.ctx.after(500, () => this.autoCall(id));
  }

  // ---------- views ----------
  private publicBoard() {
    const calling = this.phase === 'call' || this.phase === 'auction';
    return {
      w: this.board.w,
      h: this.board.h,
      round: this.board.round,
      mods: this.board.mods ?? [],
      cells: this.board.cells.map((c, i) => {
        const h = calling ? this.holder(i) : null;
        return {
          ...c,
          income: earns(c) ? income(this.board, i) : undefined,
          claim: h ?? undefined,
          claimCard: h ? this.plans.get(h)!.card : undefined,
          locked: calling && this.locked.has(i) ? true : undefined,
        };
      }),
    };
  }
  private auctionView() {
    const a = this.auction;
    if (!a) return null;
    const blind = a.blind ? { sent: (['defender', 'challenger'] as const).filter((k) => a.blind![k] != null), min: { defender: this.plans.get(a.defender)?.price ?? 0, challenger: a.bid } } : null;
    return { plot: a.plot, defender: a.defender, challenger: a.challenger, card: a.card, defCard: this.plans.get(a.defender)?.card ?? null, bid: a.bid, turn: a.turn, capped: a.capped, last: a.last, winner: a.winner ?? null, blind };
  }
  private common() {
    return {
      phase: this.phase,
      round: this.round,
      rounds: this.rounds,
      map: this.board.map ?? null,
      board: this.publicBoard(),
      mods: this.board.mods ?? [],
      deck: this.deck.map((b) => b.id),
      specials: [...this.specials].map(([card, s]) => ({ card, owner: s.owner, active: s.round < this.round || this.phase === 'payday' })),
      services: Object.keys(SERVICES).filter((k) => this.active(k)),
      order: this.order,
      caller: this.caller,
      called: Object.fromEntries([...this.plans].map(([id, p]) => [id, { card: p.card, plot: p.plot, price: p.price }])),
      auction: this.auctionView(),
      pot: this.pot,
      tickets: this.tickets.length,
      insured: this.board.insured ?? [],
    };
  }
  private voteView(id?: string) {
    if (!this.vote) return null;
    return { options: this.vote.options, owner: this.vote.owner, voted: [...this.vote.votes.keys()], mine: id ? (this.vote.votes.get(id) ?? null) : undefined, result: this.vote.result ?? null };
  }
  screenView() {
    const base: any = { ...this.common(), cash: Object.fromEntries(this.cash), loans: Object.fromEntries(this.loans) };
    if (this.phase === 'goal') return { ...base, done: [...this.goals.keys()] };
    if (this.phase === 'news') return { ...base, headline: this.headline };
    if (this.phase === 'vote') return { ...base, vote: this.voteView() };
    if (this.phase === 'call' || this.phase === 'auction') return { ...base, law: this.vote?.result ?? null, headline: this.headline };
    if (this.phase === 'build') return { ...base, built: this.built };
    if (this.phase === 'payday') return { ...base, income: this.lastIncome, taxed: this.taxed, lottery: this.lotteryWin };
    if (this.phase === 'reveal') return { ...base, goals: this.goalResults, repaid: this.repaid, reward: GOAL_REWARD };
    return base;
  }
  playerView(id: string) {
    const base: any = {
      ...this.common(),
      cash: this.cashOf(id),
      loans: this.loans.get(id) ?? 0,
      goal: this.goals.get(id) ?? null,
      used: [...(this.used.get(id) ?? [])],
    };
    if (this.phase === 'goal') return { ...base, goalChoices: this.goalChoices.get(id) ?? [] };
    if (this.phase === 'news') return { ...base, headline: this.headline };
    if (this.phase === 'vote') return { ...base, vote: this.voteView(id) };
    if (this.phase === 'call' || this.phase === 'auction') {
      const hand = this.hands.get(id) ?? [];
      const mine = this.caller === id;
      return {
        ...base,
        hand,
        plan: this.plans.get(id) ?? null,
        myTurn: mine,
        // Where you could challenge, per card (plots someone else called that aren't locked and you can afford).
        challenge: mine ? Object.fromEntries(hand.map((c) => [c, this.challenges(id, c)])) : {},
        queuePos: this.queue.indexOf(id),
      };
    }
    if (this.phase === 'build') return { ...base, mine: this.built.find((b) => b.id === id) ?? null };
    if (this.phase === 'payday') return { ...base, income: this.lastIncome[id] ?? 0, lottery: this.lotteryWin };
    if (this.phase === 'reveal') return { ...base, goals: this.goalResults, repaid: this.repaid[id] ?? 0 };
    return base;
  }

  // ---------- bots ----------
  botAct(id: string) {
    const r = this.ctx.rng;
    if (this.phase === 'goal' && !this.goals.has(id)) return this.action(id, 'goal', { goal: r.pick(this.goalChoices.get(id)!) });
    if (this.phase === 'vote' && this.vote && !this.vote.votes.has(id)) return this.action(id, 'vote', { option: r.pick(this.vote.options) });
    const dumb = botDumb(this.ctx.global);
    if (this.phase === 'auction' && this.auction && !this.auction.winner) {
      const a = this.auction;
      const side = id === a.defender ? 'defender' : id === a.challenger ? 'challenger' : null;
      if (!side) return;
      if (a.blind) {
        if (a.blind[side] != null) return;
        const min = side === 'defender' ? this.plans.get(a.defender)!.price : a.bid;
        const v = Math.min(this.cashOf(id), min + (dumb ? 0 : r.int(4)));
        return v >= min ? this.action(id, 'bid', { amount: v }) : undefined;
      }
      if (side !== a.turn) return;
      // Dumb bots fold straight away; smart ones carry a hidden limit a few dollars over the bid.
      if (!this.botLimit.has(id)) this.botLimit.set(id, dumb ? -1 : a.bid + r.int(4));
      const need = side === 'defender' ? a.bid : a.bid + 1;
      if (need <= this.botLimit.get(id)! && this.cashOf(id) >= need && !(side === 'challenger' && a.capped)) return this.action(id, 'bid', {});
      return this.action(id, 'fold', {});
    }
    if (this.phase !== 'call' && this.phase !== 'auction') return;
    // Now and then, use a service.
    const used = this.used.get(id);
    if (!dumb) for (const k of Object.keys(SERVICES))
      if (this.active(k) && !used?.has(k) && r.chance(0.08) && this.cashOf(id) > 6 && !(k === 'postoffice' && this.plans.has(id))) return this.action(id, 'service', { kind: k });
    if (this.phase !== 'call' || this.caller !== id) return;
    const opts: { card: string; plot: number; v: number }[] = [];
    const left = this.rounds - this.round + 1;
    for (const card of this.hands.get(id) ?? []) {
      const plots = [...this.options(id, card).map((p) => [p, 0] as const), ...this.challenges(id, card).map((p) => [p, 1] as const)];
      for (const [plot, fight] of plots) {
        const d = BUILDING_BY_ID[card];
        const pv = preview(this.board, plot, card, id);
        const own = pv.changes.filter((c) => c.owner === id).reduce((a, c) => a + c.delta, 0);
        const spite = -pv.changes.filter((c) => c.owner !== id).reduce((a, c) => a + c.delta, 0) * 0.3;
        const o = d.once;
        const grow = ((d.grow ?? 0) * (left - 1)) / 2;
        const rivals = neighbors(this.board, plot).filter((j) => earns(this.board.cells[j]) && this.board.cells[j].owner !== id).length;
        const oneOff = !o || pv.upgrade ? 0 : o.kind === 'cash' ? o.amount : o.kind === 'tax' ? o.amount * (this.cash.size - 1) : o.kind === 'steal' ? o.amount * rivals : 0;
        const special = d.tier === 'special' ? 6 : 0;
        const price = fight ? this.plans.get(this.holder(plot)!)!.price + 2 : pv.price;
        opts.push({ card, plot, v: pv.income - pv.was + own + spite + grow + special + (oneOff - price) / Math.max(1, left) + r.next() * 3 + (fight ? 1 : 0) });
      }
    }
    if (!opts.length) return;
    opts.sort((a, b) => b.v - a.v);
    // Smart: one of its top 3 ideas. Dumb: any legal card and plot.
    const pick = dumb ? r.pick(opts) : opts[r.int(Math.min(3, opts.length))];
    this.action(id, 'call', { card: pick.card, plot: pick.plot });
  }

  debug() {
    return {
      phase: this.phase,
      round: `${this.round}/${this.rounds}`,
      map: this.board.map,
      deck: this.deck.map((b) => b.id).join(' '),
      offerRounds: this.offerRounds,
      mods: this.board.mods,
      caller: this.caller && this.name(this.caller),
      queue: this.queue.map((id) => this.name(id)),
      auction: this.auction && { ...this.auctionView(), defender: this.name(this.auction.defender), challenger: this.name(this.auction.challenger) },
      goals: Object.fromEntries([...this.goals].map(([id, g]) => [this.name(id), g])),
      specials: Object.fromEntries([...this.specials].map(([c, s]) => [c, this.name(s.owner)])),
      offer: this.offer && `${this.offer.card} → ${this.name(this.offer.id)}`,
      cash: Object.fromEntries([...this.cash].map(([id, c]) => [this.name(id), money(c)])),
      plans: Object.fromEntries([...this.plans].map(([id, p]) => [this.name(id), `${p.card} @${p.plot} ${money(p.price)}`])),
    };
  }
}

export const zoning: GameModule = { id: 'zoning', create: (ctx) => new Zoning(ctx) };
