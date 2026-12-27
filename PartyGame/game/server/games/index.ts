import { Factory } from './factory';
// Server-side game registry.
import type { GameId } from '../../shared/types';
import { type GameModule } from '../framework/game';
import { barelydrawn } from './barelydrawn';
import { whoknew } from './whoknew';
import { chain } from './chain';
import { sketchyalibi } from './sketchyalibi';
import { silentwitness } from './silentwitness';
import { plothand } from './plothand';
import { zoning } from './zoning';
import { botched } from './botched';
import { kingskill } from './kingskill';
import { seektopia } from './seektopia';
import { sayless } from './sayless';
import { mordred } from './mordred';

export const MODULES: Record<GameId, GameModule> = {
  factory: {id:'factory',create:ctx=>new Factory(ctx)},
  seektopia,
  whoknew,
  barelydrawn,
  chain,
  sketchyalibi,
  silentwitness,
  plothand,
  zoning,
  botched,
  kingskill,
  sayless,
  mordred,
};
