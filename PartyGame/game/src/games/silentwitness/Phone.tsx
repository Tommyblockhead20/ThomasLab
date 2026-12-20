// Silent Witness phone controller.
import { useState } from 'react';
import { ChoiceList, ErrorText, LookAtTV, Waiting, usePlayers, useSend } from '../../ui/common';
import { DrawingPad } from '../../ui/drawing';
import type { GameViewProps } from '../index';
import { SuspectPortrait } from './Portrait';

export function SilentWitnessPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const { send, busy, error } = useSend();

  switch (v.phase) {
    case 'discuss':
      if (v.askTarget || v.askedBy)
        return (
          <LookAtTV
            text={v.askTarget ? `Ask ${get(v.askTarget)?.name ?? '?'}: which witness do you trust, and why?` : `${get(v.askedBy)?.name ?? '?'} will question you.`}
            sub={v.askTarget && v.askedBy ? `${get(v.askedBy)?.name ?? '?'} will question you too.` : 'Then everyone talks it over.'}
          />
        );
      return <LookAtTV />;
    case 'briefing':
      return (
        <div className="phone-task">
          <Secret v={v} open />
          {v.ready ? (
            <p className="hint">Ready. Waiting for the others…</p>
          ) : (
            <button className="btn" onClick={() => send('ready')} disabled={busy}>
              Got it
            </button>
          )}
          <ErrorText error={error} />
        </div>
      );
    case 'catVote':
      if (v.voted) return <Waiting text="Vote in." sub={<Secret v={v} />} />;
      return (
        <div className="phone-task">
          <p className="phone-label">What should the witnesses sketch?</p>
          <ChoiceList options={(v.options ?? []).map((o: any) => ({ value: o.key, label: `${o.emoji} ${o.label}` }))} onPick={(cat) => send('cat', { cat })} disabled={busy} />
          <ErrorText error={error} />
          <Secret v={v} />
        </div>
      );
    case 'sketch':
      if (v.done) return <Waiting text="Sketch sent." sub={<Secret v={v} />} />;
      return (
        <div className="phone-task">
          <p className="phone-label">{v.prompt}</p>
          <DrawingPad eraseOnly padId={v.pad} inkMax={v.ink} prompt="No words or letters. Ink is limited." onDone={() => send('draw')} doneLabel="Send sketch" />
          <ErrorText error={error} />
          <Secret v={v} />
        </div>
      );
    case 'trust':
      if (v.voted) return <Waiting text={`You trust Witness ${v.voted}.`} sub="Everyone can see it." />;
      return (
        <div className="phone-task">
          <p className="phone-label">Public vote: who do you trust?</p>
          <div className="pf-choices sw-ab">
            {(['A', 'B'] as const).map((l) => (
              <button key={l} className="choice" disabled={busy} onClick={() => send('trust', { label: l })}>
                Witness {l}
              </button>
            ))}
          </div>
          {v.label && <p className="hint">You are Witness {v.label}. Backing yourself every time is a tell.</p>}
          <ErrorText error={error} />
          <Secret v={v} />
        </div>
      );
    case 'accuse':
      if (v.voted) return <Waiting text={`You accused ${get(v.voted)?.name ?? '?'}.`} sub="Secret ballot." />;
      return (
        <div className="phone-task">
          <p className="phone-label">Who is the {v.villain}?</p>
          <ChoiceList options={(v.options ?? []).map((id: string) => ({ value: id, label: get(id)?.name ?? '?' }))} onPick={(id) => send('accuse', { player: id })} disabled={busy} />
          <ErrorText error={error} />
          <Secret v={v} />
        </div>
      );
    case 'lastChance':
      if (v.options) {
        if (v.guessed) return <Waiting text={`You named ${get(v.guessed)?.name ?? '?'}.`} />;
        return (
          <div className="phone-task">
            <p className="phone-label">Last chance! Who is the TRUE witness?</p>
            <p className="hint">Guess right and your side still wins.</p>
            <ChoiceList options={v.options.map((id: string) => ({ value: id, label: get(id)?.name ?? '?' }))} onPick={(id) => send('guess', { player: id })} disabled={busy} />
            <ErrorText error={error} />
          </div>
        );
      }
      return <LookAtTV text={`The ${v.villain} is hunting for the true witness.`} sub={v.role === 'true' ? 'Keep a straight face.' : undefined} />;
    case 'verdict': {
      const mine = v.role === 'murderer' || v.role === 'false';
      const won = v.outcome === 'solved' ? !mine : mine;
      return <LookAtTV text={won ? 'Your side wins!' : 'Your side lost.'} />;
    }
    default:
      return <LookAtTV sub={v.role ? <Secret v={v} /> : undefined} />;
  }
}

const ROLE_TEXT: Record<string, (v: any) => string> = {
  murderer: (v) => `You are the ${v.villain}. Blend in. Two witnesses saw you, and one is on your side, but you don't know which.`,
  true: (v) => `You are the TRUE witness (Witness ${v.label}). You saw ${v.target}. Sketch the truth, but don't let the ${v.villain} work out it's you.`,
  false: (v) => `You are the FALSE witness (Witness ${v.label}). You're protecting ${v.target}, the ${v.villain}. Frame ${v.frame}: sketch their features instead.`,
  investigator: (v) => `You are an investigator. Work out which witness is honest and catch the ${v.villain}.`,
};

/** The secret card. Collapsed after the briefing so nobody reads it over a shoulder. */
function Secret({ v, open = false }: { v: any; open?: boolean }) {
  const [show, setShow] = useState(open);
  if (!v.role) return null;
  if (!show)
    return (
      <button className="btn ghost small" onClick={() => setShow(true)}>
        Peek at my card
      </button>
    );
  return (
    <div className={`secret sw-secret ${v.role}`} onClick={() => !open && setShow(false)}>
      <div className="sw-secret-row">
        {v.traits && <SuspectPortrait traits={v.traits} size={70} />}
        <p>{ROLE_TEXT[v.role]?.(v)}</p>
      </div>
      {v.targetTraits && (
        <div className="sw-secret-targets">
          <figure>
            <SuspectPortrait traits={v.targetTraits} size={60} />
            <figcaption>{v.target} ({v.villain})</figcaption>
          </figure>
          {v.frameTraits && (
            <figure>
              <SuspectPortrait traits={v.frameTraits} size={60} />
              <figcaption>{v.frame} (sketch this one)</figcaption>
            </figure>
          )}
        </div>
      )}
      {!open && <p className="hint">Tap to hide</p>}
    </div>
  );
}
