// Say Less phone: talkers build sentences from the words on offer; guessers type answers.
import { useState } from 'react';
import { ErrorText, LookAtTV, TextEntry, Waiting, usePlayers, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';
import './sayless.css';

type Tpl = { id: string; text: string; kind: 'say' | 'compare' | 'guess' | 'finish'; locked: string | null };
const GROUPS = [
  { kind: 'say', label: 'Describe' },
  { kind: 'compare', label: 'Compare' },
  { kind: 'guess', label: 'Guesses' },
  { kind: 'finish', label: 'Last resort' },
] as const;

export const CAT_ICON: Record<string, string> = { thing: '📦', place: '📍', person: '🧑', story: '🎬', afterdark: '🌶️' };
const CAT_LABEL: Record<string, string> = { thing: 'Thing', place: 'Place', person: 'Person or character', story: 'Movie or story', afterdark: 'After Dark (18+)' };

export function SayLessPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?');
  const talkers = (v.talkers ?? []) as string[];
  const who = talkers.map(nm).join(' & ');
  const send = useSend();
  switch (v.phase) {
    case 'intro':
      return <LookAtTV text="Say Less" sub={v.tagTeams ? 'Tag teams describe. Everyone else guesses.' : 'Describe with the words you’re given. Guess fast.'} />;
    case 'pick':
      if (v.role !== 'talker') return <LookAtTV text={`${who} ${talkers.length > 1 ? 'are' : 'is'} picking a secret`} sub="Get ready to guess!" />;
      return (
        <div className="phone-task">
          <p className="phone-label">Pick your secret</p>
          {v.partners?.length ? <p className="hint">Tag team with {v.partners.map(nm).join(' & ')}. Either of you can pick.</p> : null}
          <div className="choices">
            {v.offered.map((o: any) => (
              <button key={o.key} className="choice" disabled={send.busy} onClick={() => send.send('pick', { key: o.key })}>
                {CAT_ICON[o.cat]} {o.name}
                <small>{CAT_LABEL[o.cat]}</small>
              </button>
            ))}
          </div>
          <ErrorText error={send.error} />
        </div>
      );
    case 'talk':
      if (v.role === 'talker') return <Talker v={v} nm={nm} />;
      if (v.role !== 'guesser') return <LookAtTV text={`${who} ${talkers.length > 1 ? 'are' : 'is'} describing`} />;
      if (v.gotIt) return <Waiting text={`You got it! +${v.myPoints}`} sub="Watch the others squirm…" />;
      return <Guesser v={v} />;
    case 'reveal': {
      const mine = v.myPoints ? `+${v.myPoints}` : v.role === 'talker' ? 'Nobody got it' : 'Missed it';
      return <LookAtTV text={`It was ${v.secret}`} sub={mine} />;
    }
    default:
      return <LookAtTV />;
  }
}

