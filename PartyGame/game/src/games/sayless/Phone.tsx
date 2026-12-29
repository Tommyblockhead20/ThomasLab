// Say Less phone: talkers build sentences from the words on offer, one tap at a time, and answer guesses by tapping them;
// guessers type answers, and once they have it they give clues too. The Hot Seat uses the same two halves.
import { useEffect, useMemo, useState } from 'react';
import { HEART_BONUS, THANKS_BONUS, type Bit } from '../../../shared/sayless-rules';
import { ErrorText, LookAtTV, TextEntry, usePlayers, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';

type Kind = 'open' | 'say' | 'compare' | 'guess' | 'finish';
type Tpl = { id: string; text: string; kind: Kind; locked: string | null };
type Name = (id?: string) => string;

export const CAT_ICON: Record<string, string> = { thing: '📦', place: '📍', person: '🧑', story: '🎬', afterdark: '🌶️' };
export const CAT_LABEL: Record<string, string> = { thing: 'Thing', place: 'Place', person: 'Person or character', story: 'Movie or story', afterdark: 'After Dark (18+)' };
/** What a blank wants, shown while it is empty. */
const WANTS: Record<string, string> = { a: 'describing word', n: 'thing', p: 'where', v: 'doing what', f: 'feeling', w: 'who', t: 'when', r: 'what sort of person', g: 'a guess', s: 'something similar', k: 'how many words', l: 'letter', c: 'how many letters' };
/** Sentence starters shown at a time. */
const DEAL = 5;

/** A sentence with its chosen words picked out. */
export function Bits({ bits }: { bits: Bit[] }) {
  // A comma or full stop stays on the line of the word before it.
  const marks = (i: number) => (bits[i]?.k === 'text' && i > 0 && bits[i - 1].k !== 'text' && (bits[i - 1].t ?? '').length < 24 ? /^[.,!?;:]+/.exec(bits[i].t ?? '')?.[0] ?? '' : '');
  return <>{bits.map((b, i) => {
    if (b.k === 'text') return <span key={i}>{b.t.slice(marks(i).length)}</span>;
    const word = b.k === 'gap' ? <i key={i} className="sl-gap" /> : <b key={`${i}${b.t}`} className={`sl-bit ${b.k}`}>{b.t}</b>, end = marks(i + 1);
    return end ? <span key={`${i}${b.t}`} style={{ whiteSpace: 'nowrap' }}>{word}{end}</span> : word;
  })}</>;
}

/** The rest of your team. */
const sideNames = (v: any, nm: Name): string[] => ((v.sides ?? []) as string[][]).find((x) => x.includes(v.me))?.filter((id) => id !== v.me).map(nm) ?? [];

export function SayLessPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const nm: Name = (id) => (id ? (get(id)?.name ?? '?') : '?');
  const talkers = (v.talkers ?? []) as string[], seats = (v.seats ?? []) as string[];
  const who = talkers.map(nm).join(' & '), seated = seats.map(nm).join(' & ');
  switch (v.phase) {
    case 'intro':
      return <LookAtTV text="Say Less" sub={v.sides?.length ? `Your team: ${sideNames(v, nm).join(', ')}` : undefined} />;
    case 'pick':
      if (v.role !== 'talker') return <LookAtTV text={v.sides?.length ? `${who} are up` : `${who} ${talkers.length > 1 ? 'are' : 'is'} picking a secret`} />;
      if (!v.offered) return <LookAtTV text="You’re both describing it" />;
      return <Picker offered={v.offered} note={v.partners?.length ? `Tag team with ${v.partners.map(nm).join(' & ')}` : ''} />;
    case 'talk':
      if (v.role === 'talker') return <Talker v={v} nm={nm} />;
      if (v.role !== 'guesser') return <LookAtTV text={`${who} ${talkers.length > 1 ? 'are' : 'is'} describing`} />;
      return v.gotIt ? <Talker v={v} nm={nm} helping /> : <Guesser v={v} nm={nm} />;
    case 'thanks':
      if (v.thankWho) return <Thanks v={v} nm={nm} />;
      return <LookAtTV text={(v.voted ?? []).includes(v.me) ? 'Vote counted!' : 'The votes are coming in'} />;
    case 'thanked': {
      const n = (v.thanks ?? []).filter((t: any) => t.to === v.me).length;
      return <LookAtTV text={n ? `+${n * THANKS_BONUS}` : 'The votes are in'} sub={n ? `${(v.thanks as any[]).filter((t) => t.to === v.me).map((t) => nm(t.from)).join(', ')} liked your clues best` : undefined} />;
    }
    case 'reveal':
      return <LookAtTV text={`It was ${v.secret}`} sub={v.myPoints ? `+${v.myPoints}` : v.role === 'talker' ? 'Nobody got it' : 'Missed it'} />;
    case 'hotwrite':
      if (v.role === 'seat') return <LookAtTV text="You’re in the Hot Seat" />;
      if (v.role !== 'describer') return <LookAtTV text="The Hot Seat" />;
      if (v.offered) return <Picker offered={v.offered} note={`Something ${seated} will get fast.`} />;
      if (v.said) return <LookAtTV text="You’re locked in" />;
      return <Talker v={v} nm={nm} hot={`One opening line for ${seated}`} />;
    case 'hot':
      if (v.role === 'seat') return <HotGuesser v={v} nm={nm} />;
      if (v.role !== 'describer') return <LookAtTV text="The Hot Seat" />;
      if (v.mine) return <LookAtTV text={`${nm(v.mine.by)} got yours!`} sub={`+${v.myPoints}`} />;
      return <Talker v={v} nm={nm} hot="Every second counts!" />;
    case 'hotreveal':
      return <LookAtTV text={v.myPoints ? `+${v.myPoints}` : 'So close'} sub={v.role === 'seat' ? 'What a finish.' : v.mine ? 'They got yours.' : 'Yours got away.'} />;
    default:
      return <LookAtTV />;
  }
}

