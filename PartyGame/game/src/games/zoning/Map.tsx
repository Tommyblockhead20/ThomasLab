// Shared town map and building card for Zoning Out v4 (TV and phone). v3 is in backups/2026-12-14-tuning/zoning-v3c/.
import type { ReactNode } from 'react';
import { BUILDING_BY_ID, MOD_BY_ID, RULE_ICON, RULE_LABEL, effects, payShort, payText, type Cell } from '../../../shared/zoning-rules';
import type { PlayerInfo } from '../../../shared/types';

export type ViewCell = Cell & { income?: number; claim?: string; claimCard?: string; locked?: boolean };
export interface MapProps {
  board: { w: number; h: number; round?: number; cells: ViewCell[] };
  get: (id: string) => PlayerInfo | undefined;
  round?: number;
  /** Cells to highlight as legal; every other free plot is dimmed. Can include your own buildings (upgrades). */
  legal?: Set<number>;
  /** Selected cell. */
  pick?: number | null;
  /** Extra classes per cell (e.g. 'hit-up', 'hit-down'). */
  mark?: Record<number, string>;
  /** Called plots you could challenge for (shown with a ⚔ outline). */
  fight?: Set<number>;
  /** Extra content per cell. */
  overlay?: (i: number) => ReactNode;
  onTap?: (i: number) => void;
  small?: boolean;
  lively?: boolean;
}
const CARS = ['🚗', '🚕', '🚙', '🚌', '🚚'];

export function CityMap({ board, get, round, legal, fight, pick, mark = {}, overlay, onTap, small, lively }: MapProps) {
  return (
    <div className={`zo-map v3 ${small ? 'small' : ''} ${lively ? 'lively' : ''}`} style={{ gridTemplateColumns: `repeat(${board.w}, 1fr)` }}>
      {board.cells.map((c, i) => {
        const owner = c.owner ? get(c.owner) : undefined;
        const claimer = c.claim ? get(c.claim) : undefined;
        const d = c.card ? BUILDING_BY_ID[c.card] : undefined;
        const toll = c.kind === 'road' && !!d;
        const fresh = round != null && c.built === round;
        const off = c.off != null && c.off === board.round;
        const tappable = !!onTap && (!legal || legal.has(i) || !!fight?.has(i));
        const cls = [
          'zo-cell',
          c.kind,
          toll ? 'toll' : '',
          c.lot ? `lot-${c.lot}` : '',
          c.dir ? `dir-${c.dir}` : '',
          fresh ? 'fresh' : '',
          legal ? (legal.has(i) ? 'legal' : fight?.has(i) ? 'fight' : c.kind === 'plot' ? 'illegal' : '') : '',
          c.kind === 'building' && !c.owner ? 'landmark' : '',
          c.claim ? 'claimed' : '',
          c.locked ? 'locked' : '',
          pick === i ? 'picked' : '',
          d?.aura ? (d.aura > 0 ? 'aura-up' : 'aura-down') : '',
          off ? 'off' : '',
          mark[i] ?? '',
          tappable ? 'tappable' : '',
        ].join(' ');
        const car = lively && !toll && (c.dir === 'h' || c.dir === 'v') && (i * 7) % 4 === 0 ? CARS[(i * 5) % CARS.length] : null;
        return (
          <div
            key={i}
            className={cls}
            style={owner ? ({ ['--own' as string]: owner.color } as any) : claimer ? ({ ['--own' as string]: claimer.color } as any) : undefined}
            title={d ? `${d.name}${owner ? ' · ' + owner.name : ' (landmark)'}` : c.claimCard ? `${BUILDING_BY_ID[c.claimCard]?.name} · called by ${claimer?.name}` : c.lot}
            onClick={tappable ? () => onTap!(i) : undefined}
          >
            {c.kind === 'trees' && <span className="zo-icon">🌲</span>}
            {c.kind === 'water' && <span className="zo-icon zo-duck">🦆</span>}
            {claimer && c.claimCard && <span className="zo-icon zo-called">{BUILDING_BY_ID[c.claimCard]?.icon}</span>}
            {claimer && <span className="zo-claim">{c.locked ? '🔒' : '🚧'}</span>}
            {d && !(claimer && c.kind === 'plot') && <span className={`zo-icon ${toll ? 'zo-toll' : ''}`}>{d.icon}</span>}
            {car && <span className={`zo-car ${c.dir}`} style={{ animationDelay: `${-((i * 13) % 40) / 10}s` }}>{car}</span>}
            {d && c.income != null && <span className="zo-inc">${c.income}</span>}
            {off && <span className="zo-off">💤</span>}
            {d?.aura ? <span className={`zo-aura ${d.aura > 0 ? 'up' : 'down'}`}>{d.aura > 0 ? '+' : '−'}{Math.abs(d.aura)}</span> : null}
            {overlay?.(i)}
          </div>
        );
      })}
    </div>
  );
}

/** A building card: icon, income, where it can go, and what it does to neighbors. Specials show what they do. */
export function BuildingCard({ id, on, onClick, compact, disabled }: { id: string; on?: boolean; onClick?: () => void; compact?: boolean; disabled?: boolean }) {
  const d = BUILDING_BY_ID[id];
  if (!d) return null;
  const Tag = onClick ? 'button' : 'div';
  const special = d.tier === 'special';
  return (
    <Tag className={`zo-card v3 ${on ? 'on' : ''} ${compact ? 'compact' : ''} ${special ? 'special' : ''}`} onClick={onClick} disabled={disabled}>
      <span className="zo-card-icon">{d.icon}</span>
      <span className="zo-card-body">
        <b>
          {special && '⭐ '}
          {d.name}
        </b>
        <span className="zo-chips">
          {!d.road && <span className="zo-chip-money">{payText(d)} /round</span>}
          <span className="zo-chip-rule">
            {RULE_ICON[d.rule]} {RULE_LABEL[d.rule]}
          </span>
          {effects(d).map((e) => (
            <span key={e.text} className={`zo-chip-eff ${e.good ? 'up' : 'down'}`}>
              {e.text}
            </span>
          ))}
          {d.upgrade && <span className="zo-chip-up">⬆ Play on your own {d.icon} to upgrade</span>}
        </span>
        {special && d.about && <span className="zo-about">{d.about}</span>}
      </span>
    </Tag>
  );
}

/** One-line guide row used on the TV. */
export function GuideRow({ id }: { id: string }) {
  const d = BUILDING_BY_ID[id];
  const eff = effects(d);
  return (
    <div className="zo-guide-row">
      <span className="zo-guide-icon">{d.icon}</span>
      <b>{payShort(d)}</b>
      <span title={RULE_LABEL[d.rule]}>{RULE_ICON[d.rule]}</span>
      <span className="zo-guide-eff">
        {eff.length ? eff.map((e) => <span key={e.text} className={e.good ? 'up' : 'down'}>{e.text}</span>) : <span className="none">—</span>}
        {d.upgrade && <span className="upg">⬆{BUILDING_BY_ID[d.upgrade].icon}</span>}
      </span>
    </div>
  );
}

/** Laws and headlines in force this round. */
export function ModList({ mods }: { mods?: string[] }) {
  if (!mods?.length) return null;
  return (
    <div className="zo-mods">
      {mods.map((m) => (
        <div key={m} className="zo-mod">
          <span className="zo-mod-icon">{MOD_BY_ID[m]?.icon}</span>
          <span>
            <b>{MOD_BY_ID[m]?.name}</b> {MOD_BY_ID[m]?.text}
          </span>
        </div>
      ))}
    </div>
  );
}
