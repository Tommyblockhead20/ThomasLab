import { registerLab } from '../shared/factory/lab';
import { provideGame } from '../src/games';
import { FactoryPhone, FactoryScreen } from '../src/games/factory/Game';
registerLab();
provideGame('factory', 'Phone', FactoryPhone);
provideGame('factory', 'Screen', FactoryScreen);
if (!location.hash && !location.search) location.hash = 'host';
void import('../src/main');
