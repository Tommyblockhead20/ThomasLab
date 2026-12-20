import { useState } from 'react';
import { direction, sets, recipes } from '../../../shared/factory/sim';
import { blueprint } from '../../../shared/factory/work';
import type { FactoryView } from '../../../server/games/factory';
import { getNet } from '../../net';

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
export function Refit({ v, lag }: { v: FactoryView; lag: number }) {
  const f = v.floors[0];
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function choose(key: string) {
    setBusy(true);
    setError('');
    try {
      await new Promise((done) => setTimeout(done, lag));
      await getNet().act('factory:refit', { match: v.match, key });
      await new Promise((done) => setTimeout(done, lag));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="tw-tool">
      <strong>{sets[v.phase === 'break' ? v.round : f.set].name} · Arrange your lines</strong>
      <div className="tw-layout-map">
        {(f.swapped ? [1, 0] : [0, 1]).map((i) => (
          <div key={i}>
            <b>
              {i ? 'B' : 'A'} {direction(f, i) > 0 ? '→' : '←'}
            </b>
            <small>{recipes[f.bays[i].product].label}</small>
          </div>
        ))}
      </div>
      {v.refit[0] && (
        <>
          <small>Place the assembly lines, left to right</small>
          <div className="tw-control">
            <button disabled={busy} aria-pressed={!f.swapped} onClick={() => choose('normal')}>
              A · B
            </button>
            <button disabled={busy} aria-pressed={f.swapped} onClick={() => choose('swap')}>
              B · A
            </button>
          </div>
        </>
      )}
      {v.refit.map(
        (can, i) =>
          can && (
            <div className="tw-control" key={i}>
              {[false, true].map((out) => (
                <button
                  key={String(out)}
                  disabled={busy}
                  aria-pressed={f.reversed[i] === out}
                  onClick={() => choose((i ? 'B' : 'A') + (out ? ':out' : ':in'))}
                >
                  {i ? 'B' : 'A'} · {out ? 'To wall' : 'To ship'} {((i === 0) !== f.swapped) !== out ? '→' : '←'}
                </button>
              ))}
            </div>
          ),
      )}
      {v.refit[1] && (
        <div className="tw-control">
          <button disabled={busy} aria-pressed={f.rackLeft} onClick={() => choose('rackLeft')}>
            Rack by saw
          </button>
          <button disabled={busy} aria-pressed={!f.rackLeft} onClick={() => choose('rackRight')}>
            Rack by press
          </button>
        </div>
      )}
      {v.phase === 'break' && v.refit[1] && (
        <>
          <small>Move the power driver to skip one assembly cycle</small>
          <div className="tw-control">
            {['A', 'B'].map((key, i) => (
              <button key={key} disabled={busy} aria-pressed={f.driver === i} onClick={() => choose(key)}>
                Bay {key}
              </button>
            ))}
          </div>
        </>
      )}
      <small>
        {error || (busy ? 'Moving…' : 'Rotate 180° to reverse a belt. Load at the tail, collect at the arrow.')}
      </small>
    </div>
  );
}
