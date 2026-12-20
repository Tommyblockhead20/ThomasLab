// Chain of Custody phone controller.
import { useState } from 'react';
import { ChoiceList, ErrorText, LookAtTV, TextEntry, Waiting, usePlayers, useSend } from '../../ui/common';
import { DrawingPad, DrawingView } from '../../ui/drawing';
import type { GameViewProps } from '../index';
import { SuspectCard } from './Screen';

export function ChainPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const { send, busy, error } = useSend();
  const evil = v.role && v.role !== 'detective';

  switch (v.phase) {
    case 'roles':
      return (
        <div className="phone-task">
          <RoleCard v={v} get={get} open />
          {v.ready ? <p className="hint">Ready. Waiting for the others…</p> : <button className="btn" onClick={() => send('ready')} disabled={busy}>Got it</button>}
          <ErrorText error={error} />
        </div>
      );
    case 'link': {
      if (!v.kind) return <LookAtTV text="Sit this one out." />;
      if (v.done) return <Waiting text="Passed along!" sub={<RoleCard v={v} get={get} />} />;
      const input = v.input ?? {};
      const shown =
        input.kind === 'draw' ? (
          <DrawingView id={input.pad} className="cc-phone-view" />
        ) : (
          <p className="cc-handed">
            {input.kind === 'clue' ? (input.lost ? 'The chain went cold. The original note says: ' : 'Your clue: ') : 'You were handed: '}
            <b>“{input.text}”</b>
          </p>
        );
      if (v.kind === 'draw')
        return (
          <div className="phone-task">
            {input.kind === 'draw' && <p className="phone-label">You were handed this drawing</p>}
            {shown}
            <DrawingPad padId={v.pad} inkMax={null} fill prompt={evil ? 'Draw it, or bend it a little.' : 'Draw it. No letters or numbers.'} onDone={() => send('draw')} doneLabel="Pass it on" />
            <ErrorText error={error} />
            <RoleCard v={v} get={get} />
          </div>
        );
      return (
        <div className="phone-task">
          {input.kind === 'draw' && <p className="phone-label">You were handed this drawing</p>}
          {shown}
          <p className="phone-label">Describe it in a few words</p>
          <TextEntry onSubmit={(t) => send('write', { text: t })} placeholder="Someone wearing…" max={80} busy={busy} label="Pass it on" />
          <ErrorText error={error} />
          <RoleCard v={v} get={get} />
        </div>
      );
    }
    case 'accuse':
      if (v.voted !== null && v.voted !== undefined) return <Waiting text={`You accused ${v.suspects[v.voted]?.name}.`} sub="No talking until the reveal." />;
      return (
        <div className="phone-task">
          <p className="phone-label">Who is the {v.villain}? Silently.</p>
          <ChoiceList
            options={v.suspects.map((s: any) => ({
              value: String(s.i),
              label: s.name,
              sub: s.attrs.map((a: any) => a.emoji).join(' '),
            }))}
            onPick={(i) => send('accuse', { suspect: Number(i) })}
            disabled={busy}
          />
          <ErrorText error={error} />
          <RoleCard v={v} get={get} />
        </div>
      );
    case 'hunt':
    case 'runoff':
      if (v.voted) return <Waiting text="Vote locked." sub={`You picked ${v.voted.map((id: string) => get(id)?.name).join(', ')}.`} />;
      if (v.phase === 'runoff' && !v.canVote) return <LookAtTV text="You're in the runoff." sub="The others decide." />;
      return <MultiPick key={v.phase} v={v} get={get} busy={busy} error={error} onSubmit={(players) => send(v.phase, { players })} />;
    case 'verdict': {
      const won = v.winner === v.mine;
      return <LookAtTV text={won ? 'Your team wins!' : 'Your team loses.'} sub={v.mine === 'evil' ? 'You were on the evil team.' : 'You were on the good team.'} />;
    }
    case 'review':
    case 'debate':
      return <LookAtTV text={v.phase === 'debate' ? 'Talk it out!' : 'Watch the chains.'} sub={<RoleCard v={v} get={get} />} />;
    default:
      return <LookAtTV sub={v.role ? <RoleCard v={v} get={get} /> : undefined} />;
  }
}

/** The secret role card. Collapsed by default after the roles phase so nobody reads it over a shoulder. */
function RoleCard({ v, get, open = false }: { v: any; get: ReturnType<typeof usePlayers>; open?: boolean }) {
  const [show, setShow] = useState(open);
  if (!v.role) return null;
  if (!show)
    return (
      <button className="btn ghost small cc-peek" onClick={() => setShow(true)}>
        Peek at my role
      </button>
    );
  const s = v.secret;
  const title = v.role === 'murderer' ? `You are the ${v.villain}` : v.role === 'accomplice' ? 'You are an accomplice' : 'You are a detective';
  return (
    <div className={`secret cc-role ${v.role}`} onClick={() => !open && setShow(false)}>
      <h3>{title}</h3>
      {v.role === 'detective' ? (
        <p>Pass it on honestly. Someone isn’t.</p>
      ) : (
        <p>Bend the clue to frame someone else. Don’t get caught.</p>
      )}
      {v.clue && (
        <p>
          Your true clue: <b>{v.clue}</b>
        </p>
      )}
      {s?.team && s.team.length > 0 && (
        <p>
          Your team: {s.team.map((t: any) => `${get(t.id)?.name ?? '?'}${t.murderer ? ` (the ${v.villain})` : ''}`).join(', ')}
        </p>
      )}
      {s && s.team === null && <p className="hint">You don't know who else is evil.</p>}
      {s?.suspects && (
        <>
          <p>
            The real suspect is <b>{s.suspects[s.culprit].name}</b>. Push the evidence toward <b>{s.suspects[s.frame].name}</b>:
          </p>
          <ul className="cc-frame">
            {s.frameHint.map((h: string) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
          <div className="cc-phone-lineup">
            {s.suspects.map((x: any) => (
              <SuspectCard key={x.i} s={x} mark={x.i === s.culprit ? 'guilty' : x.i === s.frame ? 'frame' : ''} />
            ))}
          </div>
        </>
      )}
      {!open && <p className="hint">Tap to hide</p>}
    </div>
  );
}

function MultiPick({ v, get, busy, error, onSubmit }: { v: any; get: ReturnType<typeof usePlayers>; busy: boolean; error: string | null; onSubmit: (ids: string[]) => void }) {
  const [sel, setSel] = useState<string[]>([]);
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : sel.length < v.want ? [...sel, id] : sel);
  return (
    <div className="phone-task">
      <p className="phone-label">
        {v.phase === 'runoff' ? `Runoff: pick ${v.want}` : `Pick the whole evil team (${v.want})`}
      </p>
      <div className="pf-choices">
        {v.options.map((id: string) => (
          <button key={id} className={`choice ${sel.includes(id) ? 'on' : ''}`} onClick={() => toggle(id)}>
            {get(id)?.name ?? '?'}
          </button>
        ))}
      </div>
      <button className="btn" disabled={busy || sel.length !== v.want} onClick={() => onSubmit(sel)}>
        Accuse {sel.length}/{v.want}
      </button>
      <ErrorText error={error} />
      <RoleCard v={v} get={get} />
    </div>
  );
}
