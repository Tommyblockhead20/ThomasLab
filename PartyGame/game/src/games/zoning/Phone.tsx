// Zoning Out phone controller (v4: goals, one-at-a-time calls, plot fights, services). v3 is in backups/2026-12-14-tuning/zoning-v3c/.
import { useEffect, useMemo, useState } from 'react';
import { BUILDING_BY_ID, GOAL_BY_ID, GOAL_REWARD, MOD_BY_ID, SERVICES, money, placeable, preview, type Board } from '../../../shared/zoning-rules';
import { ErrorText, LookAtTV, Waiting, usePlayers, useSend } from '../../ui/common';
import type { GameViewProps } from '../index';
import { BuildingCard, CityMap, ModList, type ViewCell } from './Map';

type Send = ReturnType<typeof useSend>['send'];

export function ZoningPhone({ snap, view }: GameViewProps) {
  const v = view ?? {};
  const get = usePlayers(snap);
  const me = snap.you?.id ?? '';
  const { send, busy, error } = useSend();
  const goal = v.goal ? GOAL_BY_ID[v.goal] : null;
  const head = v.cash != null && (
    <p className="zo-wallet">
      Cash <b>{money(v.cash)}</b>
      {v.loans > 0 && <small> (owes {money(v.loans * 7)})</small>}
      {v.round > 0 && <> · round {v.round}/{v.rounds}</>}
      {goal && <span className="zo-mygoal" title={goal.text}> · 🎯 {goal.icon} {goal.name}</span>}
    </p>
  );

  switch (v.phase) {
    case 'goal': {
      if (v.goal)
        return <Waiting text={`Your secret goal: ${goal?.icon} ${goal?.name}`} sub={<>{goal?.text} Don’t tell anyone. Worth {money(GOAL_REWARD)} at the end.</>} />;
      return (
        <div className="phone-task">
          <p className="phone-label">Pick your secret goal</p>
          <p className="hint">Pull it off by the end of the game for an extra {money(GOAL_REWARD)}. Nobody else sees it.</p>
          {(v.goalChoices ?? []).map((g: string) => (
            <button key={g} className="zo-goal-btn" disabled={busy} onClick={() => send('goal', { goal: g })}>
              <span className="zo-goal-icon">{GOAL_BY_ID[g].icon}</span>
              <span>
                <b>{GOAL_BY_ID[g].name}</b>
                <small>{GOAL_BY_ID[g].text}</small>
              </span>
            </button>
          ))}
          <ErrorText error={error} />
        </div>
      );
    }
    case 'news': {
      const m = MOD_BY_ID[v.headline];
      return <LookAtTV text={m ? `📰 ${m.news}` : 'Extra, extra!'} sub={m ? <>{m.icon} {m.text}</> : head} />;
    }
    case 'vote': {
      const vt = v.vote;
      if (!vt) return <LookAtTV sub={head} />;
      return (
        <div className="phone-task">
          {head}
          <p className="phone-label">Vote for this round’s law</p>
          {vt.owner === me && <p className="zo-twice">Your Town Hall: your vote counts twice.</p>}
          {vt.options.map((o: string) => (
            <button key={o} className={`zo-law-btn ${vt.mine === o ? 'on' : ''}`} disabled={busy} onClick={() => send('vote', { option: o })}>
              <span className="zo-mod-icon">{MOD_BY_ID[o].icon}</span>
              <span>
                <b>{MOD_BY_ID[o].name}</b>
                <small>{MOD_BY_ID[o].text}</small>
              </span>
            </button>
          ))}
          <ErrorText error={error} />
        </div>
      );
    }
    case 'call':
    case 'auction': {
      const a = v.auction;
      if (a && !a.winner && (a.defender === me || a.challenger === me)) return <Fight v={v} me={me} get={get} send={send} busy={busy} error={error} />;
      if (v.phase === 'call' && v.myTurn) return <Call v={v} me={me} get={get} send={send} busy={busy} error={error} head={head} />;
      return <Wait v={v} me={me} get={get} send={send} busy={busy} error={error} head={head} />;
    }
    case 'build': {
      const b = v.mine;
      const text = !b
        ? 'Construction time'
        : b.how === 'upgrade'
          ? `Upgraded to ${BUILDING_BY_ID[b.now]?.icon} ${BUILDING_BY_ID[b.now]?.name}!`
          : `Your ${BUILDING_BY_ID[b.card]?.name} is going up!${b.once ? ' ' + b.once + '!' : ''}`;
      return <LookAtTV text={text} sub={head} />;
    }
    case 'payday': {
      const won = v.lottery?.id === me ? ` + lottery ${money(v.lottery.amount)}!` : '';
      return <LookAtTV text={v.income < 0 ? `Payday: −${money(-v.income)} (wealth tax)` : `Payday: +${money(v.income ?? 0)}${won}`} sub={head} />;
    }
    case 'reveal': {
      const mine = (v.goals ?? []).find((g: any) => g.id === me);
      return (
        <LookAtTV
          text={mine ? (mine.met ? `Goal met! +${money(GOAL_REWARD)}` : 'Goal missed') : 'Goals revealed'}
          sub={<>{v.repaid > 0 && <p>Loans repaid: −{money(v.repaid)}</p>}{head}</>}
        />
      );
    }
    default:
      return <LookAtTV sub={head} />;
  }
}

