// Plotpourri in 3D on the TV: the writing room, the pop-up book that acts out a story as it is read, and the shelf to vote from.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerInfo, Snapshot } from '../../../shared/types';
import { countOne } from '../../../shared/text';
import { useNow } from '../../ui/common';
import { stageSet, type Tag } from '../../ui/StageSet';
import { BOOKS, coverPic, illustrate, placeOf } from './pictures';
import type { Reading, Shelved, Writing } from './three/book';

const kit = () => import('./three/book');
const Book = stageSet<Awaited<ReturnType<typeof kit>>, Reading>('pop-up book', kit, (k, el) => new k.PopUpBook(el));
const Room = stageSet<Awaited<ReturnType<typeof kit>>, Writing>('writing room', kit, (k, el) => new k.Desks(el, BOOKS));
const Rack = stageSet<Awaited<ReturnType<typeof kit>>, Shelved>('bookshelf', kit, (k, el) => new k.Shelf(el, BOOKS));
/** Whether the 3D versions can be drawn. */
export const useStorybook = Book.use;
export const useWritingRoom = Room.use;
export const useShelf = Rack.use;

const nameTag = (p: PlayerInfo, note = ''): Tag => ({ id: p.id, node: <div className="avatar-name" style={{ '--pc': p.color } as React.CSSProperties}>{note}{p.name}</div> });

/** The story on its page, with the book above it. Things in the story pop up at about the pace it is being read. */
export function StoryTime({ snap, v }: { snap: Snapshot; v: any }) {
  const title: string = v.story?.title ?? '', text: string = v.story?.text ?? '', team: string[] = v.story?.team ?? [];
  const bits = useMemo(() => illustrate(text), [text]), place = useMemo(() => placeOf(title, text), [title, text]);
  const now = useNow(200), page = useRef<HTMLParagraphElement>(null), calm = document.documentElement.classList.contains('calm');
  const total = snap.timer?.total ?? 1, left = snap.timer ? (snap.timer.remaining ?? snap.timer.endsAt - now) : 0;
  // The title is read first, and the clock leaves a little over at the end.
  const lead = 1200 + title.split(/\s+/).length * 330, at = Math.floor(((total - left - lead) / Math.max(1, total * 0.95 - lead)) * bits.length);
  // Never backwards, even if the clock is given more time.
  const [reached, setReached] = useState(-1);
  useEffect(() => setReached(-1), [v.idx]);
  useEffect(() => setReached((r) => Math.max(r, Math.min(bits.length - 1, at))), [at, bits]);
  const pics = bits.slice(0, reached + 1).flatMap((b) => b.pic ?? []);
  // A long story scrolls along with the reading.
  useEffect(() => {
    const el = page.current, word = el?.children[Math.max(0, reached)] as HTMLElement | undefined;
    if (el && word && el.scrollHeight > el.clientHeight) el.scrollTo({ top: word.offsetTop - el.clientHeight * 0.45, behavior: calm ? 'auto' : 'smooth' });
  }, [Math.floor(reached / 6)]);
  const players = snap.players.filter((p) => p.inGame).sort((a, b) => +team.includes(b.id) - +team.includes(a.id));
  return (
    <div className="ph-storytime">
      <Book.Stage cast height={text.length < 320 ? 52 : 42} state={{ id: `${v.round}|${v.idx}`, place, cover: BOOKS[(v.idx - 1) % BOOKS.length], pics, players }} tags={players.map((p) => nameTag(p, team.includes(p.id) ? '✍️ ' : ''))}>
        <span className="ph-chip">Story {v.idx} of {v.total}</span>
      </Book.Stage>
      <h1 className="ph-prompt">{title}</h1>
      {v.reader && <p className="ph-reader">🎤 {v.reader} is reading this one aloud</p>}
      <p className={`ph-page ${text.length > 700 ? 'long' : ''}`} ref={page}>
        {bits.map((b, i) => <span key={i} className={b.pic ? (i <= reached ? 'pic seen' : 'pic') : undefined}>{b.text}</span>)}
      </p>
    </div>
  );
}

export function WritingRoom({ snap, v }: { snap: Snapshot; v: any }) {
  const players = snap.players.filter((p) => p.inGame), teams = v.mode === 'teams' ? (v.teams ?? []) : undefined, stories: any[] = v.stories ?? [];
  const writers: string[] = teams ? teams.map((t: any) => t.turn) : (v.writers ?? []), done: string[] = teams ? [] : (v.done ?? []);
  const words = stories.length ? Math.round(stories.reduce((n, s) => n + s.words, 0) / stories.length) : 0;
  return (
    <Room.Stage cast height={36} tags={players.map((p) => nameTag(p, done.includes(p.id) ? '✓ ' : teams && writers.includes(p.id) ? '✍️ ' : ''))}
      state={{ players, writers, done, teams: teams?.map((t: any) => ({ team: t.team, words: t.words })), turn: v.turn ?? 0, words }} />
  );
}

export function StoryShelf({ v }: { v: any }) {
  const books = (v.stories ?? []).map((s: any) => ({ id: s.id, title: s.title, words: s.words, pic: coverPic(v.mode === 'teams' ? v.prompt : s.title) }));
  return <Rack.Stage height={46} state={{ books }} tags={books.map((b: any) => ({ id: b.id, node: <span className="ph-shelf-tag">{countOne(`${b.words} words`)}</span> }))} />;
}
