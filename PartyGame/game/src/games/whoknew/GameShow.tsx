// The Who Knew? studio along the top of the TV: what is on the big screen, who stands in the middle, and how each player did.
import { countOne } from '../../../shared/text';
import type { PlayerInfo, Snapshot } from '../../../shared/types';
import type { Mood } from '../../ui/character-models';
import { stageSet } from '../../ui/StageSet';
import type { Show } from './three/show';

const kit = () => import('./three/show');
const Studio = stageSet<Awaited<ReturnType<typeof kit>>, Show>('game show', kit, (k, el) => new k.GameShow(el));
/** Whether the studio can be drawn. */
export const useStudio = Studio.use;

const HEIGHT: Record<string, number> = { intro: 38, ask: 50, question: 33, reveal: 29, scores: 38, betGuess: 44, betPlace: 33, betReveal: 30, specialIntro: 40, dayWrite: 50, mapRate: 50, forgeWrite: 50, forgeVote: 30, forgeReveal: 28, capSeal: 38, capAnswer: 38, capReveal: 36, lineWrite: 50, lineAsk: 42, lineTell: 42, splitWrite: 50, splitAnswer: 50, splitCall: 26, splitTell: 40, seatReveal: 30, quizWrite: 50, letPlay: 32, letTell: 32, boardPick: 28, boardBet: 44, boardAsk: 32, boardTell: 32, surveyWrite: 44, surveyPlay: 24, surveyTell: 24, doorsAsk: 48, doorsOpen: 30, doorsTell: 30, provePick: 50, proveBet: 44, proveReady: 36, proveGo: 36, proveTell: 36 };

/** The right answer in as few words as fit on the screen. */
function answerOf(q: any, name: (id: string) => string): string {
  const c = q.correct;
  if (q.input === 'pick' || q.input === 'multi') {
    const right = q.options.filter((o: any) => c?.includes(o.value)).map((o: any) => (o.player ? name(o.player) : o.label));
    return right.length > 5 ? `${right.length} of you!` : right.join(right.length > 2 ? ', ' : ' & ') || 'Nobody!';
  }
  if (q.input === 'rank') return `1. ${name(c[0])}`;
  if (q.input === 'match') return 'All matched up';
  return countOne(`${Number(c).toLocaleString('en-US')}${q.unit ? ` ${q.unit}` : ''}`);
}