interface P {
  v: any;
  me: string;
  get: ReturnType<typeof usePlayers>;
  send: Send;
  busy: boolean;
  error: string | null;
  head?: React.ReactNode;
}

/** Waiting for your turn (or done). You can still use the town's services. */
function Wait({ v, me, get, send, busy, error, head }: P) {
  const plan = v.plan;
  const d = plan && BUILDING_BY_ID[plan.card];
  const caller = v.caller ? get(v.caller)?.name : null;
  const text = plan
    ? `You called ${d?.icon} ${d?.name} for ${money(plan.price)}`
    : v.queuePos > 0
      ? `${v.queuePos} pick${v.queuePos > 1 ? 's' : ''} before you`
      : 'Waiting…';
  const a = v.auction;
  return (
    <div className="phone-task">
      {head}
      <Waiting
        text={text}
        sub={
          a && !a.winner ? (
            <>⚔️ {get(a.challenger)?.name} vs {get(a.defender)?.name}: {money(a.bid)}</>
          ) : caller ? (
            <>{caller} is picking. Look at the TV.</>
          ) : null
        }
      />
      {!plan && v.hand?.length > 0 && (
        <div className="zo-hand mini">
          {v.hand.map((c: string) => (
            <BuildingCard key={c} id={c} compact />
          ))}
        </div>
      )}
      <Services v={v} send={send} busy={busy} />
      <ErrorText error={error} />
    </div>
  );
}

function Services({ v, send, busy }: { v: any; send: Send; busy: boolean }) {
  const list = (v.services ?? []) as string[];
  if (!list.length) return null;
  return (
    <div className="zo-services">
      <small>⭐ In town</small>
      {list.map((k) => {
        const s = SERVICES[k];
        const used = v.used?.includes(k);
        const cant = used || (s.cost > 0 && v.cash < s.cost) || (k === 'postoffice' && !!v.plan);
        return (
          <button key={k} className="btn ghost small zo-service" disabled={busy || cant} onClick={() => send('service', { kind: k })}>
            {BUILDING_BY_ID[k].icon} {s.label}
            {used && ' ✓'}
          </button>
        );
      })}
    </div>
  );
}

/** Your turn: pick a card, then an open plot (or a plot someone else called, to fight for it). */
function Call({ v, me, get, send, busy, error, head }: P) {
  const [card, setCard] = useState<string | null>(null);
  const [plot, setPlot] = useState<number | null>(null);
  const board = v.board as Board & { cells: ViewCell[] };
  const open = (c: string) => board.cells.map((_, i) => i).filter((i) => !board.cells[i].claim && placeable(board, i, c, me));
  const fights = (c: string) => (v.challenge?.[c] ?? []) as number[];
  const legal = useMemo(() => (card ? new Set(open(card)) : undefined), [card, board]);
  const fight = useMemo(() => (card ? new Set(fights(card)) : undefined), [card, v.challenge]);
  const isFight = plot != null && !!fight?.has(plot);
  const pv = useMemo(() => (card && plot != null && (legal?.has(plot) || isFight) ? preview(board, plot, card, me) : null), [card, plot, board, me, legal, isFight]);

  if (!card)
    return (
      <div className="phone-task">
        {head}
        <p className="phone-label zo-yourturn">Your pick!</p>
        <ModList mods={v.mods} />
        <div className="zo-hand">
          {v.hand.map((id: string) => {
            const none = open(id).length === 0 && fights(id).length === 0;
            return <BuildingCard key={id} id={id} disabled={none} onClick={() => (setCard(id), setPlot(null))} />;
          })}
        </div>
        <Services v={v} send={send} busy={busy} />
        <ErrorText error={error} />
      </div>
    );

  const holder = isFight ? board.cells[plot!].claim : null;
  const theirs = holder ? v.called?.[holder] : null;
  const opening = theirs ? theirs.price + 1 : 0;
  const mine = pv?.changes.filter((e) => e.owner === me).reduce((a, e) => a + e.delta, 0) ?? 0;
  const others = new Map<string, number>();
  for (const e of pv?.changes ?? []) if (e.owner !== me) others.set(e.owner, (others.get(e.owner) ?? 0) + e.delta);
  const short = pv && !isFight && pv.price > v.cash;
  return (
    <div className="phone-task">
      <BuildingCard id={card} compact on onClick={() => (setCard(null), setPlot(null))} />
      <p className="phone-label">{plot == null ? (fight?.size ? 'Tap a bright plot, or a ⚔ one to fight for it' : 'Tap a bright plot (or your own one to upgrade)') : isFight ? 'Fight for it?' : 'Here it would…'}</p>
      <CityMap board={board} get={get} small legal={legal} fight={fight} pick={plot} onTap={setPlot} />
      {pv && (
        <p className="zo-preview">
          {isFight ? (
            <>
              ⚔️ {get(holder!)?.name} called this for {money(theirs.price)}. You open at <b>{money(opening)}</b>; they can match, you can raise. · Earns <b>{money(pv.income)}/round</b>
            </>
          ) : pv.upgrade ? (
            <>
              ⬆ Upgrade to {BUILDING_BY_ID[BUILDING_BY_ID[card].upgrade!].name}: <b>{money(pv.was)} → {money(pv.income)}/round</b> · free
            </>
          ) : (
            <>
              Costs <b>{money(pv.price)}</b>
              {short && <small> (you pay the {money(Math.max(0, v.cash))} you have)</small>} · Earns <b>{money(pv.income)}/round</b>
            </>
          )}
          {mine ? <span className={mine > 0 ? 'up' : 'down'}> · your others {mine > 0 ? '+' : '−'}${Math.abs(mine)}</span> : null}
          {[...others].map(([o, d]) => (
            <span key={o} className={d > 0 ? 'up' : 'down'}>
              {' '}
              · {get(o)?.name} {d > 0 ? '+' : '−'}${Math.abs(d)}
            </span>
          ))}
        </p>
      )}
      <ErrorText error={error} />
      <button className={`btn big ${isFight ? 'zo-fight-btn' : ''}`} disabled={!pv || busy} onClick={() => send('call', { card, plot })}>
        {isFight ? `Challenge for ${money(opening)}` : pv?.upgrade ? 'Upgrade it' : 'Call it'}
      </button>
      <button className="btn ghost small" onClick={() => (setCard(null), setPlot(null))}>
        Back to cards
      </button>
    </div>
  );
}

