// Server-side game registry.
import type { GameId } from '../../shared/types';
import { GAME_BY_ID } from '../../shared/games';
import { GameError, type GameModule } from '../framework/game';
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

/** Placeholder for a game that is not built yet. Refuses to start instead of pretending. */
function notReady(id: GameId): GameModule {
  return {
    id,
    create() {
      throw new GameError(`${GAME_BY_ID[id].title} is not finished yet.`);
    },
  };
}

export const MODULES: Record<GameId, GameModule> = {
  factory: notReady('factory'), // Replaced only by the standalone lab.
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
};
