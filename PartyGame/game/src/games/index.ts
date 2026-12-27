// Client-side game registry: the presentation-screen view and the phone controller for each game. Each one is fetched when it is
// needed, so joining only downloads the lobby.
import { useEffect, useState, type ComponentType } from 'react';
import type { GameId, Snapshot } from '../../shared/types';

export interface GameViewProps {
  snap: Snapshot;
  view: any;
}
type View = ComponentType<GameViewProps>;
export type Side = 'Screen' | 'Phone';

const LOAD: Record<GameId, Record<Side, () => Promise<View>>> = {
  factory: { Screen: () => import('./factory/Game').then((m) => m.FactoryScreen), Phone: () => import('./factory/Game').then((m) => m.FactoryPhone) },
  seektopia: { Screen: () => import('./seektopia/Game').then((m) => m.SeektopiaScreen), Phone: () => import('./seektopia/Game').then((m) => m.SeektopiaPhone) },
  whoknew: { Screen: () => import('./whoknew/Screen').then((m) => m.WhoKnewScreen), Phone: () => import('./whoknew/Phone').then((m) => m.WhoKnewPhone) },
  barelydrawn: { Screen: () => import('./barelydrawn/Screen').then((m) => m.BarelyDrawnScreen), Phone: () => import('./barelydrawn/Phone').then((m) => m.BarelyDrawnPhone) },
  chain: { Screen: () => import('./chain/Screen').then((m) => m.ChainScreen), Phone: () => import('./chain/Phone').then((m) => m.ChainPhone) },
  sketchyalibi: { Screen: () => import('./sketchyalibi/Screen').then((m) => m.SketchyAlibiScreen), Phone: () => import('./sketchyalibi/Phone').then((m) => m.SketchyAlibiPhone) },
  silentwitness: { Screen: () => import('./silentwitness/Screen').then((m) => m.SilentWitnessScreen), Phone: () => import('./silentwitness/Phone').then((m) => m.SilentWitnessPhone) },
  plothand: { Screen: () => import('./plothand/Screen').then((m) => m.PlotHandScreen), Phone: () => import('./plothand/Phone').then((m) => m.PlotHandPhone) },
  zoning: { Screen: () => import('./zoning/Screen').then((m) => m.ZoningScreen), Phone: () => import('./zoning/Phone').then((m) => m.ZoningPhone) },
  botched: { Screen: () => import('./botched/Screen').then((m) => m.BotchedScreen), Phone: () => import('./botched/Phone').then((m) => m.BotchedPhone) },
  kingskill: { Screen: () => import('./kingskill/Screen').then((m) => m.KingScreen), Phone: () => import('./kingskill/Phone').then((m) => m.KingPhone) },
  sayless: { Screen: () => import('./sayless/Screen').then((m) => m.SayLessScreen), Phone: () => import('./sayless/Phone').then((m) => m.SayLessPhone) },
  mordred: { Screen: () => import('./mordred/Screen').then((m) => m.MordredScreen), Phone: () => import('./mordred/Phone').then((m) => m.MordredPhone) },
};

const ready = new Map<string, View>(), coming = new Map<string, Promise<View>>();
/** Puts a view in place by hand (the factory lab swaps in its own). */
export const provideGame = (id: GameId, side: Side, view: View) => void ready.set(id + side, view);

function load(id: GameId, side: Side): Promise<View> {
  const key = id + side;
  let p = coming.get(key);
  if (!p) {
    p = LOAD[id][side]().then((v) => (ready.set(key, v), v));
    // A dropped connection shouldn't be remembered.
    p.catch(() => coming.delete(key));
    coming.set(key, p);
  }
  return p;
}

const RELOADED = 'pp-reloaded';
/** One of a game's views, or null while it is on its way. It keeps trying; if the site was updated under an open page, it reloads. */
export function useGame(id: GameId, side: Side): View | null {
  const [, again] = useState(0), got = ready.get(id + side) ?? null;
  useEffect(() => {
    if (got) return;
    let on = true, tries = 0, timer: ReturnType<typeof setTimeout> | undefined;
    const go = () => void load(id, side).then(() => on && again((n) => n + 1), (e) => {
      if (!on) return;
      console.warn(`Could not load ${id}.`, e);
      if (++tries >= 4 && navigator.onLine && Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) > 60_000) {
        sessionStorage.setItem(RELOADED, String(Date.now()));
        return location.reload();
      }
      timer = setTimeout(go, Math.min(5000, 600 * 2 ** tries));
    });
    go();
    return () => { on = false; clearTimeout(timer); };
  }, [id, side, got]);
  return got;
}

/** In the lobby: fetch the picked game now and the rest when it's quiet, so a weak connection never holds up the start. */
export function useGameAhead(id: GameId, side: Side) {
  useEffect(() => { void load(id, side).catch(() => {}); }, [id, side]);
  useEffect(() => {
    let on = true;
    const t = setTimeout(async () => {
      for (const g of Object.keys(LOAD) as GameId[]) { if (!on) return; await load(g, side).catch(() => {}); }
    }, 4000);
    return () => { on = false; clearTimeout(t); };
  }, [side]);
}
