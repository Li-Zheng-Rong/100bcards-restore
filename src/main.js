// Application entry point: initializes active locale, UI subsystems, and startup choreography.

import { detectLang, ensureLocale, setLang } from './i18n/index.js';
import { initDialog } from './ui/dialog.js';
import { initRouter } from './ui/router.js';
import { initCardView } from './ui/card-view.js';
import { initMultiPull } from './ui/multi-pull.js';
import { initBinder } from './ui/binder.js';
import { initPendingState, initPackOpener } from './ui/pack-opener.js';
import { initTray } from './ui/tray.js';
import { initLevelBar } from './ui/level-bar.js';
import { initLevelChest } from './ui/level-chest.js';
import { initTrophies } from './ui/trophies.js';
import { initMarket } from './ui/market.js';
import { initShareGift } from './ui/share-gift.js';
import { initSaveTransfer } from './ui/save-transfer.js';
import { initBootstrap } from './ui/bootstrap.js';

const initialLang = detectLang();
await ensureLocale(initialLang);
setLang(initialLang, false, false);

initDialog();
initRouter();
initCardView();
initMultiPull();
initBinder();
initPendingState();
initPackOpener();
initTray();
initLevelBar();
initLevelChest();
initTrophies();
initMarket();
initShareGift();
initSaveTransfer();
initBootstrap();
