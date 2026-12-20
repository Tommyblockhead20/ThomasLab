import { registerLab } from '../shared/factory/lab';
import { CLIENT_GAMES } from '../src/games';
import { FactoryPhone, FactoryScreen } from '../src/games/factory/Game';
registerLab();
CLIENT_GAMES.factory = { Phone: FactoryPhone, Screen: FactoryScreen };
if (!location.hash && !location.search) location.hash = 'host';
void import('../src/main');
