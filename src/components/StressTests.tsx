import React from 'react';
import { PRICE_PATHS, PricePathId } from '../models/PricePath';
import { DEFAULT_ODDS } from '../hooks/useRetirementPlan';
import { oddsOfLasting, RETIREMENT_YEARS, RetirementPlan } from '../simulation/retirementPlan';

export const STRESS_TESTS: Record<PricePathId, { name: string; detail: string }> = {
  fasterGrowth: {
    name: 'Faster growth',
    detail: 'Bitcoin recovers at the fast end of its historical speed, then grows faster than the Power Law and pulls above it (an exponent of 6.2 instead of 5.69).'
  },
  normalRecovery: {
    name: 'Normal recovery',
    detail: 'Bitcoin recovers all the way to fair value, at the slow end of its historical speed, and stays there.'
  },
  slowRecovery: {
    name: 'Half-speed recovery',
    detail: 'The recovery takes twice as long and settles at 0.84× fair value, the historical median.'
  },
  repeatCrash: {
    name: 'A record crash every four years',
    detail: 'Bitcoin recovers to fair value, then falls back to the record low every fourth year.'
  },
  slowerGrowth: {
    name: 'Slower growth',
    detail: 'The same half-speed recovery, but Bitcoin grows more slowly than the Power Law from here on (an exponent of 4.65 instead of 5.69).'
  },
  neverRecovers: {
    name: 'No recovery',
    detail: 'Bitcoin keeps growing with the Power Law but stays at the record low (0.27× fair value) for good.'
  }
};

interface StressTestsProps {
  plan: RetirementPlan;
  onSelect: (path: PricePathId) => void;
  odds: Record<PricePathId, string>;
  onOddsChange: (odds: Record<PricePathId, string>) => void;
}

const StressTests: React.FC<StressTestsProps> = ({ plan, onSelect, odds, onOddsChange }) => {
  const numericOdds = {} as Record<PricePathId, number>;
  PRICE_PATHS.forEach(path => { numericOdds[path] = odds[path].trim() === '' ? NaN : Number(odds[path]); });
  const lasting = oddsOfLasting(plan.scenarios, numericOdds);
  const total = PRICE_PATHS.reduce((sum, path) => sum + (Number.isFinite(numericOdds[path]) ? numericOdds[path] : 0), 0);
  const isDefault = PRICE_PATHS.every(path => odds[path] === DEFAULT_ODDS[path]);

  return (
    <section className="stress-tests" data-testid="stress-tests">
      <h3>Stress Tests</h3>
      <p>
        Pick a test to use for the verdict, chart and table. Whatever Bitcoin's price is today, each one starts your retirement
        at its lowest point against the Power Law since 2012 (0.27× fair value, December 2026). If you retire later, faster growth starts higher and slower growth starts lower.
      </p>
      <fieldset>
        <legend>Stress test</legend>
        {plan.scenarios.map(({ path, result, bitcoinNeeded }) => {
          const selected = path === plan.path;
          return (
            <div key={path} className={`stress-test${selected ? ' stress-test--selected' : ''}`} data-testid={`test-${path}`}>
              <label className="stress-test-choice">
                <input type="radio" name="stressTest" value={path} checked={selected} onChange={() => onSelect(path)} />
                <span className="stress-test-text">
                  <strong>{STRESS_TESTS[path].name}</strong>
                  <span>{STRESS_TESTS[path].detail}</span>
                  <span className="stress-test-figures">
                    <span className={result.passes ? 'scenario-result--pass' : 'scenario-result--fail'}>
                      {result.passes
                        ? `✅ Funds all ${RETIREMENT_YEARS} years`
                        : `⚠️ Lasts ${result.fullyFundedYears} of ${RETIREMENT_YEARS} years`}
                    </span>
                    {bitcoinNeeded !== null && <> · needs {(Math.ceil(bitcoinNeeded * 100) / 100).toFixed(2)} BTC (assuming $0 cash)</>}
                  </span>
                </span>
              </label>
              <label className="stress-test-odds">
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max="100"
                  step="1"
                  aria-label={`Odds of ${STRESS_TESTS[path].name}, percent`}
                  value={odds[path]}
                  onChange={e => onOddsChange({ ...odds, [path]: e.target.value })}
                />
                %
              </label>
            </div>
          );
        })}
      </fieldset>
      <div className="stress-test-summary" aria-live="polite" data-testid="odds-summary">
        {lasting !== null ? (
          <p>At these odds, there's a <strong>{Math.round(lasting)}%</strong> chance your plan funds all {RETIREMENT_YEARS} years.</p>
        ) : (
          <p className="scenario-result--fail">
            Odds must be zero or more and add up to 100%. They now add up to {Math.round(total * 100) / 100}%.
          </p>
        )}
        <p className="stress-test-note">The starting odds are a judgment, not a calculation. Change them to your own.</p>
        {!isDefault && (
          <button type="button" className="stress-test-reset" onClick={() => onOddsChange(DEFAULT_ODDS)}>Reset odds</button>
        )}
      </div>
    </section>
  );
};

export default StressTests;
