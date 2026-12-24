import { useRef } from 'react';

/** A chunky slider made for thumbs. Horizontal by default; `down` and `up` stand it on end and say which way is more. */
export function Lever({ label, value, min = 0, max = 100, dir = 'right', disabled, grip, onChange }: { label: string; value: number; min?: number; max?: number; dir?: 'right' | 'down' | 'up'; disabled?: boolean; grip?: string; onChange: (n: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const share = (value - min) / (max - min);
  const set = (n: number) => {
    const next = Math.max(min, Math.min(max, Math.round(n)));
    if (next !== value) onChange(next);
  };
  const move = (e: React.PointerEvent) => {
    const r = track.current!.getBoundingClientRect();
    const knob = 60;
    const along = dir === 'right' ? (e.clientX - r.left - knob / 2) / (r.width - knob) : (e.clientY - r.top - knob / 2) / (r.height - knob);
    set(min + (dir === 'up' ? 1 - along : along) * (max - min));
  };
  return (
    <div
      ref={track}
      className={`tw-lever is-${dir}`}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={label}
      aria-orientation={dir === 'right' ? 'horizontal' : 'vertical'}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-disabled={disabled}
      style={{ '--at': dir === 'up' ? 1 - share : share } as React.CSSProperties}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => !disabled && e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
      onKeyDown={(e) => {
        const step = Math.max(1, (max - min) / 20);
        const by = { ArrowRight: step, ArrowLeft: -step, ArrowUp: dir === 'down' ? -step : step, ArrowDown: dir === 'down' ? step : -step, Home: min - max, End: max - min }[e.key];
        if (by === undefined || disabled) return;
        e.preventDefault();
        set(value + by);
      }}
    >
      <i>{grip}</i>
    </div>
  );
}
