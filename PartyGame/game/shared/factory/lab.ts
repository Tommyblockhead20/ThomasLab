import { GAMES, GAME_BY_ID } from '../games';
import { factoryMeta } from './meta';

// Called by the separate lab server and client entry points only.
export function registerLab() {
  GAMES.splice(0, GAMES.length, factoryMeta);
  for (const g of Object.keys(GAME_BY_ID)) Reflect.deleteProperty(GAME_BY_ID, g);
  GAME_BY_ID.factory = factoryMeta;
}