function Picker({ offered, note }: { offered: { key: string; name: string; cat: string }[]; note: string }) {
  const { send, busy, error } = useSend();
  return (
    <div className="phone-task">
      <p className="phone-label">Pick your secret</p>
      {note && <p className="hint">{note}</p>}
      <div className="choices">
        {offered.map((o) => (
          <button key={o.key} className="choice" disabled={busy} onClick={() => send('pick', { key: o.key })}>
            {CAT_ICON[o.cat]} {o.name}
            <small>{CAT_LABEL[o.cat]}</small>
          </button>
        ))}
      </div>
      <ErrorText error={error} />
    </div>
  );
}

function Guesser({ v, nm }: { v: any; nm: Name }) {
  const { send, busy, error } = useSend();
  const drafts = (v.drafts ?? []) as { by: string; bits: Bit[] }[];
  const helpers = ((v.helpers ?? []) as any[]).filter((h) => h.draft);
  return (
    <div className="phone-task sl-phone">
      <p className="sl-cat">{CAT_ICON[v.cat]} {v.catName}</p>
      <TextEntry onSubmit={(t) => send('guess', { text: t })} max={40} busy={busy} label="Guess" placeholder="Your guess" clearOnSend submitAtDeadline={false} />
      {v.close && <p className="sl-close">So close! Type just the answer.</p>}
      <ErrorText error={error} />
      <ul className="sl-recent">
        {drafts.map((d) => <li key={d.by} className="latest"><Bits bits={d.bits} /></li>)}
      </ul>
      {!v.feed?.length && !drafts.length && <p className="hint">Here comes the first sentence…</p>}
      {helpers.length > 0 && (
        <ul className="sl-hotlist">
          {helpers.map((h) => <li key={h.id}><small>{nm(h.id)} got it</small><Bits bits={h.draft} /></li>)}
        </ul>
      )}
      <Said v={v} nm={nm} />
    </div>
  );
}

/** Everything said so far, newest first, each with a heart to tap. */
function Said({ v, nm }: { v: any; nm: Name }) {
  const { send, busy } = useSend(), lines = ((v.feed ?? []) as { n: number; by: string; bits: Bit[]; likes: string[] }[]).slice().reverse();
  if (!lines.length) return null;
  // A heart pays once per person, so it only says so until then.
  const paid = new Set(lines.filter((s) => s.likes.includes(v.me)).map((s) => s.by));
  return (
    <ul className="sl-said">
      {lines.map((s) => (
        <li key={s.n}>
          <span><small>{nm(s.by)}</small><Bits bits={s.bits} /></span>
          <button className={s.likes.includes(v.me) ? 'on' : ''} disabled={busy || s.by === v.me} aria-pressed={s.likes.includes(v.me)} aria-label="Like this line" onClick={() => send('like', { n: s.n }, true)}>{s.likes.includes(v.me) ? '❤️' : '🤍'}{!v.sides?.length && s.by !== v.me && !paid.has(s.by) && <i className="sl-paid">+{HEART_BONUS}</i>}{s.likes.length > 0 && <b>{s.likes.length}</b>}</button>
        </li>
      ))}
    </ul>
  );
}

