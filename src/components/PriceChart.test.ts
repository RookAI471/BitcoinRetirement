import { BitcoinPowerLaw } from '../models/PowerLaw';
import { PRICE_PATHS, retirementYearStart, withdrawalPrice } from '../models/PricePath';
import { buildRetirementPlan } from '../simulation/retirementPlan';
import { historyPoints, nearestBands, planPriceFor } from './PriceChart';

const day = (iso: string) => Date.parse(`${iso}T00:00:00.000Z`);
const obs = (...dates: string[]) => dates.map(d => ({ date: d, price: 50000, timestamp: day(d) }));

describe('chart history points', () => {
  it('daily and weekly data draw as one line', () => {
    const points = historyPoints(obs('2026-01-01', '2026-01-02', '2026-01-09'));
    expect(points.map(p => p.actualPrice)).toEqual([50000, 50000, 50000]);
  });

  it('a missing stretch gets a null-price break so the line is not drawn across it', () => {
    const points = historyPoints(obs('2024-12-30', '2024-12-31', '2026-01-09', '2026-01-10'));
    expect(points.map(p => p.actualPrice)).toEqual([50000, 50000, null, 50000, 50000]);
    expect(points[2]).toMatchObject({ missingHistory: true, date: '2025-01-01' });
  });

  it('a known CSV / live discontinuity breaks the line even when only a day is missing', () => {
    const history = obs('2026-09-29', '2026-09-30', '2026-10-02');
    expect(historyPoints(history).map(p => p.actualPrice)).toEqual([50000, 50000, 50000]);
    expect(historyPoints(history, day('2026-09-30')).map(p => p.actualPrice)).toEqual([50000, 50000, null, 50000]);
  });
});

describe('nearest bands', () => {
  const date = new Date('2026-12-10T12:00:00Z');

  it.each([
    [48000, /^Between −2σ \(\$40K\) and −1σ \(\$80K\)$/],
    [120000, /^Between −1σ .* and trend /],
    [10000, /^Below −3σ /],
    [5000000, /^Above \+3σ /]
  ])('%d', (price, expected) => expect(nearestBands(price, date)).toMatch(expected));
});

describe('stress test line', () => {
  const inputs = { bitcoinAmount: 1, cashAmount: 0, annualWithdrawal: 60000, yearsUntilRetirement: 0, monthlySavingsEnabled: false, monthlySavingsAmount: 0 };
  const planFor = (path: typeof PRICE_PATHS[number]) => buildRetirementPlan(inputs, new Date(2026, 11, 10), 50000, path);

  it.each(PRICE_PATHS)('%s meets every withdrawal price', path => {
    const plan = planFor(path);
    for (let offset = 0; offset < 30; offset++) {
      const date = retirementYearStart(plan.retirementStart, offset);
      expect(planPriceFor(date.getTime(), plan)! / withdrawalPrice(date, offset, path)).toBeCloseTo(1, 10);
    }
    expect(planPriceFor(plan.retirementStart.getTime() - 1, plan)).toBeNull();
    expect(planPriceFor(retirementYearStart(plan.retirementStart, 30).getTime(), plan)).toBeNull();
  });

  it('lost years never goes below -3 sigma between withdrawals', () => {
    const plan = planFor('lostYears');
    for (let t = plan.retirementStart.getTime(); t < retirementYearStart(plan.retirementStart, 30).getTime(); t += 7 * 86400000) {
      expect(BitcoinPowerLaw.sigmasFromFairValue(planPriceFor(t, plan)!, new Date(t))).toBeGreaterThanOrEqual(-3 - 1e-9);
    }
  });
});
