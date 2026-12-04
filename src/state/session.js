// Shared runtime UI session state and cross-subsystem hooks (zero UI/render imports).

import { save } from '../core/storage.js';
import { byId } from '../utils/dom.js';

export const session = {
  screen: 'home',
  viewed: null,
  resultSource: 'home',
  opening: false,
  grip: null,
  progress: 0,
  clickBlocked: false,
  pending: null,
  swapping: false,
  chestBusy: false,
  chestFlightsCount: 0,
  chestIncoming: {},
  batchOpening: false,
  revealQueue: [],
  revealTotal: 1,
  dockCharges: [],
  trophyReady: false,
  // Registered callbacks so lower layers never import upper UI modules.
  onCancelChestFlights: null,
  onRecoverChargeFx: null,
  onClearTrophyText: null,
  onCheckTrophies: null,
  onBatchWaitCue: null,
  onBatchVisualFinished: null,
  onParkPending: null,
  onPrepareNext: null,
  onShowBinder: null,
  onToggleFavorite: null,
};

export function glowTier() {
  return Math.max(session.pending?.tier ?? 0, ...(save.pending?.rest ?? []).map(card => card.tier ?? 0));
}

export function isDialogOpen() {
  return Boolean(byId('dialog')?.open);
}

export function resetChestIncoming() {
  session.chestIncoming = {};
}
