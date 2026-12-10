import React from 'react';
import { STRESS_TESTS } from './StressTests';
import { monthLabel } from '../models/PricePath';
import { RETIREMENT_YEARS, RetirementPlan, SPENDING_GROWTH } from '../simulation/retirementPlan';
import { PlanInputs } from '../simulation/retirementPlan';
import { SmartWithdrawalStrategy } from '../utils/SmartWithdrawalStrategy';
import { formatBtc, formatPrice, formatUsd } from '../utils/format';

interface RetirementAnalysisProps {
  inputs: PlanInputs;
  plan: RetirementPlan;
  livePrice: number;
  historicalYear: number | null;
}

const RetirementAnalysis: React.FC<RetirementAnalysisProps> = ({ inputs, plan, livePrice, historicalYear }) => {
  const yearsAway = inputs.yearsUntilRetirement;
  const startLabel = monthLabel(plan.retirementStart);
  const { result } = plan;
  const testName = STRESS_TESTS[plan.path].name;
  const firstShortfall = result.rows.find(row => row.withdrawalShortfall > 0);
  const lastRow = result.rows[result.rows.length - 1];
  const totalAssets = plan.bitcoinAtRetirement * plan.valuationPrice + inputs.cashAmount;
  const valuationLabel = yearsAway > 0 ? `fair value on 1 ${startLabel}` : 'current price';

  return (
    <>
      <div className="retirement-status">
        <div className="status-header">
          <h4>📊 Retirement Analysis</h4>
          <div className={`status-indicator ${result.passes ? 'can-retire' : 'cannot-retire'}`}>
            {result.passes ? `✅ Passes the ${testName} test` : `⚠️ Doesn't pass the ${testName} test`}
          </div>
          {firstShortfall && (
            <div className="shortfall-banner">
              ⚠️ Withdrawal shortfall detected for {firstShortfall.periodLabel}: requested {formatPrice(firstShortfall.annualWithdrawal)},
              funded {formatPrice(firstShortfall.fundedWithdrawal)}, shortfall {formatPrice(firstShortfall.withdrawalShortfall)}.
            </div>
          )}
        </div>

        {historicalYear !== null && (
          <div className="historical-retirement-info">
            <h5>✨ Historical What-If</h5>
            <p className="historical-note">
              With your current holdings ({formatBtc(inputs.bitcoinAmount)} and {formatUsd(inputs.cashAmount)} cash, no future savings),
              this plan would first have passed the “{testName}” test in <strong data-testid="historical-year">{historicalYear}</strong>.
            </p>
          </div>
        )}

        <div className="status-details">
          <div className="asset-breakdown">
            {inputs.bitcoinAmount > 0 && (
              <div className="asset-item">
                <span className="asset-label">Current Bitcoin Holdings:</span>
                <span className="asset-value">
                  {formatPrice(inputs.bitcoinAmount * livePrice)}
                  <small> ({formatBtc(inputs.bitcoinAmount)} × {formatPrice(livePrice)} today)</small>
                </span>
              </div>
            )}
            {plan.savings.length > 0 && (
              <div className="asset-item">
                <span className="asset-label">Projected Bitcoin from Savings:</span>
                <span className="asset-value">
                  {formatBtc(plan.projectedBitcoin, 4)}
                  <small> ({formatUsd(inputs.monthlySavingsAmount)}/month × {plan.savings.length} months)</small>
                </span>
              </div>
            )}
            <div className="asset-item">
              <span className="asset-label">Bitcoin at Retirement ({startLabel}):</span>
              <span className="asset-value" data-testid="bitcoin-at-retirement-value">
                {formatBtc(plan.bitcoinAtRetirement, 4)}
                <small> × {formatPrice(plan.valuationPrice)} ({valuationLabel}) = {formatPrice(plan.bitcoinAtRetirement * plan.valuationPrice)}</small>
              </span>
            </div>
            <div className="asset-item">
              <span className="asset-label">Cash Holdings:</span>
              <span className="asset-value">{formatPrice(inputs.cashAmount)}</span>
            </div>
            <div className="asset-item total">
              <span className="asset-label">Total Assets at Retirement:</span>
              <span className="asset-value" data-testid="total-assets">{formatPrice(totalAssets)}</span>
            </div>
          </div>

          <div className="withdrawal-analysis">
            <div className="withdrawal-item">
              <span className="withdrawal-label">Annual Withdrawal Need:</span>
              <span className="withdrawal-value">{formatPrice(inputs.annualWithdrawal)} in the first year, rising {SPENDING_GROWTH * 100}% a year</span>
            </div>
            <div className="withdrawal-item">
              <span className="withdrawal-label">Cash Buffer Available:</span>
              <span className="withdrawal-value">{formatPrice(inputs.cashAmount)} (spent first in low-price years)</span>
            </div>
          </div>

          {result.passes ? (
            <div className="already-retired">
              <div className="celebration-message">
                <h4>✅ Passes the {testName} test</h4>
                <p>
                  Your assets fund all {RETIREMENT_YEARS} years in the “{testName}” test, starting {startLabel}.
                </p>
              </div>
            </div>
          ) : (
            <div className="projected-retirement">
              <p className="projection-note">
                Your assets won't fund {RETIREMENT_YEARS} years of withdrawals in the “{testName}” test. Consider adding Bitcoin or
                cash, saving longer, or reducing annual withdrawals. The table below shows the exact year.
              </p>
            </div>
          )}
        </div>
      </div>

      {inputs.bitcoinAmount > 0 && (() => {
        const preview = SmartWithdrawalStrategy.calculateWithdrawal({
          currentBitcoinPrice: livePrice,
          currentDate: new Date(),
          availableCash: inputs.cashAmount,
          availableBitcoin: inputs.bitcoinAmount,
          withdrawalNeeded: inputs.annualWithdrawal
        });
        return (
          <div className="strategy-advice">
            <h4>🧠 Smart Withdrawal Strategy</h4>
            <div className="advice-content">
              <p>{SmartWithdrawalStrategy.getRebalancingAdvice(livePrice, new Date(), inputs.bitcoinAmount, inputs.cashAmount)}</p>
              <div className="withdrawal-preview">
                <h5>If withdrawing {formatUsd(inputs.annualWithdrawal)} today:</h5>
                <div className="preview-details">
                  <div className="preview-item">
                    <span className="preview-label">Strategy:</span>
                    <span className="preview-value">{preview.strategy}</span>
                  </div>
                  <div className="preview-item">
                    <span className="preview-label">Cash Used:</span>
                    <span className="preview-value">{formatUsd(preview.useCashAmount)}</span>
                  </div>
                  <div className="preview-item">
                    <span className="preview-label">Bitcoin Sold:</span>
                    <span className="preview-value">{formatBtc(preview.useBitcoinAmount, 4)}</span>
                  </div>
                  {preview.withdrawalShortfall > 0 && (
                    <div className="preview-item">
                      <span className="preview-label">Withdrawal Shortfall:</span>
                      <span className="preview-value">{formatPrice(preview.withdrawalShortfall)}</span>
                    </div>
                  )}
                  <div className="preview-reasoning">
                    <strong>Reasoning:</strong> {preview.reasoning}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <div className={`simulation-verdict ${result.passes ? 'simulation-verdict--pass' : 'simulation-verdict--fail'}`}>
        <h5>{result.passes ? `✅ ${RETIREMENT_YEARS}-Year Simulation: PASSED` : `⚠️ ${RETIREMENT_YEARS}-Year Simulation: FAILED`}</h5>
        {result.passes ? (
          <p>All {RETIREMENT_YEARS} annual withdrawals are fully funded in the “{testName}” test.</p>
        ) : (
          <p>
            <strong>
              {firstShortfall
                ? `Withdrawal shortfall for ${firstShortfall.periodLabel}: requested ${formatPrice(firstShortfall.annualWithdrawal)}, funded ${formatPrice(firstShortfall.fundedWithdrawal)}.`
                : `Assets are depleted after the withdrawal for ${lastRow.periodLabel}.`}
            </strong>{' '}
            {result.fullyFundedYears} of {RETIREMENT_YEARS} withdrawals are fully funded.
          </p>
        )}
      </div>
    </>
  );
};

export default RetirementAnalysis;
