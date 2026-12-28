import { useState } from 'react';
import { blueprint } from '../../../shared/factory/work';
import { Lever } from './Lever';

export function Tool({
  job,
  round,
  onCommit,
  steps,
  onClose,
  open,
}: {
  job: { key: string; label: string };
  round: number;
  onCommit: (s: string) => void;
  onClose: () => void;
  open: boolean;
  steps: number;
}) {
  const pattern = blueprint(job.key, round, steps)!;
  const [picked, set] = useState<number[]>(() => ('given' in pattern ? pattern.marks.slice(0, pattern.given) : []));
  const [stroke, slide] = useState(0);
  const [back, reverse] = useState(false);
  const [angle, turn] = useState(1);
  const saw = pattern.size === 5,
    press = 'lever' in pattern && pattern.lever;
  if ('bender' in pattern && pattern.bender) {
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
        <div className="tw-with-lever">
        <svg viewBox="0 0 260 112" className="tw-former">
          <path d="M10 92H126" stroke="#a7bdce" strokeWidth="12" />
          <g transform={`rotate(${-degrees(angle)} 126 92)`}>
            <path d="M126 92H212" stroke="#ffc44a" strokeWidth="12" />
            <circle cx="208" cy="92" r="11" fill="#fa744d" />
          </g>
          <circle cx="126" cy="92" r="13" fill="#d9f3ff" />
        </svg>
          <Lever label="Bend angle" dir="up" min={1} max={6} value={angle} onChange={turn} grip={degrees(angle) + '°'} />
        </div>
        <button onClick={() => set([...picked, angle])} disabled={picked.length >= pattern.marks.length}>
          Bend {degrees(angle)}°
        </button>
        <div className="tw-control">
          <button onClick={picked.length ? () => set(picked.slice(0, -1)) : onClose}>
            {picked.length ? 'Undo' : 'Back'}
          </button>
          <button disabled={!open || picked.length !== pattern.marks.length} onClick={() => onCommit(picked.join(''))}>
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
              disabled={'given' in pattern && i < pattern.given!}
              aria-label={`Section ${i + 1}, width ${n}`}
              onClick={() => set(profile.map((v, j) => (i === j ? (v % 3) + 1 : v)))}
            >
              <span style={{ height: n ? 14 * n : 18 }}>{n || '+'}</span>
            </button>
          ))}
        </div>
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
      <div className={press ? 'tw-with-lever' : undefined}>
      <div className="tw-jigs">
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
      </div>
      {press && (
        <Lever
          label={job.key.includes('Molder') ? 'Pull the mold lever down' : 'Pull the press lever down'}
          dir="down"
          value={stroke}
          disabled={picked.length !== pattern.marks.length}
          onChange={slide}
          grip="PULL"
        />
      )}
      </div>
      {saw && (
        <div>
          <small>{picked.length !== pattern.marks.length ? '' : back ? '← Pull the saw back' : 'Push the saw forward →'}</small>
          <Lever
            label={back ? 'Pull the saw back' : 'Push the saw forward'}
            value={stroke}
            disabled={picked.length !== pattern.marks.length}
            onChange={(n) => {
              slide(n);
              if (n >= 94) reverse(true);
            }}
            grip="SAW"
          />
        </div>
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
