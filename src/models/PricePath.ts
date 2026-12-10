import { BitcoinPowerLaw } from './PowerLaw';

/**
 * Where the half-speed and slower-growth tests settle: the median price / fair value ratio since 2012 (0.84 through
 * September 2026). Fixed: refreshing the price history must not silently change the model. Normal recovery settles at 1.
 */
export const MEDIAN_RATIO = 0.84;

/**
 * Every test opens at the record low relative to fair value since 2012: 5 December 2026 (~$43k against ~$160k).
 * Fixed, not read from the market, so the verdict doesn't get harsher after a crash and easier near a top.
 */
export const RECORD_LOW_RATIO = 0.27;
export const RECORD_LOW_DATE = new Date('2026-12-05T00:00:00Z');

/** Months for half the gap to close. Assumptions: estimates on past prices run from about 7 to 13 depending on the period. */
export const FAST_HALF_LIFE_MONTHS = 8;
export const NORMAL_HALF_LIFE_MONTHS = 13;
export const SLOW_HALF_LIFE_MONTHS = 26;
/** Repeat-crash test: the record low every fourth year, climbing back to fair value in between. */
export const REPEAT_CRASH_RATIOS = [RECORD_LOW_RATIO, 0.5, 0.75, 1];
/** Lost-years test: a steady slide (in log price) to -3 sigma, the level that breaks the Power Law if it lasts a year, then a half-speed recovery. */
export const SLIDE_YEARS = 4;
export const SLIDE_LOW_RATIO = Math.pow(10, -0.9);
/** Growth exponents for the slower and faster tests, from the record low date onward, against the published 5.69. */
export const SLOWER_EXPONENT = 4.65;
export const FASTER_EXPONENT = 6.2;

/** The selectable tests, mildest first for a retirement in the next few years. */
export const PRICE_PATHS = ['fasterGrowth', 'normalRecovery', 'slowRecovery', 'repeatCrash', 'slowerGrowth', 'neverRecovers', 'lostYears'] as const;
export type PricePathId = typeof PRICE_PATHS[number];
export const DEFAULT_PATH: PricePathId = 'slowRecovery';

/** From `low` (the record low unless given) up to `target`, closing half the remaining (log) gap every `halfLifeMonths`. */
const recovery = (offset: number, halfLifeMonths: number, target: number, low: number = RECORD_LOW_RATIO): number =>
  target * Math.pow(low / target, Math.pow(0.5, (offset * 12) / halfLifeMonths));

/** How far a trend with `exponent` has moved from the published one since the record low. 1 before that date. */
const trendDrift = (date: Date, exponent: number): number => {
  const days = BitcoinPowerLaw.getDaysSinceGenesis(date) / BitcoinPowerLaw.getDaysSinceGenesis(RECORD_LOW_DATE);
  return Math.pow(Math.max(1, days), exponent - BitcoinPowerLaw.EXPONENT);
};

/** Price / fair value ratio on `date`, the start of retirement year `offset` (0 = first year of retirement). */
export const withdrawalRatio = (date: Date, offset: number, path: PricePathId): number => {
  switch (path) {
    case 'fasterGrowth': return recovery(offset, FAST_HALF_LIFE_MONTHS, 1) * trendDrift(date, FASTER_EXPONENT);
    case 'normalRecovery': return recovery(offset, NORMAL_HALF_LIFE_MONTHS, 1);
    case 'slowRecovery': return recovery(offset, SLOW_HALF_LIFE_MONTHS, MEDIAN_RATIO);
    case 'repeatCrash': return REPEAT_CRASH_RATIOS[offset % REPEAT_CRASH_RATIOS.length];
    case 'slowerGrowth': return recovery(offset, SLOW_HALF_LIFE_MONTHS, MEDIAN_RATIO) * trendDrift(date, SLOWER_EXPONENT);
    case 'neverRecovers': return RECORD_LOW_RATIO;
    case 'lostYears': return offset <= SLIDE_YEARS
      ? RECORD_LOW_RATIO * Math.pow(SLIDE_LOW_RATIO / RECORD_LOW_RATIO, offset / SLIDE_YEARS)
      : recovery(offset - SLIDE_YEARS, SLOW_HALF_LIFE_MONTHS, MEDIAN_RATIO, SLIDE_LOW_RATIO);
  }
};

export const withdrawalBasisLabel = (ratio: number): string => `${ratio.toFixed(2)}× fair value`;

/** Price used for a withdrawal taken on `date` (the start of retirement year `offset`). */
export const withdrawalPrice = (date: Date, offset: number, path: PricePathId): number =>
  BitcoinPowerLaw.calculateFairValue(date) * withdrawalRatio(date, offset, path);

/** Monthly savings buy at that month's fair value. */
export const purchasePrice = (date: Date): number => BitcoinPowerLaw.calculateFairValue(date);

/**
 * Price used to value holdings at the start of retirement: the live price when retiring now
 * (next month), otherwise fair value on the retirement start date.
 */
export const retirementValuationPrice = (retirementStart: Date, retiringNow: boolean, livePrice: number): number =>
  retiringNow ? livePrice : BitcoinPowerLaw.calculateFairValue(retirementStart);

/** Retirement starts on the first of next month, plus `yearsUntilRetirement` years. */
export const retirementStartDate = (now: Date, yearsUntilRetirement: number): Date =>
  new Date(now.getFullYear() + yearsUntilRetirement, now.getMonth() + 1, 1);

/** Start of retirement year `offset` (anniversaries of the start date). */
export const retirementYearStart = (start: Date, offset: number): Date =>
  new Date(start.getFullYear() + offset, start.getMonth(), 1);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = (date: Date): string => `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
