// Say Less TV screen: the sentence being built word by word in a big speech bubble, what helpers are adding, the pot running
// down and the wrong guesses, above the talk-show studio. Then the Hot Seat, with everyone's secret up at once.
import { useEffect } from 'react';
import { GAME_BY_ID } from '../../../shared/games';
import { potAt, THANKS_BONUS, type Bit } from '../../../shared/sayless-rules';
import { Avatar, Star, useNow, usePlayers } from '../../ui/common';
import { callout } from '../../ui/fx';
import type { GameViewProps } from '../index';
import { Bits, CAT_ICON } from './Phone';
import { TalkShowStage, useTalkShow } from './TalkShow';

type Get = ReturnType<typeof usePlayers>;
interface Line { n: number; by: string; text: string; bits: Bit[]; likes: string[] }
/** The hearts a line has so far. */
const Loved = ({ s }: { s?: Line | null }) => (s?.likes.length ? <em className="sl-loved" key={s.likes.length}>❤️ {s.likes.length}</em> : null);

export function SayLessScreen({ snap, view }: GameViewProps) {
  const v = view ?? {}, get = usePlayers(snap), studio = useTalkShow(), now = useNow(200);
  // The pot as it stands this moment, by the same sum the server pays out with.
  const left = snap.timer ? (snap.timer.remaining ?? snap.timer.endsAt - now) : 0;
  const pot = v.phase === 'talk' ? potAt((v.sentences ?? []).length, (snap.timer?.total ?? 0) - left, v.turnMs ?? 1) : v.phase === 'reveal' ? 0 : 500;
  const height: Record<string, number> = { intro: 38, pick: 52, talk: 37, reveal: 46, thanks: 30, thanked: 34, hotwrite: 50, hot: (v.desks?.length ?? 0) > 6 ? 23 : 34, hotreveal: 32 };
  if (!v.phase || !(v.phase in height)) return null;
  return (
    <div className={`sl-show ${studio ? 'studio' : ''}`}>
      {v.sides?.length > 0 && <Sides sides={v.sides} get={get} full={v.phase === 'intro' || v.phase === 'reveal' || v.phase === 'hotreveal'} />}
      <Body v={v} get={get} pot={pot} studio={studio} />
      {studio && <TalkShowStage snap={snap} v={v} height={height[v.phase]} pot={pot / 500} />}
    </div>
  );
}

/** Both teams and their scores. Everyone on a team has the same score, so anyone's will do. */
function Sides({ sides, get, full }: { sides: string[][]; get: Get; full: boolean }) {
  return (
    <div className={`sl-sides ${full ? 'full' : ''}`}>
      {sides.map((side, i) => {
        const ps = side.map((id) => get(id)).filter((p) => !!p);
        return <div key={i} className={`side${i}`}><b>{SIDE_NAME[i]}</b><span>{ps.map((p) => p.name).join(', ')}</span><em>{Math.max(0, ...ps.map((p) => p.score)).toLocaleString('en-US')}</em></div>;
      })}
    </div>
  );
}
export const SIDE_NAME = ['Pink team', 'Gold team'];

