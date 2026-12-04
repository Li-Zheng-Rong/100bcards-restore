// Historical figure registry, fame ordering, curated profiles, and draw weight tables.

import { HISTORICAL_FAME_ORDER_ALL, HISTORICAL_OCCUPATIONS, HISTORICAL_OCCUPATION_CODES_ALL, HISTORICAL_ROWS_ALL, RETIRED_HISTORICAL_IDS } from '../data/historical-bios.js';
import { BUFFETT_ID, HISTORICAL_PROFILES, HISTORICAL_WISH_FIXES } from '../data/historical-profiles.js';
import { CHIANG_ID, TOTAL } from './prng.js';

export const HISTORICAL_BONUS = 99;
export const HISTORICAL_CATEGORIES = ['科学家', '哲学家', '国家或政府首脑', '将领', '大臣', '宗教人物', '其他历史名人'];

// Only people whose whole life is known: the living are left out.
export const supportedPersonId = id => id === BUFFETT_ID || (id >= 1 && id <= TOTAL);

export const HISTORICAL_ROWS = HISTORICAL_ROWS_ALL.filter(row => row[7] !== null);
HISTORICAL_ROWS.push([
  CHIANG_ID, '蒋介石', 3, '统帅', 22653, 10, 31, 23703, 4, '中国', '东亚', 'CN', 0, 0, 'Q16574',
  [[214, 637, 4], [203, 873, 4], [190, 18427, 3], [211, 53681, 3], [215, 2137486, 2], [217, 3864219, 2], [86, 103728451, 1], [78, 257913682, 1]],
  'Chiang Kai-shek', 65, 42,
]);
HISTORICAL_OCCUPATIONS.set(CHIANG_ID, 'MILITARY PERSONNEL');
HISTORICAL_ROWS.push([BUFFETT_ID, '沃伦·巴菲特', 6, '投资家', 23167, 8, 30, 24323, 12, '美国', '美洲', 'US', 0, 0, 'Q47213', [], 'Warren Buffett', 52, 75, 1]);
HISTORICAL_OCCUPATIONS.set(BUFFETT_ID, 'BUSINESSPERSON');

export const HISTORICAL_OCCUPATION_CODES = HISTORICAL_OCCUPATION_CODES_ALL.filter((_, i) => HISTORICAL_ROWS_ALL[i][7] !== null);
export const HISTORICAL_FAME_ORDER = HISTORICAL_FAME_ORDER_ALL.filter(id => HISTORICAL_ROWS.some(row => row[0] === id));
HISTORICAL_FAME_ORDER.push(CHIANG_ID);

export const historicalById = new Map(HISTORICAL_ROWS.map(row => [row[0], row]));
export const retiredHistoricalIds = new Set(RETIRED_HISTORICAL_IDS);
export const DRAW_WEIGHT = TOTAL + HISTORICAL_BONUS * HISTORICAL_ROWS.length;

export const historicalProfile = id => (Object.hasOwn(HISTORICAL_PROFILES, id) ? HISTORICAL_PROFILES[id] : null);
export const historicalProfileWishes = new Map();
for (const [, , , wishes] of Object.values(HISTORICAL_PROFILES)) {
  for (const [, zh, en] of wishes) historicalProfileWishes.set(zh, en);
}
for (const phases of Object.values(HISTORICAL_WISH_FIXES)) {
  for (const [, zh, en] of phases) historicalProfileWishes.set(zh, en);
}