function Guesser({ v }: { v: any }) {
  const { send, busy, error } = useSend();
  const recent = (v.sentences ?? []).slice(-3).reverse();
  return (
    <div className="phone-task sl-phone">
      <p className="sl-cat">
        {CAT_ICON[v.cat]} {v.catName}
      </p>
      {recent.length ? (
        <ul className="sl-recent">
          {recent.map((s: any, k: number) => (
            <li key={v.sentences.length - k} className={k === 0 ? 'latest' : ''}>
              {s.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Waiting for the first clue…</p>
      )}
      <TextEntry onSubmit={(t) => send('guess', { text: t })} max={40} busy={busy} label="Guess" placeholder="Your guess" clearOnSend submitAtDeadline={false} />
      {v.close && <p className="sl-close">So close! Type just the answer.</p>}
      <ErrorText error={error} />
    </div>
  );
}

function Talker({ v, nm }: { v: any; nm: (id?: string) => string }) {
  const { send, busy, error } = useSend();
  const [tpl, setTpl] = useState<Tpl | null>(null);
  const [group, setGroup] = useState<Tpl['kind']>('say');
  const [words, setWords] = useState<string[]>([]);
  const slots = tpl ? [...tpl.text.matchAll(/\{(\w)\}/g)].map((m) => m[1]) : [];
  const at = words.length < slots.length ? words.length : -1;
  const parts = tpl ? tpl.text.split(/\{\w\}/) : [];
  const reset = () => (setTpl(null), setWords([]));
  const guesses = ((v.guesses ?? []) as any[]).slice(-8).reverse();
  const warmed = new Set<string>(v.warmed ?? []);
  // A {g} blank is filled with one of the latest distinct guesses.
  const guessWords = [...new Set(((v.guesses ?? []) as any[]).map((g) => g.text as string).reverse())].slice(0, 9);
  const tpls = (v.templates ?? []) as Tpl[];
  const tplButton = (t: Tpl) => (
    <button key={t.id} className="sl-tpl" disabled={!!t.locked} onClick={() => (setTpl(t), setWords([]))}>
      {t.text.replace(/\{\w\}/g, (m) => (m === '{g}' ? '“guess”' : '___'))}
      {t.locked && <small>{t.locked}</small>}
    </button>
  );
  const optionsFor = (s: string): string[] => (s === 'g' ? guessWords : (v.options[s] ?? []));
  const gridClass = (s: string) => (s === 'g' || s === 's' || s === 'k' ? 'sl-wide' : s === 'l' || s === 'c' ? 'sl-letters' : '');
  return (
    <div className="phone-task sl-phone">
      <p className="sl-secret">
        {CAT_ICON[v.cat]} <b>{v.mySecret}</b>
      </p>
      {v.partners?.length ? <p className="hint">Tag team with {v.partners.map(nm).join(' & ')}</p> : null}
      {!tpl ? (
        <>
          <div className="sl-groups" role="tablist">
            {GROUPS.map((g) => (
              <button key={g.kind} role="tab" aria-selected={group === g.kind} className={`sl-group ${group === g.kind ? 'on' : ''}`} onClick={() => setGroup(g.kind)}>
                {g.label}
              </button>
            ))}
          </div>
          <div className="sl-tpls">{tpls.filter((t) => t.kind === group).map(tplButton)}</div>
        </>
      ) : (
        <>
          <p className="sl-build">
            {parts.map((p, k) => (
              <span key={k}>
                {p}
                {k < slots.length && (
                  <button className={`sl-blank ${k === at ? 'on' : ''} ${words[k] ? 'filled' : ''}`} onClick={() => setWords(words.slice(0, k))}>
                    {words[k] ? (slots[k] === 'g' ? `“${words[k]}”` : words[k]) : slots[k] === 'g' ? 'guess' : slots[k] === 's' ? 'similar' : '___'}
                  </button>
                )}
              </span>
            ))}
          </p>
          {at >= 0 ? (
            <div className={`sl-words ${gridClass(slots[at])}`}>
              {optionsFor(slots[at]).map((w) => (
                <button key={w} className="sl-word" onClick={() => setWords([...words, w])}>
                  {w}
                </button>
              ))}
            </div>
          ) : (
            <button className="btn big" disabled={busy} onClick={async () => (await send('say', { tpl: tpl.id, words })) && reset()}>
              Say it
            </button>
          )}
          <button className="btn small ghost sl-back" onClick={reset}>
            Different sentence
          </button>
        </>
      )}
      <ErrorText error={error} />
      {guesses.length > 0 && (
        <div className="sl-feed">
          <p className="hint">Tap a close guess to mark it warm (+25 to them)</p>
          {guesses.map((g) => (
            <button key={g.gid} className={`sl-guess ${g.warm ? 'warm' : ''}`} disabled={g.warm || warmed.has(g.by) || busy} onClick={() => send('warm', { gid: g.gid })}>
              <span>{nm(g.by)}:</span> {g.text} {g.warm ? '🔥' : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