function Thanks({ v, nm }: { v: any; nm: Name }) {
  const { send, busy, error } = useSend();
  return (
    <div className="phone-task sl-phone">
      <p className="phone-label">Whose clues helped most?</p>
      <div className="choices sl-vote">
        {(v.thankWho as string[]).map((id) => (
          <button key={id} className="choice" disabled={busy} onClick={() => send('thank', { id })}>
            <b>{nm(id)}</b>
            {((v.voices ?? []) as { id: string; lines: { n: number; bits: Bit[] }[] }[]).find((x) => x.id === id)?.lines.slice(-4).map((s) => <span key={s.n}><Bits bits={s.bits} /></span>)}
          </button>
        ))}
      </div>
      <ErrorText error={error} />
    </div>
  );
}

/** The Hot Seat: every open secret's newest line, and one box that tries them all. */
function HotGuesser({ v, nm }: { v: any; nm: Name }) {
  const { send, busy, error } = useSend();
  const open = (v.desks as any[]).filter((d) => !d.solved);
  return (
    <div className="phone-task sl-phone">
      <p className="sl-got">{v.desks.length - open.length} of {v.desks.length} <b>+{v.myPoints}</b></p>
      <TextEntry onSubmit={(t) => send('guess', { text: t })} max={40} busy={busy} label="Guess" placeholder="Any of them!" clearOnSend submitAtDeadline={false} />
      {v.close && <p className="sl-close">So close! Type just the answer.</p>}
      <ErrorText error={error} />
      <ul className="sl-hotlist">
        {open.map((d) => (
          <li key={d.id}><small>{CAT_ICON[d.cat]} {nm(d.id)}</small>{(d.drafts[0] ?? d.sentences.at(-1)) && <Bits bits={(d.drafts[0] ?? d.sentences.at(-1)).bits} />}</li>
        ))}
      </ul>
    </div>
  );
}

