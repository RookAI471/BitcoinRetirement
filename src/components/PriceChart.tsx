import React, { useMemo, useState } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ReferenceDot, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BitcoinPowerLaw } from '../models/PowerLaw';
import { monthLabel, retirementYearStart, withdrawalRatio } from '../models/PricePath';
import { RETIREMENT_YEARS, RetirementPlan } from '../simulation/retirementPlan';
import { BitcoinPriceData, BitcoinQuote, ChartDataPoint } from '../types/Bitcoin';
import { formatPrice } from '../utils/format';
import MarketDataStatus from './MarketDataStatus';

const MIN_PROJECTION_YEARS = 10;
const PROJECTION_STEP_DAYS = 30;
/** Consecutive observations further apart than this are a gap, not just sparse data. */
const GAP_BREAK_DAYS = 10;
const DAY_MS = 86400000;

/** Standard-deviation lines, top to bottom, fading with distance from the trend. */
const SIGMA_BANDS = [
  { key: 'plus3', sigmas: 3, name: '+3σ', color: '#ff5722', opacity: 0.7, dash: '2 5' },
  { key: 'plus2', sigmas: 2, name: '+2σ', color: '#ff5722', opacity: 0.85, dash: '5 4' },
  { key: 'plus1', sigmas: 1, name: '+1σ', color: '#ff5722', opacity: 1, dash: '7 3' },
  { key: 'minus1', sigmas: -1, name: '−1σ', color: '#4caf50', opacity: 1, dash: '7 3' },
  { key: 'minus2', sigmas: -2, name: '−2σ', color: '#4caf50', opacity: 0.85, dash: '5 4' },
  { key: 'minus3', sigmas: -3, name: '−3σ', color: '#4caf50', opacity: 0.7, dash: '2 5' }
] as const;

interface PriceChartProps {
  history: BitcoinPriceData[];
  quote: BitcoinQuote;
  historyComplete: boolean;
  historyGapAfter?: number | null;
  refreshing: boolean;
  plan: RetirementPlan | null;
}

const powerLawPoint = (date: Date, actualPrice: number | null): ChartDataPoint => ({
  date: date.toISOString().split('T')[0],
  actualPrice,
  powerLawPrice: BitcoinPowerLaw.calculateFairValue(date),
  ...Object.fromEntries(SIGMA_BANDS.map(({ key, sigmas }) => [key, BitcoinPowerLaw.calculateBand(date, sigmas)])),
  timestamp: date.getTime()
});

/**
 * Chart points for the price history, with a null-price break wherever history is missing: after
 * `gapAfter` (a known CSV / live-data discontinuity) and across any stretch over GAP_BREAK_DAYS.
 */
export const historyPoints = (history: BitcoinPriceData[], gapAfter: number | null = null): ChartDataPoint[] => {
  const points: ChartDataPoint[] = [];
  history.forEach((item, index) => {
    const previous = history[index - 1];
    const knownGap = previous !== undefined && previous.timestamp === gapAfter;
    if (previous && (knownGap || item.timestamp - previous.timestamp > GAP_BREAK_DAYS * DAY_MS)) {
      points.push({ ...powerLawPoint(new Date(previous.timestamp + DAY_MS), null), missingHistory: true });
    }
    points.push(powerLawPoint(new Date(item.timestamp), item.price));
  });
  return points;
};

/**
 * Selected test's price on `timestamp`, or null outside retirement. The test sets a price / fair value ratio for each
 * annual withdrawal; between withdrawals the ratio moves steadily (in logs) from one to the next.
 */
export const planPriceFor = (timestamp: number, plan: RetirementPlan): number | null => {
  const date = new Date(timestamp);
  const start = plan.retirementStart;
  if (date.getTime() < start.getTime()) return null;
  const months = (date.getFullYear() - start.getFullYear()) * 12 + (date.getMonth() - start.getMonth());
  const offset = Math.floor(months / 12);
  if (offset >= RETIREMENT_YEARS) return null;
  const [from, to] = [retirementYearStart(start, offset), retirementYearStart(start, offset + 1)];
  const [fromRatio, toRatio] = [withdrawalRatio(from, offset, plan.path), withdrawalRatio(to, offset + 1, plan.path)];
  const elapsed = (date.getTime() - from.getTime()) / (to.getTime() - from.getTime());
  return BitcoinPowerLaw.calculateFairValue(date) * fromRatio * Math.pow(toRatio / fromRatio, elapsed);
};

