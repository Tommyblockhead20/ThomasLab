// Who Knew?'s finales, on the TV and on the phone: Dollhouse, Social map, Forgery and Time capsule.
import { useEffect, useState } from 'react';
import type { PlayerInfo, Snapshot } from '../../../shared/types';
import { FUN, MAX_FUN, MORNINGS, WORK, clockText, hourAt, typicalDay, whereAt, type Day, type Room } from '../../../shared/whoknew-day';
import { getNet } from '../../net';
import { Avatar, ChoiceList, ErrorText, LookAtTV, TextEntry, Waiting, useNow, usePlayers, useSend } from '../../ui/common';
import { callout } from '../../ui/fx';
import { stageSet } from '../../ui/StageSet';
import { FinalePhone, FinaleScreen } from './Finales';
import type { HouseState } from './three/house';

type Get = ReturnType<typeof usePlayers>;
const kit = () => import('./three/house');
const Home = stageSet<Awaited<ReturnType<typeof kit>>, HouseState>('dollhouse', kit, (k, el) => new k.House(el));
/** These fill the page themselves, so the game-show stage steps aside. */
export const wholePage = (v: any) => ['dayWatch', 'dayReveal', 'mapAsk', 'mapTell', 'mapReveal', 'seatPlan'].includes(v.phase);

// ---------- on the TV ----------
export function SpecialScreen({ snap, v, get, studio }: { snap: Snapshot; v: any; get: Get; studio: boolean }) {
  const s = v.special, nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?');
  switch (v.phase) {
    case 'specialIntro':
      return <div className="screen-center"><p className="wk-chip">The finale</p>{!studio && <h1 className="screen-title">{s.name}</h1>}<p className="wk-rulesline">{s.rules}</p></div>;
    case 'dayWrite':
      return <div className="screen-center"><h1 className="screen-title">Your typical day</h1><p className="screen-sub">A few taps on your phone. Be honest: a boring day is the hardest to spot. {s.done.length} in.</p></div>;
    case 'dayWatch':
    case 'dayReveal':
      return <Dollhouse snap={snap} s={s} over={v.phase === 'dayReveal'} get={get} />;
    case 'mapRate':
      return <div className="screen-center"><h1 className="screen-title">{s.topic.ask}</h1><p className="screen-sub">Answer for everyone on your phone. It’s averaged with what they say, and never shown. {s.inNow} of {s.of} in.</p></div>;
    case 'mapAsk':
    case 'mapTell':
    case 'mapReveal':
      return <TownMap s={s} phase={v.phase} get={get} />;
    case 'forgeWrite':
      return <div className="screen-center"><h1 className="screen-title">Get writing</h1><p className="screen-sub">Asked about you? Tell the truth. About someone else? Fake it well. {s.done.length} finished.</p></div>;
    case 'forgeVote':
    case 'forgeReveal':
      return <Forgeries key={s.n} s={s} over={v.phase === 'forgeReveal'} get={get} />;
    case 'capSeal':
    case 'capAnswer':
    case 'capReveal':
      return <Capsule key={s.n} s={s} phase={v.phase} get={get} nm={nm} studio={studio} />;
    default:
      return <FinaleScreen v={v} get={get} studio={studio} />;
  }
}

function Gains({ s, get }: { s: any; get: Get }) {
  const list = Object.entries(s.gains as Record<string, number>).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  return list.length ? <div className="wk-bet-results">{list.map(([id, n]) => <span key={id} className="up">{get(id)?.name} <b>+{n}</b></span>)}</div> : null;
}

