// Sketchy Alibi phone controller.
import { useState } from 'react';
import { ChoiceList, ErrorText, LookAtTV, Waiting, usePlayers, useSend } from '../../ui/common';
import { DrawingPad } from '../../ui/drawing';
import type { GameViewProps } from '../index';

export function SketchyAlibiPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const { send, busy, error } = useSend();

  switch (v.phase) {
    case 'briefing':
      return (
        <div className="phone-task">
          <Secret v={v} open />
          {v.ready ? <p className="hint">Ready. Waiting for the others…</p> : <button className="btn" onClick={() => send('ready')} disabled={busy}>Got it</button>}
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
      if (v.asking) return <LookAtTV text={`Your question for ${get(v.speaker)?.name ?? 'them'}!`} sub={<>Ask one question out loud when they finish.<Secret v={v} /></>} />;
      return <LookAtTV text={`${(v.speakers ?? [v.speaker]).map((s: string) => get(s)?.name ?? 'Someone').join(' & ')} ${(v.speakers?.length ?? 1) > 1 ? 'are' : 'is'} explaining.`} sub={<Secret v={v} />} />;
    case 'lab':
      return <Lab v={v} send={send} busy={busy} error={error} />;
    case 'vote':
    case 'runoff': {
      if (v.voted) return <Waiting text={`You voted for ${get(v.voted)?.name ?? '?'}.`} sub="Secret ballot." />;
      if (!v.options?.length) return <LookAtTV text="You're in the runoff." sub="The others decide." />;
      return (
        <div className="phone-task">
          <p className="phone-label">{v.phase === 'runoff' ? 'Runoff: who is it?' : `Who is the ${v.villain}?`}</p>
          <ChoiceList options={v.options.map((id: string) => ({ value: id, label: get(id)?.name ?? '?' }))} onPick={(id) => send(v.phase, { player: id })} disabled={busy} />
          <ErrorText error={error} />
          <Secret v={v} />
        </div>
      );
    }
    case 'caseVerdict':
      return <LookAtTV text={v.murderer ? (v.caught ? 'You were caught!' : 'You got away with it!') : v.caught ? 'Caught them!' : 'They got away…'} />;
    default:
      return <LookAtTV sub={v.character ? <Secret v={v} /> : undefined} />;
  }
}

/** Everyone sees two buttons during the lab, so the murderer's choice is not a tell. */
function Lab({ v, send, busy, error }: { v: any; send: (t: string, d?: any) => void; busy: boolean; error: string | null }) {
  if (v.chosen) return <Waiting text="The lab is working…" />;
  const m = v.murderer && v.decoy;
  return (
    <div className="phone-task">
      <p className="phone-label">{m ? 'The lab is about to report a clue about you.' : 'The lab is working. Look natural.'}</p>
      {m && (
        <p className="hint">
          The true clue: <b>{v.real}</b>. You can swap it for a false one: <b>{v.decoy}</b>.
        </p>
      )}
      <div className="pf-choices">
        <button className="choice" disabled={busy} onClick={() => send('lab', { swap: false })}>
          {m ? `Let it through (${v.real})` : 'Sip your coffee ☕'}
        </button>
        <button className="choice" disabled={busy} onClick={() => send('lab', { swap: true })}>
          {m ? `Tamper: say "${v.decoy}"` : 'Whistle innocently 🎵'}
        </button>
      </div>
      <ErrorText error={error} />
    </div>
  );
}

/** The secret card. Collapsed after the briefing so nobody reads it over a shoulder. */
function Secret({ v, open = false }: { v: any; open?: boolean }) {
  const [show, setShow] = useState(open);
  if (!v.character) return null;
  if (!show)
    return (
      <button className="btn ghost small" onClick={() => setShow(true)}>
        Peek at my card
      </button>
    );
  return (
    <div className={`secret sa-secret ${v.murderer ? 'murderer' : ''}`} onClick={() => !open && setShow(false)}>
      <h3>
        {v.character.emoji} You are {v.character.name}
      </h3>
      <p className="hint">{v.character.tags.join(' · ')}</p>
      {v.murderer && <p className="sa-secret-role">…and secretly the {v.villain}.</p>}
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
      {!open && <p className="hint">Tap to hide</p>}
    </div>
  );
}
