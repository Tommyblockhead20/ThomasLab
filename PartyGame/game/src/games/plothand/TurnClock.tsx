// Counts down to a team turn passing on by itself. Used by the TV's team cards and by the phone.
import type { ReactNode } from 'react';
import { useNow } from '../../ui/common';

/** From here on it turns red. The server ticks the writer's phone at the same moment (TURN_WARNING). */
export const HURRY_MS = 10_000;

export function TurnClock({ ends, total, label, className = '' }: { ends?: number; total?: number; label?: ReactNode; className?: string }) {
  const now = useNow(200), left = ends === undefined ? null : Math.max(0, ends - now);
  return (
    <div className={`ph-clock ${className} ${left !== null && left <= HURRY_MS ? 'hurry' : ''}`}>
      {left !== null && <i style={{ width: `${Math.min(100, (100 * left) / (total || 30_000))}%` }} />}
      <span>{label}</span>
      {left !== null && <b>{Math.ceil(left / 1000)}s</b>}
    </div>
  );
}