/** You're in a plot fight. Live: raise / match back and forth. Blind: one secret bid. */
function Fight({ v, me, get, send, busy, error }: P) {
  const a = v.auction;
  const side: 'defender' | 'challenger' = a.defender === me ? 'defender' : 'challenger';
  const them = get(side === 'defender' ? a.challenger : a.defender)?.name;
  const card = BUILDING_BY_ID[side === 'defender' ? a.defCard : a.card];
  const top = (
    <p className="zo-fight-head">
      ⚔️ {side === 'defender' ? `${them} wants your ${card?.icon} plot!` : `Fighting ${them} for the plot`}
      <br />
      <small>You have {money(v.cash)}</small>
    </p>
  );
  if (a.blind) {
    const min = a.blind.min[side];
    return <BlindBid key={a.plot + side} min={min} max={v.cash} sent={a.blind.sent.includes(side)} side={side} top={top} send={send} busy={busy} error={error} them={them} />;
  }
  const mine = a.turn === side;
  const need = side === 'defender' ? a.bid : a.bid + 1;
  const can = v.cash >= need && !(side === 'challenger' && a.capped);
  return (
    <div className={`phone-task zo-fight ${mine ? 'mine' : ''}`}>
      {top}
      <div className="zo-bid-now">{money(a.bid)}</div>
      {mine ? (
        <>
          <button className="btn big zo-fight-btn" disabled={busy || !can} onClick={() => send('bid', {})}>
            {side === 'defender' ? `Match ${money(need)}` : `Raise to ${money(need)}`}
          </button>
          {!can && <p className="hint">{side === 'challenger' && a.capped ? 'Time’s up: no more raises.' : 'Not enough cash.'}</p>}
          <button className="btn ghost small" disabled={busy} onClick={() => send('fold', {})}>
            Let it go
          </button>
        </>
      ) : (
        <Waiting text={`${them} is deciding…`} sub={side === 'defender' ? 'A tie goes to you.' : 'They only need to match.'} />
      )}
      <ErrorText error={error} />
    </div>
  );
}

function BlindBid({ min, max, sent, side, top, send, busy, error, them }: { min: number; max: number; sent: boolean; side: string; top: React.ReactNode; send: Send; busy: boolean; error: string | null; them?: string }) {
  const [amt, setAmt] = useState(min);
  useEffect(() => setAmt(min), [min]);
  if (sent) return <Waiting text="Bid sent. Fingers crossed." sub={`Waiting for ${them}.`} />;
  return (
    <div className="phone-task zo-fight mine">
      {top}
      <p className="hint">{side === 'defender' ? 'One secret bid. They need to beat it; a tie goes to you.' : 'One secret bid. You must beat theirs; a tie goes to them.'}</p>
      <div className="zo-stepper">
        <button className="btn" disabled={amt <= min} onClick={() => setAmt(amt - 1)}>
          −
        </button>
        <div className="zo-bid-now">{money(amt)}</div>
        <button className="btn" disabled={amt >= max} onClick={() => setAmt(amt + 1)}>
          +
        </button>
      </div>
      <button className="btn big zo-fight-btn" disabled={busy || amt > max} onClick={() => send('bid', { amount: amt })}>
        Bid {money(amt)}
      </button>
      <ErrorText error={error} />
    </div>
  );
}
