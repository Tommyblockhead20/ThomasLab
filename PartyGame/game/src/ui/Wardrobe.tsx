// Lobby dressing room on the phone: pick an animal and what it wears. Locked items say which achievement unlocks them.
import { useEffect, useRef, useState } from 'react';
import { ACHIEVEMENT_BY_ID, achievementText } from '../../shared/achievements';
import { cleanLook, COSMETIC_BY_ID, COSMETIC_SLOTS, COSMETICS, tierOf, type CosmeticDef, type CosmeticSlot } from '../../shared/cosmetics';
import { AVATARS, GAME_BY_ID } from '../../shared/games';
import type { PlayerInfo, Snapshot } from '../../shared/types';
import { getNet } from '../net';
import { Character, useCharacterPic } from './character';
import { ErrorText } from './common';
import { localAchievements } from './GameStats';

/** Guests' outfits are kept on their own phone, like their achievements. */
const LOOK_KEY = 'party-look';
function savedLook(): string[] {
  try {
    return cleanLook(JSON.parse(localStorage.getItem(LOOK_KEY) || '[]'), localAchievements());
  } catch {
    return [];
  }
}
/** Puts a guest's saved outfit back on when they join. */
export function useSavedLook(snap: Snapshot) {
  const sent = useRef(false);
  const guest = !snap.account;
  useEffect(() => {
    if (sent.current || !guest || snap.you?.look?.length) return;
    sent.current = true;
    const look = savedLook();
    if (look.length) void getNet().act('look', { look }).catch(() => {});
  }, [guest]);
}

type Tab = 'animal' | CosmeticSlot;

export function Wardrobe({ snap, onClose }: { snap: Snapshot; onClose: () => void }) {
  const you = snap.you!;
  const [tab, setTab] = useState<Tab>('animal');
  const [err, setErr] = useState<string | null>(null);
  const [about, setAbout] = useState<CosmeticDef | null>(null);
  const has: Record<string, unknown> = snap.account?.achievements ?? localAchievements();
  const open = (c: CosmeticDef) => !c.need || !!has[c.need];
  const look = you.look ?? [];
  const taken = new Set(snap.players.filter((p) => p.id !== you.id).map((p) => p.avatar));
  const act = (type: string, data: unknown) => getNet().act(type, data).then(() => setErr(null)).catch((e) => setErr((e as Error).message));
  const wear = (c: CosmeticDef) => {
    setAbout(c.need ? c : null);
    if (!open(c)) return;
    // Tapping what you have on takes it off; anything else replaces what was in that spot.
    const next = look.includes(c.id) ? look.filter((x) => x !== c.id) : [...look.filter((x) => COSMETIC_BY_ID[x]?.slot !== c.slot), c.id];
    if (!snap.account) localStorage.setItem(LOOK_KEY, JSON.stringify(next));
    void act('look', { look: next });
  };
  const items = COSMETICS.filter((c) => c.slot === tab).sort((a, b) => Number(open(b)) - Number(open(a)) || tierOf(a) - tierOf(b));
  const need = about?.need ? ACHIEVEMENT_BY_ID[about.need] : null;
  return (
    <section className="wardrobe">
      <div className="wd-stage">
        <Character p={you} size={190} spin mood="idle" />
        <button className="btn small" onClick={onClose}>Done</button>
        <small>{COSMETICS.filter(open).length} of {COSMETICS.length} items unlocked</small>
      </div>
      <div className="wd-tabs" role="tablist">
        {[{ id: 'animal' as Tab, name: 'Animal' }, ...COSMETIC_SLOTS].map((s) => (
          <button key={s.id} role="tab" aria-selected={tab === s.id} className={`mode-chip ${tab === s.id ? 'on' : ''}`} onClick={() => (setTab(s.id), setAbout(null))}>
            {s.name}
          </button>
        ))}
      </div>
      <ErrorText error={err} />
      {need && (
        <p className="wd-need" role="status">
          <b>{about!.name}</b> {open(about!) ? 'came from' : 'unlocks with'} <b>{need.title}</b>
          {need.game !== 'pack' && ` in ${GAME_BY_ID[need.game].title}`}: {achievementText(need, open(about!))}
        </p>
      )}
      <div className="wd-grid">
        {tab === 'animal'
          ? AVATARS.map((a) => (
              <button key={a} className={`wd-item ${a === you.avatar ? 'on' : ''}`} disabled={taken.has(a)} aria-label={`Animal ${a}`} onClick={() => act('avatar', { avatar: a })}>
                <Pic p={{ ...you, avatar: a, look: [] }} />
              </button>
            ))
          : items.map((c) => (
              <button key={c.id} className={`wd-item tier${tierOf(c)} ${look.includes(c.id) ? 'on' : ''} ${open(c) ? '' : 'locked'}`} aria-pressed={look.includes(c.id)} onClick={() => wear(c)}>
                <Pic p={{ ...you, look: [c.id] }} />
                <span>{c.name}</span>
                {!open(c) && <em aria-label="Locked">🔒</em>}
              </button>
            ))}
      </div>
    </section>
  );
}

function Pic({ p }: { p: PlayerInfo }) {
  const src = useCharacterPic(p);
  return src ? <img src={src} alt="" /> : <i>{p.avatar}</i>;
}