const ROOM_NAME: Record<Room, string> = { bed: 'Bedroom', bath: 'Bathroom', study: 'Study', kitchen: 'Kitchen', living: 'Living room', gym: 'Gym', garden: 'Garden', out: 'Out' };
function Dollhouse({ snap, s, over, get }: { snap: Snapshot; s: any; over: boolean; get: Get }) {
  const solid = Home.use(), now = useNow(200);
  const total = snap.timer?.total ?? 1, left = snap.timer ? (snap.timer.remaining ?? snap.timer.endsAt - now) : 0;
  const hour = over ? 19 : hourAt(1 - left / total);
  const shadows = (s.shadows as { letter: string; day: Day; who?: string }[]).map((x) => ({ letter: x.letter, who: get(x.who), ...whereAt(x.day, hour) }));
  const got = (l: string) => (s.hits?.[l] ?? []).length;
  const chip = (x: (typeof shadows)[number]) => <span className={`wk-shadow ${x.who ? 'known' : ''}`} style={{ '--pc': x.who?.color } as React.CSSProperties}><b>{x.letter}</b> {x.who ? x.who.name : <i key={x.icon}>{x.icon}</i>}</span>;
  return (
    <div className="wk-house">
      {solid
        ? <Home.Stage cast height={over ? 62 : 74} state={{ hour: Math.round(hour * 4) / 4, shadows: shadows.map((x) => ({ letter: x.letter, room: x.room, what: x.what, who: x.who as PlayerInfo | undefined })) }} tags={shadows.map((x) => ({ id: x.letter, node: chip(x) }))} />
        : <div className="wk-flat-house">{(['garden', 'bed', 'bath', 'study', 'out', 'kitchen', 'living', 'gym'] as Room[]).map((r) => <div key={r} className={r}><small>{ROOM_NAME[r]}</small>{shadows.filter((x) => x.room === r).map((x) => <span key={x.letter}>{chip(x)}</span>)}</div>)}</div>}
      {!over && <div className="wk-clock">{clockText(hour)}</div>}
      {over && (
        <div className="wk-house-end">
          <div className="wk-who">{shadows.map((x) => <span key={x.letter} style={{ '--pc': x.who?.color } as React.CSSProperties}><b>{x.letter}</b> {x.who?.name} <small>{got(x.letter) ? `${got(x.letter)} knew` : 'nobody knew'}</small></span>)}</div>
          <Gains s={s} get={get} />
        </div>
      )}
    </div>
  );
}

function TownMap({ s, phase, get }: { s: any; phase: string; get: Get }) {
  const spots = s.spots as { letter: string; x: number; y: number; who: string | null; knew: number | null }[], at = (l: string) => spots.find((p) => p.letter === l)!, over = phase === 'mapReveal', ask = s.ask;
  // Margins, so no light sits on the very edge.
  const X = (x: number) => 8 + x * 84, Y = (y: number) => 14 + y * 70;
  const knew = ask?.right ? Object.entries(ask.picks as Record<string, string>).filter(([, v]) => v === ask.right).map(([id]) => id) : [];
  return (
    <div className="wk-town">
      <div className="wk-night">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {[18, 34, 52, 72].map((k, i) => <ellipse key={k} cx={46 + i * 3} cy={54 - i * 2} rx={k * 0.86} ry={k * 0.66} className="ring" />)}
          {(s.ties ?? []).map((t: any, i: number) => <line key={i} x1={X(at(t.a).x)} y1={Y(at(t.a).y)} x2={X(at(t.b).x)} y2={Y(at(t.b).y)} strokeWidth={t.v * 0.9} style={{ animationDelay: `${0.4 + i * 0.06}s` }} />)}
        </svg>
        {spots.map((p, i) => (
          <div key={p.letter} className={`wk-light ${p.who ? 'lit' : ''} ${ask?.letter === p.letter ? 'up' : ''}`} style={{ left: `${X(p.x)}%`, top: `${Y(p.y)}%`, '--pc': p.who ? get(p.who)?.color : undefined, animationDelay: `${i * 0.1}s` } as React.CSSProperties}>
            {p.who ? <Avatar p={get(p.who)} size="md" /> : <b>{p.letter}</b>}
            {over && p.knew !== null && <small>{p.knew || 'none'} knew</small>}
          </div>
        ))}
      </div>
      <div className="wk-town-side">
        {ask ? (
          <>
            <span className="wk-chip">Light {ask.n} of {ask.total}</span>
            <h1>{ask.right ? `It’s ${get(ask.right)?.name}!` : `Who is ${ask.letter}?`}</h1>
            {ask.right ? (
              <>
                <p>{knew.length ? `Spotted by ${knew.length}.` : 'Nobody spotted them.'}</p>
                <div className="wk-spotted">{knew.map((id) => <Avatar key={id} p={get(id)} size="sm" />)}</div>
              </>
            ) : (
              <>
                <p>The closer two lights are, <b>{s.topic.closer}</b>.</p>
                <p className="hint">{s.inNow} of {s.of} in.</p>
              </>
            )}
          </>
        ) : (
          <>
            <h1>All of you</h1>
            <p className="hint">Lines join people who {s.topic.lines}.</p>
            <div className="wk-bet-results">{Object.entries(s.points as Record<string, number>).sort((a, b) => b[1] - a[1]).map(([id, n]) => <span key={id} className="up">{get(id)?.name} <b>+{n}</b></span>)}</div>
          </>
        )}
      </div>
    </div>
  );
}

