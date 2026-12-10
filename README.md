# Bitcoin Retirement Calculator

A retirement planning tool built on Bitcoin's Power Law. Enter your Bitcoin, cash and annual spending, and the calculator tests whether your assets fund 50 years of withdrawals through a choice of stress tests.

## Features

### Power Law chart
- **Price history** from 2012 to today with the Power Law fair value, floor (0.42×) and upper bound (2×)
- **Live quote** from Coinbase, with the data source and age shown next to the price
- **Projection** far enough ahead to cover your whole retirement, with your chosen stress test drawn on the chart

### Retirement test
- **Inputs:** Bitcoin holdings, cash, annual withdrawal, years until retirement
- **50-year verdict:** every annual withdrawal must be fully funded in the chosen stress test (below)
- **Six stress tests:** pick one for the verdict, chart and table; the rest show their result and the Bitcoin they need
- **Odds:** give each test a chance, and see the combined chance your plan lasts
- **Historical what-if:** the first year your *current* holdings would have passed the chosen test
- **Smart withdrawals:** cash is spent first when Bitcoin is cheap relative to fair value, and Bitcoin is sold when it isn't

### Monthly savings
- Optional monthly purchases until retirement, bought at the Power Law fair value each month

## The model

### Power Law
The central curve is the published Santostasi/Perrenod 2026 benchmark:

```
log10 P(t) = -16.509 + 5.690 log10(t)
```

- `P(t)` is the benchmark Bitcoin price in USD
- `t` is days since the Genesis block (January 3, 2009, 18:15:05 UTC)

Bands: **floor** = 0.42 × fair value, **upper bound** = 2 × fair value.

### Withdrawals: the stress tests

Each test sets the price of every withdrawal as a fraction of fair value. All of them open at **0.27**, the lowest daily close against fair value since 2012 (5 December 2026). That figure is fixed rather than read from the market, so the verdict doesn't get harsher after a crash or easier near a top.

| Test | Price path | Starting odds | BTC needed* |
|---|---|---|---|
| Faster growth | Half the (log) gap to fair value closes every 8 months. A cautious stand-in for upside | 8% | 4.66 |
| Normal recovery | Half the (log) gap to 0.76 closes every 13 months | 40% | 5.63 |
| **Half-speed recovery** (default) | Half the (log) gap to 0.76 closes every 26 months | 27% | 6.30 |
| A record crash every four years | 0.27, 0.45, 0.60, 0.76, repeating | 5% | 6.63 |
| No recovery | 0.27 every year | 8% | 9.86 |
| Slower growth | Price grows from the record low with an exponent of 4.4 instead of 5.69, and never catches up | 12% | 13.10 |

\* $100,000 a year for 50 years from January 2027, no cash.

- **0.76** is about 10% below the historical median price-to-fair-value ratio (0.84, 2012 through September 2026).
- **8 and 13 months** are the fast and slow ends of the recovery speed measured on 2010–2026 history.
- **The odds are a judgment, not a calculation,** and you can change them. The combined figure adds up the odds of the tests your plan passes.
- **Slower growth** is measured from December 2026, so later retirements start further below the trend. Savings are still bought at fair value.

No retirement year is priced above fair value. Retirement starts on the first of next month, plus the years until retirement (set 0 years on 24 October and retirement starts 1 November). Each retirement year has one withdrawal, taken on its first day to cover the next 12 months.

### Savings
Monthly savings buy Bitcoin at that month's fair value, on the first of each month from next month until retirement starts: 12 purchases per year of saving.

### Scope
- No taxes are modeled.
- Cash earns nothing.
- The stress tests are planning rules, not forecasts.

## Privacy

- **No data storage:** your inputs are never saved or sent anywhere
- **Client-side only:** all calculations run in your browser
- **No tracking:** no analytics, no cookies
- **Open source:** you can verify all of this in the code

**Data the app uses:**
- Historical Bitcoin prices, bundled with the app (`public/bitcoin-historical-data.csv`)
- The current price and recent daily closes from Coinbase, fetched through the site's own `/api/bitcoin-data` function, so your browser contacts no third party
- Your inputs, processed locally and never transmitted

## Getting started

### Prerequisites
- Node.js 22
- npm

### Install and run
```bash
git clone https://github.com/nostrgamer/BitcoinRetirement.git
cd BitcoinRetirement
npm ci
npm start
```
Open [http://localhost:3000](http://localhost:3000). Without the Netlify function running, the app uses the bundled price history.

### Production build
```bash
npm run build
```
Deploys to Netlify as configured in `netlify.toml` (static site + `netlify/functions/bitcoin-data.js`).

### Refreshing the price history
The bundled CSV is extended from Coinbase daily closes. Run this roughly once a year:
```bash
node scripts/refresh-history.mjs
```
It appends closes through the last full month, then regenerates `netlify/functions/lib/baseline.js` (which tells the function how far back to fetch) and `src/models/historicalStats.json` (the historical figures shown in the app). The function can bridge up to four 290-day windows (about 3 years) past the CSV; beyond that the app shows "Price history incomplete".

## Testing

All verification runs locally:
```bash
./VERIFY.sh            # npm ci, type check, unit tests, build, Playwright
./VERIFY.sh --skip-install
```
Set `PLAYWRIGHT_PORT` if port 3210 is taken. The Playwright suite includes a golden test (`golden/v3-stress-tests.json`) that locks the default test's 50-year table and every test's result for 20 scenarios at a pinned date. Any change to those numbers has to be deliberate.

## Project structure

```
src/
├── components/
│   ├── BitcoinChart.tsx          # Page: composes the pieces below
│   ├── PriceChart.tsx            # Stats header + Power Law chart + stress test line
│   ├── RetirementInputsPanel.tsx # Inputs, validation messages, savings
│   ├── StressTests.tsx           # Stress test choice, results and odds
│   ├── RetirementAnalysis.tsx    # Verdict, what-if, assets
│   ├── WithdrawalTable.tsx       # Year-by-year table
│   └── MarketDataStatus.tsx      # Quote source / freshness badge
├── hooks/
│   ├── useMarketData.ts          # Loads and refreshes price data
│   └── useRetirementPlan.ts      # Inputs → validated plan
├── models/
│   ├── PowerLaw.ts               # Power Law curve and bands
│   ├── PricePath.ts              # Stress test, purchase and valuation prices
│   └── historicalStats.json      # Generated historical figures
├── simulation/
│   ├── retirementPlan.ts         # Savings projection + 50-year simulation
│   └── validation.ts             # Input validation
├── services/BitcoinAPI.ts        # Bundled CSV + /api/bitcoin-data
└── utils/                        # Withdrawal strategy, formatting
netlify/functions/                # Same-origin Coinbase proxy
scripts/refresh-history.mjs       # Price history refresh
public/bitcoin-historical-data.csv
```

## License

Free and open source software, released under the [MIT License](LICENSE).

## Disclaimer

This tool is for educational and informational purposes only and is not financial advice.
