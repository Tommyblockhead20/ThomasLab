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
            onClick={() =>
              set((prev) =>
                prev.includes(n)
                  ? prev.filter((v) => v !== n)
                  : prev.length < pattern.marks.length
                    ? [...prev, n]
                    : prev,
              )
            }
          >
            {picked.includes(n) ? (pattern.ordered ? picked.indexOf(n) + 1 : '●') : '○'}
          </button>
        ))}
      </div>
      <small>Copy the top pattern. Tap again to undo. Wrong pattern costs one trip.</small>
      <div className="tw-control">
        <button onClick={onClose}>Back</button>
        <button disabled={!open || picked.length !== pattern.marks.length} onClick={() => onCommit(picked.join(''))}>
          {pattern.verb}
        </button>
      </div>
    </section>
  );
}
