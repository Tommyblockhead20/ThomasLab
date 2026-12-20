import { useState } from 'react';
import { blueprint } from '../../../shared/factory/work';

export function Tool({
  job,
  round,
  onCommit,
  onClose,
  open,
}: {
  job: { key: string; label: string };
  round: number;
  onCommit: (s: string) => void;
  onClose: () => void;
  open: boolean;
}) {
  const pattern = blueprint(job.key, round)!;
  const [picked, set] = useState<number[]>([]);
  const [stroke, slide] = useState(0);
  const [back, reverse] = useState(false);
  const [angle, turn] = useState(1);
  const saw = pattern.size === 5,
    press = pattern.size === 6 && !pattern.ordered;
  if (pattern.size === 6 && pattern.ordered) {
    const degrees = (n: number) => (n - 1) * 30;
    return (
      <section className="tw-tool">
        <strong>{job.label} · Bend the strip</strong>
        <div className="tw-angles">
          {pattern.marks.map((n, i) => (
            <span key={i}>
              {degrees(n)}°<b>{picked[i] ? degrees(picked[i]) + '°' : '—'}</b>
            </span>
          ))}
        </div>
        <svg viewBox="0 0 260 112" className="tw-former">
          <path d="M10 92H126" stroke="#a7bdce" strokeWidth="12" />
          <g transform={`rotate(${-degrees(angle)} 126 92)`}>
            <path d="M126 92H212" stroke="#ffc44a" strokeWidth="12" />
            <circle cx="208" cy="92" r="11" fill="#fa744d" />
          </g>
          <circle cx="126" cy="92" r="13" fill="#d9f3ff" />
        </svg>
        <input
          aria-label="Bend angle"
          type="range"
          min="1"
          max="6"
          value={angle}
          onChange={(e) => turn(+e.target.value)}
        />
        <button onClick={() => set([...picked, angle])} disabled={picked.length === 3}>
          Bend {degrees(angle)}°
        </button>
        <div className="tw-control">
          <button onClick={picked.length ? () => set(picked.slice(0, -1)) : onClose}>
            {picked.length ? 'Undo' : 'Back'}
          </button>
          <button disabled={!open || picked.length !== 3} onClick={() => onCommit(picked.join(''))}>
            Release
          </button>
        </div>
      </section>
    );
  }
  if (pattern.size === 3) {
    const profile = [0, 1, 2].map((i) => picked[i] ?? 0);
    return (
      <section className="tw-tool">
        <strong>{job.label} · Match the wood profile</strong>
        <div className="tw-profile">
          {pattern.marks.map((n, i) => (
            <span key={i} style={{ height: 14 * n }}>
              {n}
            </span>
          ))}
        </div>
        <div className="tw-profile">
          {profile.map((n, i) => (
            <button
              key={i}
              aria-label={`Section ${i + 1}, width ${n}`}
              onClick={() => set(profile.map((v, j) => (i === j ? (v % 3) + 1 : v)))}
            >
              <span style={{ height: n ? 14 * n : 18 }}>{n || '+'}</span>
            </button>
          ))}
        </div>
        <small>Tap each section to change its width. Wrong profile costs one trip.</small>
        <div className="tw-control">
          <button onClick={onClose}>Back</button>
          <button disabled={!open || profile.includes(0)} onClick={() => onCommit(profile.join(''))}>
            {pattern.verb}
          </button>
        </div>
      </section>
    );
  }
  const cells = Array.from({ length: pattern.size }, (_, i) => i + 1);
  return (
    <section className="tw-tool">
      <strong>
        {job.label} · {pattern.title}
      </strong>
      <div className={'tw-jig jig-' + pattern.size}>
        {cells.map((n) => (
          <span key={n} className={pattern.marks.includes(n) ? 'mark' : ''}>
            {pattern.marks.includes(n) ? (pattern.ordered ? pattern.marks.indexOf(n) + 1 : '●') : '·'}
          </span>
        ))}
      </div>
      <div className={'tw-jig jig-' + pattern.size}>
        {cells.map((n) => (
          <button
            key={n}
            aria-label={'Position ' + n}
            aria-pressed={picked.includes(n)}
            onClick={() => {
              slide(0);
              reverse(false);
              set((prev) =>
                prev.includes(n)
                  ? prev.filter((v) => v !== n)
                  : prev.length < pattern.marks.length
                    ? [...prev, n]
                    : prev,
              );
            }}
          >
            {picked.includes(n) ? (pattern.ordered ? picked.indexOf(n) + 1 : '●') : '○'}
          </button>
        ))}
      </div>
      {(saw || press) && (
        <label>
          {saw ? (back ? 'Pull the saw back' : 'Push the saw forward') : 'Pull the press lever'}
          <input
            type="range"
            min="0"
            max="100"
            value={stroke}
            disabled={picked.length !== pattern.marks.length}
            onChange={(e) => {
              const n = +e.target.value;
              slide(n);
              if (n >= 94) reverse(true);
            }}
          />
        </label>
      )}
      <div className="tw-control">
        <button onClick={onClose}>Back</button>
        <button
          disabled={
            !open ||
            picked.length !== pattern.marks.length ||
            (saw && (!back || stroke > 6)) ||
            (press && stroke < 94)
          }
          onClick={() => onCommit(picked.join(''))}
        >
          {pattern.verb}
        </button>
      </div>
    </section>
  );
}
