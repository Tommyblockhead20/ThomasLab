// Zoning Out presentation screen (v4: goals, calls, plot fights). Everything should be readable from the TV at a glance.
// v3 is in backups/2026-12-14-tuning/zoning-v3c/.
import { BUILDING_BY_ID, DECK, GOAL_BY_ID, MOD_BY_ID, PRICES, RULE_ICON, RULE_LABEL, money } from '../../../shared/zoning-rules';
import { Avatar, usePlayers } from '../../ui/common';
import type { GameViewProps } from '../index';
import { CityMap, GuideRow, ModList } from './Map';

export function ZoningScreen({ snap, view }: GameViewProps) {
  const get = usePlayers(snap);
  const v = view ?? {};
  const nm = (id?: string) => (id ? (get(id)?.name ?? '?') : '?');
  if (!v.board) return null;
  const ids = Object.keys(v.cash ?? {}).sort((a, b) => v.cash[b] - v.cash[a]);
  const fresh = new Set<number>((v.built ?? []).map((b: any) => b.cell));

  let panel = null;
  switch (v.phase) {
    case 'intro':
      panel = (
        <>
          <h2 className="zo-logo">Zoning Out</h2>
          <ol className="zo-steps">
            <li>Everyone gets a secret goal worth $10.</li>
            <li>
              One at a time, poorest first, call a building and a plot: corner {money(PRICES.corner)}, by a road {money(PRICES.roadside)}, back lot {money(PRICES.back)}.
            </li>
            <li>Same plot as someone else? Fight for it. Ties go to whoever called it first.</li>
            <li>Buildings go up at the end of the round and pay out every round after.</li>
            <li>Some buildings help or hurt their neighbors.</li>
            <li>Most cash at the end wins.</li>
          </ol>
        </>
      );
      break;
    case 'news': {
      const m = MOD_BY_ID[v.headline];
      panel = m && (
        <div className="zo-paper">
          <small>THE DAILY ZONER · Round {v.round}</small>
          <h2>{m.news}</h2>
          <p>
            {m.icon} <b>{m.name}:</b> {m.text}
          </p>
        </div>
      );
      break;
    }
    case 'vote':
      panel = v.vote && (
        <>
          <h2>Town Hall vote</h2>
          <p className="hint">{nm(v.vote.owner)}’s vote counts twice. The law lasts this round.</p>
          <div className="zo-laws">
            {v.vote.options.map((o: string) => (
              <div key={o} className="zo-law">
                <span className="zo-mod-icon">{MOD_BY_ID[o].icon}</span>
                <b>{MOD_BY_ID[o].name}</b>
                <span>{MOD_BY_ID[o].text}</span>
              </div>
            ))}
          </div>
          <Done ids={ids} done={v.vote.voted} get={get} />
        </>
      );
      break;
    case 'goal':
      panel = (
        <>
          <h2>Secret goals</h2>
          <p className="hint">Check your phone and keep one of your two goals. Pull it off for an extra $10. We’ll find out at the very end.</p>
          <Done ids={ids} done={v.done} get={get} />
        </>
      );
      break;
    case 'call':
      panel = (
        <>
          <h2 className="zo-turn">{v.caller ? <>{nm(v.caller)}’s pick</> : `Round ${v.round}`}</h2>
          <p className="hint">🚧 = called. Want it too? Fight for it on your turn. 🔒 = already fought over.</p>
          <Order v={v} get={get} />
        </>
      );
      break;
    case 'auction':
      panel = <Fight v={v} get={get} nm={nm} />;
      break;
    case 'reveal':
      panel = (
        <>
          <h2>Secret goals</h2>
          <ul className="zo-goals">
            {(v.goals ?? []).map((g: any, k: number) => (
              <li key={g.id} className={g.met ? 'met' : 'missed'} style={{ animationDelay: `${0.4 + k * 1}s` }}>
                <Avatar p={get(g.id)} size="sm" showName={false} />
                <span className="zo-goal-icon">{GOAL_BY_ID[g.goal]?.icon}</span>
                <span>
                  <b>{nm(g.id)}: {GOAL_BY_ID[g.goal]?.name}</b> <small>{GOAL_BY_ID[g.goal]?.text}</small>
                </span>
                <span className="zo-goal-mark">{g.met ? `✅ +${money(v.reward)}` : '❌'}</span>
              </li>
            ))}
          </ul>
          {Object.keys(v.repaid ?? {}).length > 0 && (
            <p className="hint">Loans repaid: {Object.entries(v.repaid).map(([id, x]) => `${nm(id)} −${money(x as number)}`).join(', ')}</p>
          )}
        </>
      );
      break;
    case 'build':
      panel = (
        <>
          <h2>New in town</h2>
          <ul className="zo-built">
            {(v.built ?? []).map((b: any, k: number) => (
              <li key={b.cell} className={b.about ? 'special' : ''} style={{ animationDelay: `${0.3 + k * 0.4}s` }}>
                <Avatar p={get(b.id)} size="sm" showName={false} />
                <span className="zo-built-icon">{BUILDING_BY_ID[b.now]?.icon}</span>
                <span>
                  <b>{nm(b.id)}</b> {b.how === 'upgrade' ? <>upgraded to a {BUILDING_BY_ID[b.now]?.name} ⬆</> : BUILDING_BY_ID[b.card]?.name}
                  {b.price > 0 && <small className="zo-price"> −{money(b.price)}</small>}
                  {b.once && <em className="zo-once">🎉 {b.once}</em>}
                  {b.about && <em className="zo-once special">⭐ {b.about}</em>}
                </span>
              </li>
            ))}
          </ul>
        </>
      );
      break;
    case 'payday':
      panel = (
        <>
          <h2 className="zo-payday">Payday</h2>
          {v.taxed?.length > 0 && <p className="hint">Wealth tax: {v.taxed.map(nm).join(', ')}</p>}
          {v.lottery && (
            <p className="zo-lotto">
              🎟️ {nm(v.lottery.id)} wins the lottery: <b>{money(v.lottery.amount)}</b>
            </p>
          )}
        </>
      );
      break;
  }

  const specials = (v.specials ?? []) as { card: string; owner: string; active: boolean }[];
  return (
    <div className="zo-stage">
      <div className="zo-left">
        <div className="zo-top">
          {v.round > 0 && (
            <span className="zo-chip">
              Round {v.round}/{v.rounds}
            </span>
          )}
          {v.map && <span className="zo-mapname">📍 {v.map}</span>}
          <span className="zo-key">
            <span className="zo-aura up">+1</span> <span className="zo-aura down">−1</span> = effect on neighbors
          </span>
        </div>
        <CityMap
          board={v.board}
          get={get}
          round={v.phase === 'build' || v.phase === 'payday' ? v.round : undefined}
          lively
          mark={{ ...Object.fromEntries([...fresh].map((c) => [c, 'new'])), ...(v.auction ? { [v.auction.plot]: 'contested' } : {}) }}
          overlay={(i) => (v.phase === 'payday' && v.board.cells[i].income != null ? <span className="zo-pay">+${v.board.cells[i].income}</span> : null)}
        />
      </div>
      <div className="zo-right">
        {panel}
        {v.phase !== 'news' && v.phase !== 'vote' && <ModList mods={v.mods} />}
        <table className="zo-money">
          <tbody>
            {ids.map((id) => (
              <tr key={id}>
                <td>
                  <Avatar p={get(id)} size="sm" />
                </td>
                <td className="zo-cash">
                  {money(v.cash[id])}
                  {v.loans?.[id] > 0 && <small title="loans"> 🏦{v.loans[id]}</small>}
                  {v.insured?.includes(id) && <small title="insured"> 🛡️</small>}
                </td>
                {v.income && <td className={`zo-plus ${v.income[id] < 0 ? 'down' : ''}`}>{v.income[id] < 0 ? '−' + money(-v.income[id]) : '+' + money(v.income[id] ?? 0)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
        {specials.length > 0 && (
          <div className="zo-specials">
            <small>⭐ In town</small>
            {specials.map((s) => (
              <div key={s.card} className="zo-special-row">
                <span className="zo-guide-icon">{BUILDING_BY_ID[s.card].icon}</span>
                <span>
                  <b>{BUILDING_BY_ID[s.card].name}</b> ({nm(s.owner)}{s.active ? '' : ', opens next round'}) {BUILDING_BY_ID[s.card].about}
                </span>
              </div>
            ))}
            {v.services?.includes('lottery') && (
              <div className="zo-special-row">
                Pot: <b>{money(v.pot + 4)}</b> · {v.tickets} ticket{v.tickets === 1 ? '' : 's'}
              </div>
            )}
          </div>
        )}
        <div className="zo-guide">
          <small>
            Buildings · {RULE_ICON.any} {RULE_LABEL.any} {RULE_ICON.road} road {RULE_ICON.corner} corner {RULE_ICON.back} back lot · ⬆ upgrades to
          </small>
          {(v.deck ?? DECK.map((b) => b.id)).map((id: string) => BUILDING_BY_ID[id]).map((b: any) => (
            <GuideRow key={b.id} id={b.id} />
          ))}
        </div>
      </div>
    </div>
  );
}

function Done({ ids, done = [], get }: { ids: string[]; done?: string[]; get: ReturnType<typeof usePlayers> }) {
  return (
    <div className="zo-done">
      {ids.map((id) => (
        <Avatar key={id} p={get(id)} size="sm" dim={!done.includes(id)} badge={done.includes(id) ? '✓' : undefined} />
      ))}
    </div>
  );
}

/** Calling order: done (with what they called), now, still to come. */
function Order({ v, get }: { v: any; get: ReturnType<typeof usePlayers> }) {
  return (
    <div className="zo-order">
      {(v.order ?? []).map((id: string) => {
        const c = v.called?.[id];
        const now = v.caller === id;
        return (
          <div key={id} className={`zo-order-item ${now ? 'now' : c ? 'done' : ''}`}>
            <Avatar p={get(id)} size="sm" />
            <span className="zo-order-what">{c ? BUILDING_BY_ID[c.card]?.icon : now ? '🤔' : '…'}</span>
          </div>
        );
      })}
    </div>
  );
}

/** A plot fight, live or blind. */
function Fight({ v, get, nm }: { v: any; get: ReturnType<typeof usePlayers>; nm: (id?: string) => string }) {
  const a = v.auction;
  if (!a) return null;
  const side = (id: string, card: string | null, role: 'defender' | 'challenger') => {
    const turn = !a.winner && !a.blind && a.turn === role;
    const sent = a.blind?.sent.includes(role);
    return (
      <div className={`zo-fighter ${turn ? 'turn' : ''} ${a.winner === id ? 'won' : a.winner ? 'lost' : ''}`}>
        <Avatar p={get(id)} />
        <span className="zo-fighter-card">{card ? BUILDING_BY_ID[card]?.icon : ''}</span>
        <small>{role === 'defender' ? 'called it first' : 'challenger'}</small>
        {a.blind && !a.winner && <small>{sent ? 'bid in' : '…'}</small>}
        {turn && <small className="zo-thinking">{role === 'defender' ? 'match?' : 'raise?'}</small>}
      </div>
    );
  };
  const said = a.last && !a.winner && !a.blind ? (a.last.did === 'raise' ? `${nm(a.last.who)} raises!` : a.last.did === 'match' ? `${nm(a.last.who)} matches!` : a.last.did === 'open' ? `${nm(a.last.who)} opens the bidding` : '') : '';
  return (
    <div className={`zo-fight-tv ${a.winner ? 'sold' : ''}`}>
      <h2>Plot fight!</h2>
      <div className="zo-fighters">
        {side(a.defender, a.defCard, 'defender')}
        <div className="zo-fight-mid">
          <div className="zo-bid-now">{a.blind && !a.winner ? '???' : money(a.bid)}</div>
          <small>{a.winner ? `SOLD to ${nm(a.winner)}` : a.blind ? 'Secret bids' : said}</small>
          {a.capped && !a.winner && <small className="zo-capped">No more raises</small>}
        </div>
        {side(a.challenger, a.card, 'challenger')}
      </div>
      <p className="hint">{a.blind ? 'One secret bid each. Ties go to whoever called it first.' : 'The challenger must raise by $1. Whoever called it first only has to match.'}</p>
    </div>
  );
}
