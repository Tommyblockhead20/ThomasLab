// Sketchy Alibi phone controller.
import { useState } from 'react';
import { ChoiceList, ErrorText, LookAtTV, Waiting, usePlayers, useSend } from '../../ui/common';
import { DrawingPad } from '../../ui/drawing';
import { useFound } from '../../ui/LineupStage';
import type { GameViewProps } from '../index';

export function SketchyAlibiPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const { send, busy, error } = useSend(), judged = useFound(v.phase === 'caseVerdict', 3700);

  switch (v.phase) {
    case 'briefing':
      return (
        <div className="phone-task">
          <Secret v={v} open />
          {v.ready ? <p className="hint">Ready!</p> : <button className="btn dock" onClick={() => send('ready')} disabled={busy}>Got it</button>}
          <ErrorText error={error} />
        </div>
      );
    case 'draw1':
    case 'draw2':
      if (v.done) return <Waiting text="Alibi filed." sub={<Secret v={v} />} />;
      return (
        <div className="phone-task">
          <p className="phone-label">{v.prompt}</p>
          <DrawingPad padId={v.pad} inkMax={null} prompt="No words. Let the drawing talk." onDone={() => send('draw')} doneLabel="File my alibi" />
          <ErrorText error={error} />
          <Secret v={v} />
        </div>
      );
    case 'defense':
      if (v.speaking)
        return (
          <div className="phone-task screen-center">
            <h2>Your turn!</h2>
            <p>{(v.speakers?.length ?? 1) > 1 ? `Explain your alibi out loud. Take turns with ${(v.partners ?? []).map((s: string) => get(s)?.name).join(' & ')}.` : 'Explain your alibi out loud.'}</p>
            {v.asker && <p className="hint">{get(v.asker)?.name} gets one question after.</p>}
            <button className="btn" onClick={() => send('doneTalking')} disabled={busy}>
              I'm done
            </button>
            <ErrorText error={error} />
          </div>
        );
      if (v.asking) return <LookAtTV text={`Your question for ${get(v.speaker)?.name ?? 'them'}!`} sub={<Secret v={v} />} />;
      return <LookAtTV text={`${(v.speakers ?? [v.speaker]).map((s: string) => get(s)?.name ?? 'Someone').join(' & ')} ${(v.speakers?.length ?? 1) > 1 ? 'are' : 'is'} explaining.`} sub={<Secret v={v} />} />;
    case 'vote':
    case 'runoff': {
      if (v.voted) return <Waiting text={`You voted for ${get(v.voted)?.name ?? '?'}.`} />;
      if (!v.options?.length) return <LookAtTV text="You're in the runoff." />;
      return (
        <div className="phone-task">
          <p className="phone-label">{v.phase === 'runoff' ? 'Runoff: who is it?' : `Who is the ${v.villain}?`}</p>
          <ChoiceList options={v.options.map((id: string) => ({ value: id, label: get(id)?.name ?? '?' }))} onPick={(id) => send(v.phase, { player: id })} disabled={busy} />
          <ErrorText error={error} />
          <Secret v={v} />
        </div>
      );
    }
    case 'guess':
      if (!v.options) return <LookAtTV text={`The ${v.villain} is guessing where we were.`} />;
      if (v.guessed) return <Waiting text="Guess locked in." />;
      return (
        <div className="phone-task">
          <p className="phone-label">Where was everyone?</p>
          <div className="sa-guess-choices">
          <ChoiceList options={v.options.map((o: { key: string; name: string }) => ({ value: o.key, label: o.name }))} onPick={(k) => send('guess', { event: k })} disabled={busy} />
          </div>
          <ErrorText error={error} />
          <Secret v={v} />
        </div>
      );
    case 'caseVerdict':
      if (!judged) return <LookAtTV />;
      return <LookAtTV text={v.murderer ? (v.caught ? 'You were caught!' : 'You got away with it!') : v.caught ? 'Caught them!' : 'They got away…'} />;
    default:
      return <LookAtTV sub={v.murderer !== undefined ? <Secret v={v} /> : undefined} />;
  }
}

/** The secret card. Collapsed after the briefing so nobody reads it over a shoulder. */
function Secret({ v, open = false }: { v: any; open?: boolean }) {
  const [show, setShow] = useState(open);
  if (v.murderer === undefined) return null;
  if (!show)
    return (
      <button className="btn ghost small" onClick={() => setShow(true)}>
        Peek at my card
      </button>
    );
  return (
    <div className={`secret sa-secret ${v.murderer ? 'murderer' : ''}`} onClick={() => !open && setShow(false)}>
      <h3>{v.murderer ? `🔪 You are the ${v.villain}` : 'You are innocent'}</h3>
      {v.event ? (
        <>
          <p>
            Tonight: <b>{v.event.name}</b>
          </p>
          <p className="hint">{v.event.scene}</p>
        </>
      ) : (
        <>
          <p>You don't know where everyone was. Your only hint:</p>
          <p>
            <b>{v.hint}</b>
          </p>
          <p className="hint">Keep it vague enough to fit anywhere.</p>
        </>
      )}
      {!open && <i className="secret-x" aria-label="Hide">✕</i>}
    </div>
  );
}
