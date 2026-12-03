// Application entry point: initializes locales, UI modules, and startup choreography.

import { registerAllLocales } from './i18n/index.js';
import { initPendingState } from './ui/pack-opener.js';
import { initInterface } from './ui/interface.js';
import { initTray } from './ui/tray.js';
import { initLevelChest } from './ui/level-chest.js';
import { initTrophies } from './ui/trophies.js';
import { initSaveTransfer } from './ui/save-transfer.js';
import { initBootstrap } from './ui/bootstrap.js';
import './ui/market.js';
import './ui/share-gift.js';
import './audio/synth.js';
import './render/fx.js';

registerAllLocales();
initPendingState();
initInterface();
initTray();
initLevelChest();
initTrophies();
initSaveTransfer();
initBootstrap();