/** `helping`: they guessed it already, and are giving clues of their own to the rest. */
function Talker({ v, nm, hot, helping }: { v: any; nm: Name; hot?: string; helping?: boolean }) {
  const { send, busy, error } = useSend();
  const tpls = (v.templates ?? []) as Tpl[], opening = v.said === 0;
  const [tpl, setTpl] = useState<Tpl | null>(null), [words, setWords] = useState<string[]>([]);
  const [tab, setTab] = useState<Kind>('say'), [skip, setSkip] = useState(0), [reply, setReply] = useState<string | null>(null);
  // The opener is already on the table, so the first thing to do is pick a word.
  const openers = tpls.filter((t) => t.kind === 'open');
  useEffect(() => { if (opening && openers.length) start(openers[Math.floor(Math.random() * openers.length)]); }, [opening, v.mySecret]);
  function start(t: Tpl | null, first: string[] = []) {
    setTpl(t);
    setWords(first);
    setReply(null);
    if (t && !/\{\w\}/.test(t.text.replace('{g}', first.length ? '' : '{g}'))) void finish(t, first);
    else void send('draft', { tpl: t?.id ?? null, words: first }, true);
  }
  async function finish(t: Tpl, all: string[]) {
    if (await send('say', { tpl: t.id, words: all })) { setTpl(null); setWords([]); setSkip((n) => n + DEAL); }
  }
  const slots = tpl ? [...tpl.text.matchAll(/\{(\w)\}/g)].map((m) => m[1]) : [], at = words.length, slot = slots[at];
  const parts = tpl ? tpl.text.split(/\{\w\}/) : [];
  // Each word goes straight to the TV, and the last one says the sentence.
  const choose = (w: string) => {
    const next = [...words, w];
    setWords(next);
    if (next.length === slots.length) void finish(tpl!, next);
    else void send('draft', { tpl: tpl!.id, words: next }, true);
  };
  const back = (k: number) => { const next = words.slice(0, k); setWords(next); void send('draft', { tpl: tpl!.id, words: next }, true); };
  const all = (v.guesses ?? []) as { gid: number; by: string; text: string; warm?: boolean }[];
  const guesses = all.slice(-8).reverse(), guessWords = useMemo(() => [...new Set(all.map((g) => g.text).reverse())].slice(0, 9), [all.at(-1)?.gid]);
  const said = new Set(words);
  const options = (slot === 'g' ? guessWords : ((v.options?.[slot] ?? []) as string[])).filter((w) => !said.has(w));
  const grid = slot === 'g' || slot === 's' || slot === 'k' ? 'sl-wide' : slot === 'l' || slot === 'c' ? 'sl-letters' : '';
  const pool = tpls.filter((t) => t.kind === tab), dealt = tab === 'say' ? Array.from({ length: Math.min(DEAL, pool.length) }, (_, i) => pool[(skip + i) % pool.length]) : pool;
  const blank = (text: string) => text.replace(/\{\w\}/g, '___');
  const replies = tpls.filter((t) => t.kind === 'guess');
  return (
    <div className="phone-task sl-phone">
      <p className="sl-secret">{CAT_ICON[v.myCat]} <b>{v.mySecret}</b></p>
      {helping && <p className="sl-got">You got it! <b>+{v.myPoints}</b></p>}
      {helping && <p className="hint">{v.sides?.length ? 'Now help your team.' : 'Now help the others.'}</p>}
      {hot && <p className="hint">{hot}</p>}
      {v.partners?.length ? <p className="hint">{v.sides?.length ? `Race ${v.partners.map(nm).join(' & ')}: your team is ${sideNames(v, nm).join(', ')}` : `Tag team with ${v.partners.map(nm).join(' & ')}`}</p> : null}
      {tpl ? (
        <>
          <p className="sl-build">
            {parts.map((p, k) => (
              <span key={k}>
                {p}
                {k < slots.length && (
                  <button className={`sl-blank ${k === at ? 'on' : ''} ${words[k] ? 'filled' : ''}`} disabled={!words[k]} onClick={() => back(k)}>
                    {words[k] ? (slots[k] === 'g' ? `“${words[k]}”` : words[k]) : k === at ? WANTS[slots[k]] : '___'}
                  </button>
                )}
              </span>
            ))}
          </p>
          {!slot && !busy && <button className="btn big" onClick={() => void finish(tpl, words)}>Say it</button>}
          <div className={`sl-words ${grid}`}>
            {options.map((w) => (
              <button key={w} className="sl-word" disabled={busy} onClick={() => choose(w)}>{w}</button>
            ))}
          </div>
          <div className="sl-tools">
            {v.canSwap?.includes(slot) && <button className="btn small ghost" disabled={busy} onClick={() => send('fresh', { slot }, true)}>New words</button>}
            {opening ? openers.length > 1 && <button className="btn small ghost" onClick={() => start(openers.find((t) => t.id !== tpl.id)!)}>Different opener</button>
              : <button className="btn small ghost" onClick={() => start(null)}>Different sentence</button>}
          </div>
        </>
      ) : reply != null ? (
        <>
          <p className="sl-reply">“{reply}”</p>
          <div className="sl-tpls">
            {replies.map((t) => <button key={t.id} className="sl-tpl" disabled={busy} onClick={() => start(t, slots0(t)[0] === 'g' ? [reply] : [])}>{t.text.replace('{g}', `“${reply}”`).replace(/\{\w\}/g, '___')}</button>)}
          </div>
          <button className="btn small ghost sl-back" onClick={() => setReply(null)}>Never mind</button>
        </>
      ) : (
        <>
          <div className="sl-groups three" role="tablist">
            {([['say', 'Describe'], ['compare', 'Compare'], ['finish', 'Last resort']] as const).map(([k, label]) => (
              <button key={k} role="tab" aria-selected={tab === k} className={`sl-group ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{label}</button>
            ))}
          </div>
          <div className="sl-tpls">
            {dealt.map((t) => (
              <button key={t.id} className="sl-tpl" disabled={!!t.locked || busy} onClick={() => start(t)}>
                {blank(t.text)}
                {t.locked && <small>{t.locked}</small>}
              </button>
            ))}
          </div>
          {tab === 'say' && <button className="btn small ghost sl-back" onClick={() => setSkip(skip + DEAL)}>More sentences</button>}
        </>
      )}
      <ErrorText error={error} />
      {helping && !tpl && reply == null && <Said v={v} nm={nm} />}
      {!tpl && reply == null && guesses.length > 0 && (
        <div className="sl-feed">
          {guesses.map((g) => (
            <div key={g.gid} className={`sl-guess ${g.warm ? 'warm' : ''}`}>
              <button onClick={() => setReply(g.text)}><span>{nm(g.by)}</span> {g.text}<i aria-label="Answer it">↩</i></button>
              {!hot && !helping && <button className="sl-warm" disabled={g.warm || busy} aria-label={`Mark ${g.text} warm`} onClick={() => send('warm', { gid: g.gid })}>🔥</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
const slots0 = (t: Tpl) => [...t.text.matchAll(/\{(\w)\}/g)].map((m) => m[1]);
