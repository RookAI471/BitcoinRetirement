# Retirement Calculator – Test Plan

Everything runs locally with `./VERIFY.sh` (type check, unit tests, build, Playwright). No CI.

## 1. Power Law — `src/models/PowerLaw.test.ts`
- Fair value = 10 ** (-16.509 + 5.690 × log10(days since genesis)); regression values across history and the retirement horizon
- Lines at ±1σ, ±2σ and ±3σ (σ = 0.30 in log10): 0.126×, 0.251×, 0.501×, 1.995×, 3.981× and 7.943× fair value

## 2. Stress tests and simulation — `src/simulation/retirementPlan.test.ts`
| Check | Expectation |
|---|---|
| Price paths | Seven tests, opening at 0.27× fair value (faster and slower growth drift from it for later retirements); only faster growth goes above fair value; half-speed recovery is the default |
| Odds | Start at 100%; confidence = odds of the passing tests, at most 95% at the starting odds because 5% is Bitcoin breaking; blank, negative or non-100% totals are refused |
| Reference fixtures | $100k rising 3% a year for 30 years, BTC only, from 1 Jan 2027: BTC needed for each test matches the closed-form sum |
| Start date | Retirement starts on the first of next month + N years (December rolls into January); retirement year k starts on the same day k years later |
| Funded-year count | Consecutive fully funded withdrawals; a partly funded year doesn't count (BTC-only, cash-only, mixed, cash running out mid-year, first-year shortfall, all 30) |
| Lost years | Slides from 0.27× to −3σ over four years, then recovers at half speed to 0.84× |
| No recovery vs half-speed | No recovery doesn't outlast half-speed recovery for the portfolios tested |
| Savings dates | Monthly buys from next month until the month before retirement starts (12N purchases); priced at monthly fair value; projected BTC = sum of buys |
| Valuation | Live price when retiring now; fair value on the retirement start date otherwise |
| Cash-only | Gets a verdict |
| Historical what-if | Earliest passing year with current holdings; every earlier year fails |

## 3. Validation — `src/simulation/validation.test.ts`
Blocking: empty, non-numeric, negative, zero withdrawal, fractional or >50 years, no assets. Warnings only: >1,000 BTC, >$10M/yr (boundaries 1000 / 1000.01 and 10M / 10M+1).

## 4. Historical figures — `src/models/historicalStats.test.ts`
`historicalStats.json` must match the bundled CSV (extremes and dates, % of days below/above fair value).

## 5. Market data — `src/services/*.test.ts`
CSV parsing and merge; same-origin function: validation, timeouts, fallbacks, window count from the CSV baseline (capped at 4), `coverage.complete` false on cap or failed window.

## 6. Browser — `e2e/`
| Spec | Covers |
|---|---|
| `retirement-plan.spec.ts` | Default-test rows (incl. RETIRE row), choosing a test, odds, phone width, cash-only, Total Assets consistency, chart horizon for retire-in 0/10/40/50, one years input, no Double Down, savings stop at retirement, what-if, validation, no "$$" or inflation wording, 5-minute refresh keeps inputs/focus/scroll |
| `golden-v3.spec.ts` | Default test's table + every test's result for 20 scenarios at 2026-10-24 (`golden/v3-stress-tests.json`); re-record only with `GOLDEN_WRITE=1` and a stated reason |
| `retirement-withdrawal-shortfall.spec.ts` | Shortfalls are shown, never counted as funded |
| `live-market-data.spec.ts` | Same-origin live data and fallback provenance (live tests need `PLAYWRIGHT_LIVE_DATA`) |
