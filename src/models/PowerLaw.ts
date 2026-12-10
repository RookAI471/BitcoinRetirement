// Bitcoin Genesis Block timestamp: January 3, 2009, 18:15:05 UTC
const BITCOIN_GENESIS_TIMESTAMP = 1231006505000; // milliseconds

// Published Santostasi/Perrenod 2026 benchmark (base-10 logarithms).
// Formula: log10 P(t) = -16.509 + 5.690 log10(t)
const POWER_LAW_INTERCEPT = -16.509;
const POWER_LAW_EXPONENT = 5.690;
/** Typical distance of the price from the curve (Santostasi & Perrenod): 0.30 in log10, about a factor of two. */
const SIGMA_LOG10 = 0.30;

export class BitcoinPowerLaw {
  static readonly EXPONENT = POWER_LAW_EXPONENT;

  /**
   * Calculate the power law fair value for a given date
   * Formula: P(t) = 10 ** (-16.509 + 5.690 * log10(days_since_genesis))
   */
  static calculateFairValue(date: Date): number {
    const daysSinceGenesis = this.getDaysSinceGenesis(date);
    const fairValue = Math.pow(
      10,
      POWER_LAW_INTERCEPT + POWER_LAW_EXPONENT * Math.log10(daysSinceGenesis)
    );
    return fairValue;
  }

  /**
   * Price `sigmas` standard deviations from fair value, e.g. -1 for the lower edge of the usual range.
   * Santostasi uses -1 sigma as an area of interest (not a hard floor) and a full year below -3 sigma as a failure of the law.
   */
  static calculateBand(date: Date, sigmas: number): number {
    return this.calculateFairValue(date) * Math.pow(10, SIGMA_LOG10 * sigmas);
  }

  /** How many standard deviations `price` is from fair value on `date`. */
  static sigmasFromFairValue(price: number, date: Date): number {
    return Math.log10(price / this.calculateFairValue(date)) / SIGMA_LOG10;
  }

  /**
   * Get days since Bitcoin genesis block
   */
  static getDaysSinceGenesis(date: Date): number {
    const millisecondsSinceGenesis = date.getTime() - BITCOIN_GENESIS_TIMESTAMP;
    const daysSinceGenesis = millisecondsSinceGenesis / (1000 * 60 * 60 * 24);
    return Math.max(1, daysSinceGenesis); // Ensure at least 1 day to avoid issues
  }

  /**
   * Generate power law data for a date range
   */
  static generatePowerLawData(startDate: Date, endDate: Date, intervalDays: number = 1): Array<{date: string, fairValue: number, timestamp: number}> {
    const data: Array<{date: string, fairValue: number, timestamp: number}> = [];
    const currentDate = new Date(startDate);

    while (currentDate <= endDate) {
      const fairValue = this.calculateFairValue(currentDate);
      data.push({
        date: currentDate.toISOString().split('T')[0],
        fairValue: fairValue,
        timestamp: currentDate.getTime()
      });

      // Move to next interval
      currentDate.setDate(currentDate.getDate() + intervalDays);
    }

    return data;
  }

  /**
   * Check if current price is above or below fair value
   */
  static isPriceAboveFairValue(currentPrice: number, date: Date = new Date()): boolean {
    const fairValue = this.calculateFairValue(date);
    return currentPrice > fairValue;
  }

  /**
   * Get the ratio of current price to fair value
   */
  static getPriceToFairValueRatio(currentPrice: number, date: Date = new Date()): number {
    const fairValue = this.calculateFairValue(date);
    return currentPrice / fairValue;
  }
}