function Forgeries({ s, over, get }: { s: any; over: boolean; get: Get }) {
  const c = s.card, target = get(c.target), options = c.options as { text: string; by?: string[]; real?: boolean; votes?: string[] }[];
  useEffect(() => {
    if (!over) return;
    const best = Math.max(0, ...options.filter((o) => !o.real).map((o) => o.votes!.length)), real = options.find((o) => o.real)!.votes!.length;
    const t = setTimeout(() => { if (!real && best) callout('ALL FOOLED', { sub: `Nobody knows ${target?.name}`, tone: 'hot', burst: 'confetti' }); else if (best >= 3) callout('MASTER FORGER', { sub: get(options.find((o) => !o.real && o.votes!.length === best)!.by![0])?.name, tone: 'gold', burst: 'sparkle' }); }, 2600);
    return () => clearTimeout(t);
  }, [over]);
  return (
    <div className="wk-question">
      <div className="wk-qhead"><span className="wk-chip">Forgery {s.n} of {s.total}</span><span className="wk-count">{over ? '' : `One is really ${target?.name}`}</span></div>
      <h1 className="wk-qtext">{c.text}</h1>
      <div className={`wk-papers ${options.length > 6 ? 'many' : ''}`}>
        {options.map((o, i) => (
          <div key={i} className={over ? (o.real ? 'real' : 'fake') : ''} style={{ '--i': i } as React.CSSProperties}>
            <p>{o.text}</p>
            {over && <small>{o.real ? `${target?.name}, honestly` : `forged by ${o.by!.map((id) => get(id)?.name).join(' & ')}`}</small>}
            {over && o.votes!.length > 0 && <div className="votes">{o.votes!.map((id) => <Avatar key={id} p={get(id)} size="sm" showName={false} />)}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Capsule({ s, phase, get, nm, studio }: { s: any; phase: string; get: Get; nm: (id?: string) => string; studio: boolean }) {
  const over = phase === 'capReveal', calls = (s.calls ?? {}) as Record<string, string>;
  return (
    <div className="wk-question">
      <div className="wk-qhead"><span className="wk-chip">Capsule {s.n} of {s.total}</span></div>
      {!studio && <Avatar p={get(s.who)} size="lg" />}
      <h1 className="wk-qtext">{s.text}</h1>
      <h2 className="wk-capline">{phase === 'capSeal' ? `What will ${nm(s.who)} say? ${s.sealed} sealed.` : phase === 'capAnswer' ? `${nm(s.who)}: say it out loud, and tell us why` : s.answer ? `${nm(s.who)} says ${s.answer}` : `${nm(s.who)} isn’t telling`}</h2>
      <div className="wk-opts">
        {s.options.map((o: string) => {
          const who = Object.keys(calls).filter((id) => calls[id] === o);
          return <div key={o} className={`wk-opt ${over ? (o === s.answer ? 'right' : 'dim') : ''}`}><b>{o}</b><div className="wk-voters">{who.map((id) => <Avatar key={id} p={get(id)} size="sm" showName={false} />)}</div></div>;
        })}
      </div>
      {!over && <div className="wk-envelopes" aria-hidden>{Array.from({ length: s.sealed }, (_, i) => <i key={i} />)}</div>}
    </div>
  );
}

// ---------- on the phone ----------
export function SpecialPhone({ snap, v }: { snap: Snapshot; v: any }) {
  const get = usePlayers(snap), s = v.special, me = s.me ?? {}, nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?'), { send, busy, error } = useSend();
  switch (v.phase) {
    case 'specialIntro':
      return <LookAtTV text={s.name} sub={s.rules} />;
    case 'dayWrite':
      return me.sent ? <Waiting text="Your day is in the house" sub="Nobody knows which one is you." /> : <DayForm />;
    case 'dayWatch':
      return <Tagger key="house" letters={s.shadows.map((x: any) => x.letter)} me={me} nm={nm} hint={me.letter ? `You are shadow ${me.letter}. Don’t let on.` : 'Your day isn’t in this house.'} />;
    case 'dayReveal':
      return <LookAtTV text={s.gains[v.you] ? `+${s.gains[v.you]}` : 'No luck there'} />;
    case 'mapReveal':
      return <LookAtTV text={s.points[v.you] ? `+${s.points[v.you]} in all` : 'A tough crowd to read'} />;
    case 'mapRate':
      return me.sent ? <Waiting text="Thanks! That stays between us." /> : <Rates ask={s.topic.ask} others={me.others} words={me.words} nm={nm} />;
    case 'mapAsk':
      if (me.picked) return <Waiting text={me.isMe ? 'Nicely done. Nobody knows.' : undefined} />;
      return (
        <div className="phone-task">
          <p className="phone-label">You are light {me.letter}</p>
          <h2 className="phone-q">{me.isMe ? `${s.ask.letter} is you! Tap anyone to blend in.` : `Who is ${s.ask.letter}?`}</h2>
          <p className="hint">{me.isMe ? 'You get what the others average, so it costs you nothing.' : `Worth ${me.worth}. The closer two lights are, ${s.topic.closer}.`}</p>
          <ChoiceList options={me.names.map((id: string) => ({ value: id, label: nm(id) }))} onPick={(value) => send('pick', { value })} disabled={busy} />
          <ErrorText error={error} />
        </div>
      );
    case 'mapTell':
      return <LookAtTV text={s.gains[v.you] ? `+${s.gains[v.you]}` : 'Not this time'} sub={s.ask.right === v.you ? 'That was you. You get the average.' : `It was ${nm(s.ask.right)}.`} />;
    case 'forgeWrite':
      return <Writer tasks={me.tasks} nm={nm} />;
    case 'forgeVote':
      if (!me.votes) return <LookAtTV text={s.card.target === v.you ? 'This one’s about you' : 'You knew it!'} sub={s.card.target === v.you ? 'Keep a straight face.' : 'You wrote exactly what they did, so you score too.'} />;
      if (me.picked !== null) return <Waiting />;
      return (
        <div className="phone-task">
          <p className="phone-label">Which one is really {nm(s.card.target)}?</p>
          <h2 className="phone-q">{s.card.text}</h2>
          <ChoiceList options={s.card.options.flatMap((o: any, i: number) => (i === me.own ? [] : [{ value: String(i), label: o.text }]))} onPick={(i) => send('pick', { i: Number(i) })} disabled={busy} />
          <ErrorText error={error} />
        </div>
      );
    case 'forgeReveal':
      return <LookAtTV text={s.gains[v.you] ? `+${s.gains[v.you]}` : 'Nothing this time'} />;
    case 'capSeal':
      if (s.who === v.you) return <LookAtTV text="Don’t say a word" sub={`They’re guessing your answer: ${s.text}`} />;
      if (me.mySeal) return <Waiting text={`Sealed: ${me.mySeal}`} />;
      return <Pick label={`What will ${nm(s.who)} say?`} s={s} send={send} busy={busy} error={error} />;
    case 'capAnswer':
      return s.who === v.you ? <Pick label="Say it out loud, then tap it" s={s} send={send} busy={busy} error={error} /> : <LookAtTV text={`Over to ${nm(s.who)}`} sub={me.mySeal ? `You sealed: ${me.mySeal}` : undefined} />;
    case 'capReveal':
      return <LookAtTV text={s.gains[v.you] ? `Called it! +${s.gains[v.you]}` : s.who === v.you ? 'You surprised them all' : 'Didn’t see that coming'} />;
    default:
      return <FinalePhone v={v} nm={nm} />;
  }
}
function Pick({ label, s, send, busy, error }: { label: string; s: any; send: (t: string, d: unknown) => Promise<boolean>; busy: boolean; error: string | null }) {
  return (
    <div className="phone-task">
      <p className="phone-label">{label}</p>
      <h2 className="phone-q">{s.text}</h2>
      <ChoiceList options={s.options.map((o: string) => ({ value: o, label: o }))} onPick={(value) => void send('pick', { value })} disabled={busy} />
      <ErrorText error={error} />
    </div>
  );
}

/** A name for every letter. Tap a letter, then a name; change your mind as often as you like. */
function Tagger({ letters, me, nm, hint }: { letters: string[]; me: any; nm: (id?: string) => string; hint: string }) {
  const [tags, setTags] = useState<Record<string, string>>(me.tags ?? {}), find = letters.filter((l) => l !== me.letter), [at, setAt] = useState<string | null>(find.find((l) => !tags[l]) ?? null);
  const put = (id: string) => {
    if (!at) return;
    const next = Object.fromEntries(Object.entries(tags).filter(([, x]) => x !== id));
    const undo = tags[at] === id;
    if (undo) delete next[at]; else next[at] = id;
    setTags(next);
    // Straight to the server without a wait between taps: every second counts here.
    void getNet().act('tag', { letter: at, id: undo ? null : id }).catch(() => {});
    if (navigator.vibrate) navigator.vibrate(12);
    if (!undo) setAt(find.find((l) => !next[l]) ?? at);
  };
  const where = (id: string) => Object.keys(tags).find((l) => tags[l] === id);
  return (
    <div className="phone-task wk-tagger">
      <p className="hint">{hint}</p>
      <div className="letters">{find.map((l) => <button key={l} className={`${at === l ? 'on' : ''} ${tags[l] ? 'set' : ''}`} onClick={() => setAt(l)}><b>{l}</b><small>{tags[l] ? nm(tags[l]) : '?'}</small></button>)}</div>
      <p className="phone-label">{at ? `Who is ${at}?` : 'Everyone has a name'}</p>
      <div className="names">{(me.names as string[]).map((id) => <button key={id} className={`${where(id) ? 'used' : ''} ${at && tags[at] === id ? 'on' : ''}`} disabled={!at} onClick={() => put(id)}>{nm(id)}{where(id) && <small>{where(id)}</small>}</button>)}</div>
    </div>
  );
}

function DayForm() {
  const { send, busy, error } = useSend(), [d, setD] = useState<Day>(typicalDay), set = (x: Partial<Day>) => setD((o) => ({ ...o, ...x }));
  const time = (label: string, key: 'wake' | 'bed' | 'from' | 'to', from: number) => {
    // Sliders start at a sensible hour and run all the way round the clock.
    const at = (d[key] - from + 24) % 24;
    return <label className="wk-time"><span>{label}</span><b>{clockText(d[key])}</b><input type="range" min={0} max={23.5} step={0.5} value={at} onChange={(e) => set({ [key]: (Number(e.target.value) + from) % 24 })} /></label>;
  };
  const chips = (list: { key: string; icon: string; label: string }[], on: (k: string) => boolean, tap: (k: string) => void) => <div className="wk-daychips">{list.map((x) => <button key={x.key} className={on(x.key) ? 'on' : ''} onClick={() => tap(x.key)}>{x.icon} {x.label}</button>)}</div>;
  const ready = d.morning && d.work && d.fun.length && d.wake !== d.bed;
  return (
    <div className="phone-task wk-day">
      <p className="phone-label">Your typical weekday</p>
      {time('Up at', 'wake', 4)}
      <h3>First thing</h3>
      {chips(MORNINGS, (k) => d.morning === k, (k) => set({ morning: k }))}
      <h3>The day job</h3>
      {chips(WORK, (k) => d.work === k, (k) => set({ work: k }))}
      {d.work && d.work !== 'none' && <>{time('From', 'from', 5)}{time('Until', 'to', 5)}</>}
      <h3>Free time: pick up to {MAX_FUN}</h3>
      {chips(FUN, (k) => d.fun.includes(k), (k) => set({ fun: d.fun.includes(k) ? d.fun.filter((x) => x !== k) : [...d.fun, k].slice(-MAX_FUN) }))}
      {time('Asleep by', 'bed', 18)}
      <button className="btn big" disabled={!ready || busy} onClick={() => void send('day', d)}>That’s my day</button>
      <ErrorText error={error} />
    </div>
  );
}

function Rates({ ask, others, words, nm }: { ask: string; others: string[]; words: string[]; nm: (id?: string) => string }) {
  const { send, busy, error } = useSend(), [r, setR] = useState<Record<string, number>>({});
  return (
    <div className="phone-task wk-rates">
      <p className="phone-label">{ask}</p>
      <p className="hint">It’s averaged with their answer. Nobody ever sees yours.</p>
      {others.map((id) => (
        <div key={id} role="radiogroup" aria-label={nm(id)}>
          <b>{nm(id)}</b>
          <div>{words.map((w, i) => <button key={w} role="radio" aria-checked={r[id] === i} className={r[id] === i ? 'on' : ''} onClick={() => setR({ ...r, [id]: i })}>{w}</button>)}</div>
        </div>
      ))}
      <button className="btn big" disabled={busy || others.some((id) => r[id] === undefined)} onClick={() => void send('rate', { rates: r })}>Done</button>
      <ErrorText error={error} />
    </div>
  );
}

function Writer({ tasks, nm }: { tasks: { i: number; real: boolean; text: string; who: string; sent: boolean }[]; nm: (id?: string) => string }) {
  const { send, busy, error } = useSend(), next = tasks.find((t) => !t.sent), n = tasks.filter((t) => t.sent).length;
  if (!next) return <Waiting text="All written" sub="Let’s see who falls for it." />;
  return (
    <div className="phone-task">
      <p className="phone-label">{n + 1} of {tasks.length}</p>
      <p className={`wk-honest ${next.real ? 'real' : 'fake'}`}>{next.real ? 'About you: tell the truth' : `Forge it: answer as ${nm(next.who)}`}</p>
      <h2 className="phone-q">{next.text}</h2>
      <TextEntry key={next.i} onSubmit={(text) => send('write', { i: next.i, text })} max={70} busy={busy} label="Send" placeholder={next.real ? 'Your real answer' : `What ${nm(next.who)} would say`} />
      <ErrorText error={error} />
    </div>
  );
}
