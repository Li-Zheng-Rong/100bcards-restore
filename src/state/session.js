// Shared runtime UI session state and cross-subsystem hooks (zero UI/render imports).

import { save } from '../core/storage.js';
import { byId } from '../utils/dom.js';

const dialogEl = byId('dialog');

export const session = {
  screen: 'home',
  viewed: null,
  resultSource: 'home',
  opening: false,
  grip: null,
  progress: 0,
  pending: null,
  swapping: false,
  chestBusy: false,
  chestFlightsCount: 0,
  chestUnlaunched: 0,
  chestIncoming: {},
  chestFlying: {},
  levelFrom: null,
  batchOpening: false,
  multiBestTier: null,
  revealQueue: [],
  revealTotal: 1,
  dockCharges: [],
  trophyReady: false,
  // Registered callbacks so lower layers never import upper UI modules.
  onCancelChestFlights: null,
  onRecoverChargeFx: null,
  onClearTrophyText: null,
  onCheckTrophies: null,
  onParkPending: null,
  onPrepareNext: null,
  onShowBinder: null,
  onReturnToMulti: null,
  onMultiAgain: null,
  onEndMultiCeremony: null,
};

export function glowTier() {
  if (session.multiBestTier !== null) return session.multiBestTier;
  return Math.max(session.pending?.tier ?? 0, ...(save.pending?.rest ?? []).map(card => card.tier ?? 0));
}

export function isDialogOpen() {
  return Boolean(dialogEl?.open);
}