function Body({ v, get, pot, studio }: { v: any; get: Get; pot: number; studio: boolean }) {
  const nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?');
  const talkers = (v.talkers ?? []) as string[];
  switch (v.phase) {
    case 'intro':
      return (
        <div className="sl-top center">
          {!studio && <h1 className="screen-title sl-logo">Say Less</h1>}
          <ul className="zo-rules">{GAME_BY_ID.sayless.rules.slice(0, v.finale ? 4 : 3).map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      );
    case 'pick':
      return (
        <div className="sl-top center">
          <span className="sl-turn">Secret {v.turn} of {v.turns}</span>
          {!studio && <div className="star-row">{talkers.map((id) => <Star key={id} p={get(id)} size={210} mood="think" />)}</div>}
          <h1 className="screen-title">{v.sides?.length ? `${talkers.map(nm).join(' vs ')}: same secret, two talkers` : `${talkers.map(nm).join(' & ')} ${talkers.length > 1 ? 'are' : 'is'} choosing a secret`}</h1>
          <p className="sl-offer">{(v.offeredCats ?? []).map((c: string, k: number) => <span key={k} style={{ animationDelay: `${k * 90}ms` }}>{CAT_ICON[c]}</span>)}</p>
        </div>
      );
    case 'talk':
      return <Talk v={v} nm={nm} pot={pot} />;
    case 'reveal':
      return <Reveal v={v} get={get} nm={nm} />;
    case 'thanks':
    case 'thanked':
      return <Best v={v} get={get} nm={nm} />;
    case 'hotwrite':
      return (
        <div className="sl-top center">
          <h1 className="screen-title sl-hot-title">The Hot Seat</h1>
          <h2>{(v.seats ?? []).map(nm).join(' & ')}: {(v.desks ?? []).length} secrets are coming at once</h2>
          <p className="screen-sub">{(v.desks ?? []).filter((d: any) => d.ready).length} of {(v.desks ?? []).length} locked in.</p>
        </div>
      );
    default:
      return <Hot v={v} get={get} nm={nm} />;
  }
}

const sideClass = (v: any, id?: string) => { const i = ((v.sides ?? []) as string[][]).findIndex((x) => x.includes(id ?? '')); return i < 0 ? '' : `side${i}`; };

function Talk({ v, nm, pot }: { v: any; nm: (id?: string) => string; pot: number }) {
  const talkers = v.talkers as string[], lines = (v.sentences ?? []) as Line[], drafts = (v.drafts ?? []) as { by: string; bits: Bit[] }[];
  const main = drafts[0]?.bits ?? lines.at(-1)?.bits, older = (drafts.length ? lines : lines.slice(0, -1)).slice(-3);
  const helpers = ((v.helpers ?? []) as { id: string; lines: Line[]; draft: Bit[] | null }[]).filter((h) => h.lines.length || h.draft).slice(-6);
  // What they said before stays up for as long as there's room.
  const before = helpers.length > 3 ? 1 : 2;
  const guesses = ((v.guesses ?? []) as any[]).slice(-12).reverse();
  return (
    <div className="sl-top sl-talk">
      <div className="sl-says">
        <div className="sl-head">
          <span className="sl-turn">Secret {v.turn} of {v.turns}</span>
          <span className="sl-chip">{CAT_ICON[v.cat]} {v.catName}</span>
          {!v.firstWins && <span className="sl-count">✓ {(v.solved ?? []).length} of {v.guesserCount}</span>}
        </div>
        <div className="sl-older">{older.map((s) => <p key={s.n}>{v.sides?.length > 0 && <b className={sideClass(v, s.by)}>{nm(s.by)}: </b>}<Bits bits={s.bits} /> <Loved s={s} /></p>)}</div>
        <div className={`sl-bubble ${helpers.length > 2 ? 'small' : ''}`} key={`${lines.length}|${drafts[0]?.by ?? ''}`}>
          {talkers.length > 1 && <small className={sideClass(v, drafts[0]?.by ?? lines.at(-1)?.by)}>{nm(drafts[0]?.by ?? lines.at(-1)?.by)}</small>}
          {main ? <><Bits bits={main} /> {!drafts.length && <Loved s={lines.at(-1)} />}</> : <span className="sl-empty">Hmm, how do I put this…</span>}
        </div>
        {drafts[1] && <div className="sl-bubble second"><small className={sideClass(v, drafts[1].by)}>{nm(drafts[1].by)}</small><Bits bits={drafts[1].bits} /></div>}
        {helpers.length > 0 && (
          <div className="sl-helpers">
            {helpers.map((h) => {
              const now = h.draft ? null : h.lines.at(-1), old = (h.draft ? h.lines : h.lines.slice(0, -1)).slice(-before);
              return (
                <div key={h.id} className={h.draft ? 'writing' : ''}>
                  <small>{nm(h.id)} adds</small>
                  {old.map((s) => <p key={s.n}><Bits bits={s.bits} /> <Loved s={s} /></p>)}
                  <Bits bits={h.draft ?? now!.bits} /> <Loved s={now} />
                </div>
              );
            })}
          </div>
        )}
      </div>
      <div className="sl-side">
        <div className="sl-pot"><small>In the pot</small><b>{pot}</b></div>
        <ul className="sl-stream">
          {guesses.map((g) => <li key={g.gid} className={g.warm ? 'warm' : ''}><b>{nm(g.by)}</b> {g.text}{g.warm ? ' 🔥' : ''}</li>)}
        </ul>
      </div>
    </div>
  );
}

function Reveal({ v, get, nm }: { v: any; get: Get; nm: (id?: string) => string }) {
  const res = ((v.results ?? []) as { id: string; points: number; ms: number | null; talker: boolean }[]).slice().sort((a, b) => b.points - a.points);
  const n = (v.solved ?? []).length, all = n > 0 && (v.firstWins || n === v.guesserCount), side = ((v.sides ?? []) as string[][]).findIndex((x) => x.includes(v.solved?.[0])), words = (v.sentences ?? []).length;
  useEffect(() => {
    const t = setTimeout(() => {
      if (all && words === 1) callout('SAID IT ALL', { sub: 'One sentence!', tone: 'gold', burst: 'confetti' });
      else if (all && !v.firstWins) callout('FULL HOUSE', { sub: 'Everybody got it', tone: 'gold', burst: 'confetti' });
      else if (!n) callout('CRICKETS', { sub: 'Nobody got that one', tone: 'cool' });
    }, 1900);
    return () => clearTimeout(t);
  }, [v.turn]);
  return (
    <div className="sl-top center">
      <p className="hint">It was</p>
      <h1 className="screen-title sl-answer">{v.secret}</h1>
      {v.firstWins && n > 0 && <h2>{nm(v.solved[0])} got it{side >= 0 ? `: +${v.won[v.solved[0]]} for the ${SIDE_NAME[side]}` : ''}</h2>}
      <ul className="sl-results">
        {(v.sides?.length ? [] : res).map((r) => (
          <li key={r.id}>
            <Avatar p={get(r.id)} size="sm" />
            <span>{r.talker ? 'talker' : r.ms != null ? `${(r.ms / 1000).toFixed(1)} s` : 'warm guess'}</span>
            <b>+{r.points}</b>
          </li>
        ))}
      </ul>
      {v.loved && <p className="sl-best">“<Bits bits={v.loved.bits} />” <small>{nm(v.loved.by)}</small> <Loved s={v.loved} /></p>}
    </div>
  );
}

/** Everyone who gave clues, with what they said, while the room votes. Then who voted for whom. */
function Best({ v, get, nm }: { v: any; get: Get; nm: (id?: string) => string }) {
  const over = v.phase === 'thanked', all = (v.voices ?? []) as { id: string; lines: Line[] }[], thanks = (v.thanks ?? []) as { from: string; to: string }[];
  const from = (id: string) => thanks.filter((t) => t.to === id).map((t) => t.from), most = Math.max(1, ...all.map((x) => from(x.id).length));
  const show = all.length > 6 ? 1 : all.length > 3 ? 2 : 4;
  return (
    <div className="sl-top center">
      <h1 className="screen-title">Whose clues helped most?</h1>
      <div className={`sl-best-of ${all.length > 6 ? 'many' : ''}`}>
        {all.map((x) => {
          const votes = from(x.id);
          return (
            <div key={x.id} className={over ? (votes.length === most ? 'top' : votes.length ? '' : 'none') : ''}>
              <header><Avatar p={get(x.id)} size="sm" /></header>
              {over ? votes.length > 0 && <><b className="sl-plus">+{votes.length * THANKS_BONUS}</b><small>{votes.map(nm).join(', ')}</small></> : x.lines.slice(-show).map((s) => <p key={s.n}><Bits bits={s.bits} /></p>)}
            </div>
          );
        })}
      </div>
      {!over && <h2>{(v.voted ?? []).length} of {v.voters} votes in</h2>}
    </div>
  );
}

/** Everyone's secret at once. A solved one turns over to show the answer. */
function Hot({ v, get, nm }: { v: any; get: Get; nm: (id?: string) => string }) {
  const desks = (v.desks ?? []) as any[], over = v.phase === 'hotreveal', got = desks.filter((d) => d.solved).length;
  const guesses = ((v.guesses ?? []) as any[]).slice(-7).reverse();
  useEffect(() => {
    if (over && got && got === desks.length) callout('PERFECT SEAT', { sub: `All ${got}`, tone: 'gold', burst: 'confetti' });
  }, [over]);
  return (
    <div className="sl-top">
      <div className="sl-head">
        <span className="sl-chip hot">Hot Seat</span>
        <span className="sl-turn">{(v.seats ?? []).map((id: string) => `${nm(id)} +${v.points?.[id] ?? 0}`).join('  ·  ')}</span>
        <span className="sl-count">✓ {got} of {desks.length}</span>
        {!over && <span className="sl-tries">{guesses.map((g) => <i key={g.gid}>{g.text}</i>)}</span>}
      </div>
      <div className={`sl-desks ${desks.length > 6 ? 'many' : desks.length <= 4 ? 'few' : ''}`}>
        {desks.map((d) => {
          const p = get(d.id), line = (d.drafts[0] ?? d.sentences.at(-1))?.bits, before = d.drafts[0] ? d.sentences.at(-1) : d.sentences.at(-2);
          return (
            <div key={d.id} className={`sl-desk ${v.sides?.length ? `of-${sideClass(v, d.id)}` : ''} ${d.solved ? 'got' : over ? 'missed' : ''}`} style={{ '--pc': p?.color } as React.CSSProperties}>
              <small>{CAT_ICON[d.cat] ?? ''} {p?.name}{d.solved ? (v.sides?.length ? `: taken by ${nm(d.solved.by)}` : ` +${d.points}`) : ''}</small>
              {d.secret ? <b className="sl-desk-answer">{d.secret}</b> : (
                <>
                  {before && <span className="was">{before.text}</span>}
                  {line && <span className="now"><Bits bits={line} /></span>}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