const formatTooltipDate = (timestamp: number): string =>
  new Date(timestamp).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

const formatSigmas = (sigmas: number): string => `${sigmas < 0 ? '−' : '+'}${Math.abs(sigmas).toFixed(1)}σ`;

/** The two lines either side of `price`, e.g. "Between −2σ ($40K) and −1σ ($80K)". */
export const nearestBands = (price: number, date: Date): string => {
  const lines = [...SIGMA_BANDS.map(({ name, sigmas }) => ({ name: name as string, sigmas: sigmas as number })), { name: 'trend', sigmas: 0 }]
    .sort((a, b) => a.sigmas - b.sigmas)
    .map(line => ({ ...line, price: BitcoinPowerLaw.calculateBand(date, line.sigmas) }));
  const text = (line: { name: string; price: number }) => `${line.name} (${formatPrice(line.price)})`;
  const above = lines.findIndex(line => line.price > price);
  if (above === 0) return `Below ${text(lines[0])}`;
  if (above === -1) return `Above ${text(lines[lines.length - 1])}`;
  return `Between ${text(lines[above - 1])} and ${text(lines[above])}`;
};

const formatPosition = (price: number, date: Date): string =>
  `${BitcoinPowerLaw.getPriceToFairValueRatio(price, date).toFixed(2)}× (${formatSigmas(BitcoinPowerLaw.sigmasFromFairValue(price, date))})`;

const CustomTooltip = ({ active, payload, label }: any) => {
  const point: ChartDataPoint | undefined = active ? payload?.[0]?.payload : undefined;
  if (!point) return null;
  const { actualPrice, withdrawalPlanPrice } = point;
  const date = new Date(label);

  return (
    <div className="chart-tooltip">
      <p className="tooltip-label">{formatTooltipDate(label)}</p>
      {actualPrice !== null && <p style={{ color: '#f7931a' }}>{`Bitcoin price: ${formatPrice(actualPrice)}`}</p>}
      <p style={{ color: '#2196f3' }}>{`Trend: ${formatPrice(point.powerLawPrice)}`}</p>
      {actualPrice !== null && (
        <>
          <p className="tooltip-ratio">{`Position: ${formatPosition(actualPrice, date)}`}</p>
          <p className="tooltip-ratio">{nearestBands(actualPrice, date)}</p>
        </>
      )}
      {actualPrice === null && withdrawalPlanPrice != null && (
        <p style={{ color: '#9c27b0' }}>{`Stress test: ${formatPrice(withdrawalPlanPrice)}`}</p>
      )}
      {point.missingHistory && <p className="tooltip-future">No price data for this period</p>}
    </div>
  );
};

