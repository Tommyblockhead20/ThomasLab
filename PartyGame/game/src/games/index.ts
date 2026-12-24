import { FactoryPhone, FactoryScreen } from './factory/Game';
// Client-side game registry: the presentation-screen view and the phone controller for each game.
import type { ComponentType } from 'react';
import type { GameId, Snapshot } from '../../shared/types';
import { BotchedPhone } from './botched/Phone';
import { BotchedScreen } from './botched/Screen';
import { KingPhone } from './kingskill/Phone';
import { KingScreen } from './kingskill/Screen';
import { BarelyDrawnPhone } from './barelydrawn/Phone';
import { BarelyDrawnScreen } from './barelydrawn/Screen';
import { ChainPhone } from './chain/Phone';
import { ChainScreen } from './chain/Screen';
import { PlotHandPhone } from './plothand/Phone';
import { PlotHandScreen } from './plothand/Screen';
import { ZoningPhone } from './zoning/Phone';
import { ZoningScreen } from './zoning/Screen';
import { SketchyAlibiPhone } from './sketchyalibi/Phone';
import { SketchyAlibiScreen } from './sketchyalibi/Screen';
import { SilentWitnessPhone } from './silentwitness/Phone';
import { SilentWitnessScreen } from './silentwitness/Screen';
import { WhoKnewPhone } from './whoknew/Phone';
import { WhoKnewScreen } from './whoknew/Screen';
import { SeektopiaPhone, SeektopiaScreen } from './seektopia/Game';
import { SayLessPhone } from './sayless/Phone';
import { SayLessScreen } from './sayless/Screen';

export interface GameViewProps {
  snap: Snapshot;
  view: any;
}
export interface ClientGame {
  Screen: ComponentType<GameViewProps>;
  Phone: ComponentType<GameViewProps>;
}

export const CLIENT_GAMES: Record<GameId, ClientGame> = {
  factory: {Phone:FactoryPhone,Screen:FactoryScreen},
  seektopia: { Screen: SeektopiaScreen, Phone: SeektopiaPhone },
  whoknew: { Screen: WhoKnewScreen, Phone: WhoKnewPhone },
  barelydrawn: { Screen: BarelyDrawnScreen, Phone: BarelyDrawnPhone },
  chain: { Screen: ChainScreen, Phone: ChainPhone },
  sketchyalibi: { Screen: SketchyAlibiScreen, Phone: SketchyAlibiPhone },
  silentwitness: { Screen: SilentWitnessScreen, Phone: SilentWitnessPhone },
  plothand: { Screen: PlotHandScreen, Phone: PlotHandPhone },
  zoning: { Screen: ZoningScreen, Phone: ZoningPhone },
  botched: { Screen: BotchedScreen, Phone: BotchedPhone },
  kingskill: { Screen: KingScreen, Phone: KingPhone },
  sayless: { Screen: SayLessScreen, Phone: SayLessPhone },
};