function showOf(snap: Snapshot, v: any, category: Record<string, string>): Show {
  const players = snap.players.filter((p) => p.inGame), q = v.q, name = (id: string) => players.find((p) => p.id === id)?.name ?? '?', has = (id: string) => players.some((p) => p.id === id);
  const show: Show = { id: `${v.phase}|${v.seq}`, players, board: { top: '', main: 'Who Knew?', tone: 'plain' }, middle: [], winners: [], desk: {}, mood: {}, party: false };
  const each = (f: (p: PlayerInfo) => [text: string, tone: Show['desk'][string]['tone'], mood: Mood]) => { for (const p of players) { const [text, tone, mood] = f(p); show.desk[p.id] = { text, tone }; show.mood[p.id] = mood; } };
  const done: string[] = v.done ?? [], points: Record<string, number> = v.points ?? {};
  if (v.phase === 'intro') each(() => ['?', 'off', 'wave']);
  if (v.phase === 'ask') {
    show.board = { top: v.opening ? 'First up' : `Before round ${v.round + 1}`, main: v.opening ? 'All about you' : 'A few more', tone: 'plain' };
    each((p) => (done.includes(p.id) ? ['✓', 'on', 'clap'] : ['…', 'off', 'think']));
  }
  if (q && (v.phase === 'question' || v.phase === 'reveal')) {
    const people: string[] = (q.options ?? []).flatMap((o: any) => (o.player && has(o.player) ? [o.player] : []));
    // Two people being compared, a small group being asked about, or whoever is in the hot seat.
    show.middle = people.length === 2 ? people : q.brake && has(q.brake) ? [q.brake] : q.subset && q.about?.length <= 4 ? q.about.filter(has) : [];
    if (v.phase === 'question') {
      show.board = { top: `Round ${q.round}${q.mult > 1 ? ` · ${q.mult}× points` : ''}`, main: category[q.category] ?? q.category, tone: 'ask' };
      each((p) => (done.includes(p.id) ? ['✓', 'on', 'clap'] : ['', 'off', show.middle.includes(p.id) ? 'idle' : 'think']));
    } else {
      show.board = { top: q.input === 'rank' ? 'Top of the list' : 'The answer', main: answerOf(q, name), tone: 'good' };
      show.winners = q.input === 'pick' || q.input === 'multi' ? people.filter((id) => q.correct?.includes(id)) : q.input === 'rank' ? [q.correct[0]].filter(has) : [];
      const answered = Object.keys(v.answers ?? {}), hits = answered.filter((id) => points[id] > 0).length;
      each((p) => {
        const got = points[p.id] ?? 0, star = show.winners.includes(p.id) && show.winners.length <= 2;
        if (!answered.includes(p.id) && !got) return ['–', 'off', star ? 'dance' : 'idle'];
        return [v.team ? (got ? '✓' : '✗') : got ? `+${got}` : '0', got ? 'good' : 'bad', star ? 'dance' : got ? 'cheer' : 'sad'];
      });
      show.party = answered.length > 1 && hits === answered.length;
    }
  }
  if (v.special) {
    const x = v.special, subject: string | undefined = x.card?.target ?? x.split?.by ?? x.who, over = ['forgeReveal', 'capReveal', 'lineTell', 'splitTell', 'seatReveal', 'proveTell', 'letTell', 'boardTell', 'surveyTell', 'doorsTell'].includes(v.phase);
    show.id = `${v.phase}|${x.n ?? 0}`;
    show.board = { top: 'The finale', main: v.phase === 'capReveal' ? (x.answer ?? 'No comment') : x.name, tone: over ? 'good' : v.phase === 'specialIntro' ? 'plain' : 'ask' };
    show.middle = x.stand ? x.stand.filter(has) : subject && has(subject) ? [subject] : [];
    if (x.dare) show.board.main = v.phase === 'proveTell' ? (x.did ? 'Did it!' : 'Not quite') : `${x.dare.target} in ${x.dare.secs}s`;
    each((p) => {
      if (over) { const n = x.gains[p.id] ?? 0; return [n > 0 ? `+${n}` : String(n), n > 0 ? 'good' : n < 0 ? 'bad' : 'off', n > 0 ? 'cheer' : p.id === subject ? 'shock' : 'sad']; }
      if (p.id === subject) return ['', 'off', v.phase === 'capAnswer' ? 'wave' : v.phase === 'proveGo' ? 'dance' : 'think'];
      if (p.id === x.ref) return ['REF', 'on', 'idle'];
      if (x.bets && p.id in x.bets) return x.bets[p.id] ? ['YES', 'good', 'cheer'] : ['NO', 'bad', 'idle'];
      return (x.done ?? []).includes(p.id) ? ['✓', 'on', 'clap'] : ['', 'off', v.phase === 'specialIntro' ? 'cheer' : 'think'];
    });
    // Whoever everyone should be looking at.
    const star: string | undefined = v.phase === 'capAnswer' || v.phase === 'proveGo' ? subject : x.up;
    show.winners = star && has(star) ? [star] : [];
  }
  if (v.bet) {
    const b = v.bet, last = b.n === b.total;
    show.id = `${v.phase}|${b.n}`;
    show.board = v.phase === 'betReveal' ? { top: 'The answer', main: countOne(`${b.correct.toLocaleString('en-US')} ${b.unit ?? ''}`), tone: 'good' } : { top: last ? 'Last chance' : `Bet ${b.n} of ${b.total}`, main: v.phase === 'betGuess' ? 'Final bets' : 'Place your chips', tone: 'ask' };
    each((p) => {
      if (v.phase !== 'betReveal') return done.includes(p.id) ? ['✓', 'on', 'clap'] : ['', 'off', 'think'];
      const n = b.deltas[p.id] ?? 0;
      return [n > 0 ? `+${n}` : String(n), n > 0 ? 'good' : n < 0 ? 'bad' : 'off', n > 0 ? 'dance' : n < 0 ? 'shock' : 'idle'];
    });
    show.winners = v.phase === 'betReveal' ? (b.slots[b.win].by as string[]).filter(has).slice(0, 2) : [];
    show.party = v.phase === 'betReveal' && last;
  }
  if (v.phase === 'scores') {
    const top = Math.max(1, ...players.map((p) => p.score)), low = Math.min(...players.map((p) => p.score));
    show.board = v.team ? { top: `Round ${v.round} of ${v.rounds}`, main: `Team: ${v.team.total}`, tone: 'plain' } : { top: `After round ${v.round} of ${v.rounds}`, main: v.final && v.finale ? 'One finale to go!' : 'Scores', tone: 'plain' };
    each((p) => [String(p.score), p.score === top ? 'on' : 'off', p.score === top ? 'dance' : p.score === low && low < top ? 'sad' : 'clap']);
    if (!v.team) show.rise = Object.fromEntries(players.map((p) => [p.id, Math.max(0, p.score) / top]));
  }
  return show;
}

export function GameShowStage({ snap, v, category }: { snap: Snapshot; v: any; category: Record<string, string> }) {
  const show = showOf(snap, v, category);
  return (
    <Studio.Stage cast state={show} height={v.phase === 'reveal' && v.q?.map ? 17 : v.phase === 'scores' && !v.team && show.players.length > 8 ? 27 : HEIGHT[v.phase] ?? 36}
      tags={show.players.map((p) => ({ id: p.id, node: <div className="avatar-name" style={{ '--pc': p.color } as React.CSSProperties}>{p.name}</div> }))} />
  );
}
