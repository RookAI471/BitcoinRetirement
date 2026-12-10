import { BitcoinPowerLaw } from './PowerLaw';

/**
 * Where recoveries settle: 0.76x fair value, a conservative choice about 10% below the historical median
 * price / fair value ratio (0.84, 2012 through September 2026; owner decision 2026-10-25). Deliberately a fixed constant: refreshing the price history
 * must not silently change the model.
 */
export const LONG_RUN_RATIO = 0.76;

/**
 * Every test opens at the record low relative to fair value since 2012: 5 December 2026 (~$43k against ~$160k).
 * Fixed, not read from the market, so the verdict doesn't get harsher after a crash and easier near a top.
 */
export const RECORD_LOW_RATIO = 0.27;
export const RECORD_LOW_DATE = new Date('2026-12-05T00:00:00Z');

/** Months for half the gap to close, measured on 2010-2026 history: 8-13 depending on the sample. The slow case doubles the slowest. */
export const FAST_HALF_LIFE_MONTHS = 8;
export const NORMAL_HALF_LIFE_MONTHS = 13;
export const SLOW_HALF_LIFE_MONTHS = 26;
/** Repeat-crash test: the record low every fourth year, then a climb back to the long-run ratio. */
export const REPEAT_CRASH_RATIOS = [RECORD_LOW_RATIO, 0.45, 0.6, LONG_RUN_RATIO];
/** Slower-growth test: the price grows from the record low with this exponent instead of the published 5.69, and never catches up. */
export const SLOWER_EXPONENT = 4.4;

/** The selectable tests, mildest first. */
export const PRICE_PATHS = ['fasterGrowth', 'normalRecovery', 'slowRecovery', 'repeatCrash', 'neverRecovers', 'slowerGrowth'] as const;
export type PricePathId = typeof PRICE_PATHS[number];
export const DEFAULT_PATH: PricePathId = 'slowRecovery';

/** From the record low up to `target`, closing half the remaining (log) gap every `halfLifeMonths`. */
const recovery = (offset: number, halfLifeMonths: number, target: number): number =>
  target * Math.pow(RECORD_LOW_RATIO / target, Math.pow(0.5, (offset * 12) / halfLifeMonths));

/** Price / fair value ratio on `date`, the start of retirement year `offset` (0 = first year of retirement). */
export const withdrawalRatio = (date: Date, offset: number, path: PricePathId): number => {
  switch (path) {
    case 'fasterGrowth': return recovery(offset, FAST_HALF_LIFE_MONTHS, 1);
    case 'normalRecovery': return recovery(offset, NORMAL_HALF_LIFE_MONTHS, LONG_RUN_RATIO);
    case 'slowRecovery': return recovery(offset, SLOW_HALF_LIFE_MONTHS, LONG_RUN_RATIO);
    case 'repeatCrash': return REPEAT_CRASH_RATIOS[offset % REPEAT_CRASH_RATIOS.length];
    case 'neverRecovers': return RECORD_LOW_RATIO;
    case 'slowerGrowth': {
      // Falls further behind the trend from the record low onward; earlier dates use the record low itself.
      const daysRatio = BitcoinPowerLaw.getDaysSinceGenesis(date) / BitcoinPowerLaw.getDaysSinceGenesis(RECORD_LOW_DATE);
      return RECORD_LOW_RATIO * Math.min(1, Math.pow(daysRatio, SLOWER_EXPONENT - BitcoinPowerLaw.EXPONENT));
    }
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
