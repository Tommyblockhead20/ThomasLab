// Say Less TV screen: the clues as they arrive, the wrong guesses streaming by, and who has cracked it.
import { GAME_BY_ID } from '../../../shared/games';
import { Avatar, Star, usePlayers } from '../../ui/common';
import type { GameViewProps } from '../index';
import { CAT_ICON } from './Phone';
import './sayless.css';

export function SayLessScreen({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?');
  const talkers = (v.talkers ?? []) as string[];
  if (v.phase === 'intro')
    return (
      <div className="screen-center">
        <h1 className="screen-title sl-logo">Say Less</h1>
        <ul className="zo-rules">
          {GAME_BY_ID.sayless.rules.map((r) => (
            <li key={r}>{r}</li>
          ))}
          <li>
            {v.tagTeams ? 'Tag teams this game: partners share a secret and both send clues.' : 'Everyone takes a turn describing.'}
            {v.spice === 'afterdark' ? ' After Dark deck: 18+ secrets only.' : v.spice === 'mixed' ? ' Every pick includes three 18+ secrets.' : ''}
          </li>
        </ul>
      </div>
    );
  const head = (
    <div className="sl-head">
      <span className="sl-turn">
        Secret {v.turn} of {v.turns}
      </span>
      <span className="sl-talkers">
        {talkers.map((id) => (
          <Avatar key={id} p={get(id)} size="sm" />
        ))}
      </span>
      {v.cat && (
        <span className="sl-chip">
          {CAT_ICON[v.cat]} {v.catName}
        </span>
      )}
    </div>
  );
  if (v.phase === 'pick')
    return (
      <div className="screen-center">
        {head}
        <div className="star-row">{talkers.map((id) => <Star key={id} p={get(id)} size={230} mood="think" />)}</div>
        <h2 className="screen-title">
          {talkers.map(nm).join(' & ')} {talkers.length > 1 ? 'are' : 'is'} choosing a secret…
        </h2>
        <p className="sl-offer">{(v.offeredCats ?? []).map((c: string, k: number) => <span key={k}>{CAT_ICON[c]}</span>)}</p>
      </div>
    );
  if (v.phase === 'talk') {
    const sentences = (v.sentences ?? []) as { by: string; text: string }[];
    const solved = (v.solved ?? []) as string[];
    return (
      <div className="sl-board">
        {head}
        <div className="sl-main">
          <ol className="sl-clues">
            {sentences.length === 0 && <li className="sl-empty">Waiting for the first clue…</li>}
            {sentences.map((s, k) => (
              <li key={k} className={k === sentences.length - 1 ? 'latest' : ''}>
                {talkers.length > 1 && <small>{nm(s.by)}</small>}
                {s.text}
              </li>
            ))}
          </ol>
          <div className="sl-side">
            <p className="sl-count">
              ✓ {solved.length} / {v.guesserCount} got it
            </p>
            <div className="sl-solvers">
              {solved.map((id) => (
                <Avatar key={id} p={get(id)} size="sm" />
              ))}
            </div>
            <ul className="sl-stream">
              {((v.guesses ?? []) as any[])
                .slice(-14)
                .reverse()
                .map((g) => (
                  <li key={g.gid} className={g.warm ? 'warm' : ''}>
                    <b>{nm(g.by)}</b> {g.text}
                    {g.warm ? ' 🔥' : ''}
                  </li>
                ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }
  if (v.phase === 'reveal') {
    const res = ((v.results ?? []) as { id: string; points: number; ms: number | null; talker: boolean }[]).sort((a, b) => b.points - a.points);
    return (
      <div className="screen-center">
        {head}
        <p className="hint">It was…</p>
        <h1 className="screen-title sl-answer">{v.secret}</h1>
        {res.length ? (
          <ul className="sl-results">
            {res.map((r) => (
              <li key={r.id}>
                <Avatar p={get(r.id)} size="sm" />
                <span>{r.talker ? 'talker' : r.ms != null ? `${(r.ms / 1000).toFixed(1)}s` : 'warm guess'}</span>
                <b>+{r.points}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="sl-none">Nobody got it!</p>
        )}
      </div>
    );
  }
  return null;
}
