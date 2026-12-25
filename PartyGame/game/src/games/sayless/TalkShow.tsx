// The Say Less studio along the bottom of the TV: who is at the desk, who is on the sofa, and what they just blurted out.
import { useRef } from 'react';
import type { Snapshot } from '../../../shared/types';
import type { Mood } from '../../ui/character-models';
import { useNow } from '../../ui/common';
import { stageSet, type Tag } from '../../ui/StageSet';
import type { ShowState } from './three/talkshow';

const kit = () => import('./three/talkshow');
const Studio = stageSet<Awaited<ReturnType<typeof kit>>, ShowState>('talk show', kit, (k, el) => new k.TalkShow(el));
/** Whether the studio can be drawn. */
export const useTalkShow = Studio.use;

/** How long a guess hangs over someone's head. */
const HANG = 4500;

export function TalkShowStage({ snap, v, height, pot }: { snap: Snapshot; v: any; height: number; /** 0 to 1. */ pot: number }) {
  const now = useNow(300), heard = useRef(new Map<number, number>());
  // In teams, each side sits together.
  const side = (id: string) => ((v.sides ?? []) as string[][]).findIndex((x) => x.includes(id));
  const players = snap.players.filter((p) => p.inGame).sort((a, b) => side(a.id) - side(b.id)), has = (id: string) => players.some((p) => p.id === id);
  const hot = String(v.phase).startsWith('hot'), over = v.phase === 'reveal' || v.phase === 'hotreveal';
  const talkers = ((v.talkers ?? []) as string[]).filter(has), solved = ((v.solved ?? []) as string[]).filter(has), seats = ((v.seats ?? []) as string[]).filter(has), desks = (v.desks ?? []) as any[];
  const mood: Record<string, Mood> = {};
  for (const { id } of players) {
    const mine = desks.find((d) => d.id === id);
    mood[id] = v.phase === 'intro' ? 'wave'
      : hot ? (seats.includes(id) ? (over ? (desks.some((d) => d.solved) ? 'dance' : 'sad') : v.phase === 'hot' ? 'think' : 'shock') : mine?.solved ? 'cheer' : over ? 'sad' : v.phase === 'hot' ? 'wave' : mine?.ready ? 'clap' : 'think')
      : over ? (talkers.includes(id) ? (solved.length ? 'cheer' : 'sad') : solved.includes(id) ? 'clap' : 'sad')
      : talkers.includes(id) ? (v.phase === 'pick' || v.drafts?.length ? 'think' : 'wave')
      : solved.includes(id) ? 'clap' : v.phase === 'talk' ? 'think' : 'idle';
  }
  const state: ShowState = { id: `${v.phase}|${v.turn}`, mode: hot ? 'hot' : v.phase === 'intro' ? 'lobby' : 'talk', players, talkers, helpers: solved, seats, pot, mood, party: over && (hot ? desks.length > 0 && desks.every((d) => d.solved) : solved.length > 0 && (v.firstWins || solved.length === v.guesserCount)) };
  // Only what was said just now; anything older is in the list.
  const tags: Tag[] = players.map((p) => ({ id: p.id, node: <div className={`avatar-name ${side(p.id) >= 0 ? `sl-side${side(p.id)}` : ''}`} style={{ '--pc': p.color } as React.CSSProperties}>{solved.includes(p.id) && !hot ? '✓ ' : ''}{p.name}</div> }));
  if (!over) {
    const last = new Map<string, any>();
    for (const g of (v.guesses ?? []) as any[]) { if (!heard.current.has(g.gid)) heard.current.set(g.gid, now); last.set(g.by, g); }
    for (const [by, g] of last) if (now - heard.current.get(g.gid)! < HANG && has(by) && !solved.includes(by)) tags.push({ id: `up:${by}`, node: <div key={g.gid} className={`sl-pop ${g.warm ? 'warm' : ''}`}>{g.text}?</div> });
  }
  return <Studio.Stage cast state={state} height={height} tags={tags} />;
}
