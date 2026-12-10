import React from 'react';
import { withdrawalRatio } from '../models/PricePath';
import { AdversePath, AdverseScenario, RETIREMENT_YEARS } from '../simulation/retirementPlan';

const COPY: Record<AdversePath, { name: string; detail: string }> = {
  normalRecovery: {
    name: 'Normal recovery from a record low',
    detail: 'You retire into a low as deep as December 2026, the deepest since 2012. Bitcoin then recovers at the slow end of its historical speed.'
  },
  slowRecovery: {
    name: 'Half-speed recovery',
    detail: 'The same start, but the recovery takes twice as long.'
  },
  repeatCrash: {
    name: 'A record crash every four years',
    detail: 'You retire into a low that deep, and Bitcoin falls that far below fair value again every fourth year. Deliberately severe.'
  }
};

const PREVIEW_YEARS = [0, 1, 2, 3, 4];

const AdverseScenarios: React.FC<{ scenarios: AdverseScenario[]; bitcoinAtRetirement: number }> = ({ scenarios, bitcoinAtRetirement }) => (
  <section className="adverse-scenarios" data-testid="adverse-scenarios">
    <h5>⛈️ Adverse scenarios</h5>
    <p>
      Each one keeps the Power Law trend and changes how far below it you sell. They don't change the verdict on this page.
      You would hold {bitcoinAtRetirement.toFixed(2)} BTC at retirement.
    </p>
    <ul>
      {scenarios.map(({ path, result, bitcoinNeeded }) => (
        <li key={path} data-testid={`scenario-${path}`} className={result.passes ? 'scenario--pass' : 'scenario--fail'}>
          <div className="scenario-head">
            <strong>{COPY[path].name}</strong>
            <span className="scenario-result">
              {result.passes
                ? `✅ Funds all ${RETIREMENT_YEARS} years`
                : `⚠️ Lasts ${result.fullyFundedYears} of ${RETIREMENT_YEARS} years`}
            </span>
          </div>
          <p>{COPY[path].detail}</p>
          <p className="scenario-figures">
            First five years: {PREVIEW_YEARS.map(y => `${withdrawalRatio(y, path).toFixed(2)}×`).join(', ')} fair value.
            {bitcoinNeeded !== null && <> Needs <strong>{(Math.ceil(bitcoinNeeded * 100) / 100).toFixed(2)} BTC</strong> with your cash.</>}
          </p>
        </li>
      ))}
    </ul>
  </section>
);

export default AdverseScenarios;