const PriceChart: React.FC<PriceChartProps> = ({ history, quote, historyComplete, historyGapAfter = null, refreshing, plan }) => {
  const now = new Date();
  const fairValue = BitcoinPowerLaw.calculateFairValue(now);
  const priceRatio = quote.price / fairValue;

  // Default view projects 10 years; the full retirement is one click away (a decades-long
  // projection squeezes the price history into a sliver).
  const [showFullRetirement, setShowFullRetirement] = useState(false);
  const lastWithdrawal = plan ? retirementYearStart(plan.retirementStart, RETIREMENT_YEARS - 1) : null;
  // The chart runs to the end of the last retirement year.
  const planEnd = plan ? retirementYearStart(plan.retirementStart, RETIREMENT_YEARS).getTime() - 86400000 : 0;
  const lastHistoryYear = history.length > 0 ? new Date(history[history.length - 1].timestamp).getFullYear() : now.getFullYear();
  const planExtendsBeyondDefault = lastWithdrawal !== null && lastWithdrawal.getFullYear() > lastHistoryYear + MIN_PROJECTION_YEARS;
  const horizonPlanEnd = showFullRetirement ? planEnd : 0;

  const chartData = useMemo(() => {
    const points = historyPoints(history, historyGapAfter);
    if (history.length > 0) {
      const lastTimestamp = history[history.length - 1].timestamp;
      const end = Math.max(
        new Date(lastTimestamp).setFullYear(new Date(lastTimestamp).getFullYear() + MIN_PROJECTION_YEARS),
        horizonPlanEnd
      );
      for (let t = lastTimestamp + PROJECTION_STEP_DAYS * 86400000; t <= end; t += PROJECTION_STEP_DAYS * 86400000) {
        points.push(powerLawPoint(new Date(t), null));
      }
    }
    // Values below a cent break the log scale (very early dates).
    return points.filter(point => (point.actualPrice ?? point.powerLawPrice) >= 0.01);
  }, [history, historyGapAfter, horizonPlanEnd]);

  const horizonEndYear = chartData.length > 0 ? new Date(chartData[chartData.length - 1].timestamp).getFullYear() : null;

  const lastPoint = chartData[chartData.length - 1];

  const chartDataWithPlan = useMemo(
    () => chartData.map(point => ({ ...point, withdrawalPlanPrice: plan ? planPriceFor(point.timestamp, plan) : null })),
    [chartData, plan]
  );

  return (
    <>
      <div className="chart-header">
        <h2>Bitcoin Price and Power Law Model</h2>
        <MarketDataStatus quote={quote} historyComplete={historyComplete} />
        {refreshing && <span className="refresh-indicator" role="status">Refreshing price data…</span>}
        <div className="current-stats">
          <div className="stat">
            <span className="stat-label">Price:</span>
            <span className="stat-value">{formatPrice(quote.price)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Trend:</span>
            <span className="stat-value">{formatPrice(fairValue)}</span>
          </div>
          <div className="stat">
            <span className="stat-label">Position:</span>
            <span className={`stat-value ${priceRatio > 1 ? 'above-fair' : 'below-fair'}`}>{formatPosition(quote.price, now)}</span>
          </div>
        </div>
      </div>

      {plan && planExtendsBeyondDefault && (
        <div className="horizon-toggle-row">
          <button type="button" className="horizon-toggle" onClick={() => setShowFullRetirement(value => !value)}>
            {showFullRetirement ? 'Show next 10 years' : `Show full retirement (through ${lastWithdrawal ? monthLabel(lastWithdrawal) : ''})`}
          </button>
        </div>
      )}
      <div className="chart-wrapper" data-testid="price-chart" data-horizon-end={horizonEndYear ?? undefined}>
        <ResponsiveContainer width="100%" height={700}>
          <LineChart data={chartDataWithPlan} margin={{ top: 20, right: 40, left: 5, bottom: 40 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis
              dataKey="timestamp"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={timestamp => new Date(timestamp).getFullYear().toString()}
              angle={-45}
              textAnchor="end"
              height={80}
              tick={{ fontSize: 12 }}
            />
            <YAxis scale="log" domain={['dataMin', 'dataMax']} tickFormatter={formatPrice} tick={{ fontSize: 12 }} width={60} />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Line type="monotone" dataKey="actualPrice" stroke="#f7931a" strokeWidth={2} dot={false} connectNulls={false} name="Bitcoin price" />
            <Line type="monotone" dataKey="powerLawPrice" stroke="#2196f3" strokeWidth={2} dot={false} strokeDasharray="5 5" name="Trend" />
            {SIGMA_BANDS.map(({ key, name, color, opacity, dash }) => (
              <Line key={key} type="monotone" dataKey={key} stroke={color} strokeOpacity={opacity} strokeWidth={1.5} dot={false} strokeDasharray={dash} name={name} legendType="none" activeDot={false} />
            ))}
            {lastPoint && SIGMA_BANDS.map(({ key, name, color }) => (
              <ReferenceDot key={`${key}-label`} x={lastPoint.timestamp} y={lastPoint[key]} r={0} ifOverflow="visible" label={{ value: name, position: 'right', fill: color, fontSize: 12 }} />
            ))}
            {plan && (
              <Line type="monotone" dataKey="withdrawalPlanPrice" stroke="#9c27b0" strokeWidth={2} dot={false} connectNulls={false} name="Stress test" />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </>
  );
};

export default PriceChart;
