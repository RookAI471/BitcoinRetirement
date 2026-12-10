import { expect, test } from '@playwright/test';
import { fairValue, LIVE_PRICE, mockMarket, retirementYear, setInputs, usd } from './fixtures';

const withdrawalRows = (page: import('@playwright/test').Page) =>
  page.locator('.projection-table tbody tr:not([data-phase="ACCUMULATION"])');

test.describe('retirement plan (stress tests)', () => {
  test.beforeEach(async ({ page }) => {
    await mockMarket(page);
    await page.goto('/');
    await expect(page.getByText('Retirement Inputs')).toBeVisible();
  });

  test('withdrawal rows follow the default half-speed recovery, starting at the record low', async ({ page }) => {
    await setInputs(page, { bitcoin: '4', cash: '0', withdrawal: '60000', years: '0' });
    const rows = withdrawalRows(page);
    for (let i = 0; i < 5; i++) {
      const ratio = 0.84 * (0.27 / 0.84) ** (0.5 ** ((i * 12) / 26));
      const cells = rows.nth(i).locator('td');
      await expect(cells.nth(0)).toContainText(`Nov ${2026 + i} – Oct ${2027 + i}`);
      await expect(cells.nth(1)).toHaveText(i === 0 ? '🏠 RETIRE' : '💸 SPEND');
      await expect(cells.nth(2)).toHaveText(`${ratio.toFixed(2)}× fair value`);
      await expect(cells.nth(3)).toHaveText(usd(fairValue(retirementYear(i)) * ratio));
    }
    await expect(page.locator('.projection-table')).not.toContainText(/Cycle|Bear|Bull/);
  });

  test('choosing a test changes the verdict and table', async ({ page }) => {
    await setInputs(page, { bitcoin: '4.2', cash: '0', withdrawal: '60000', years: '0' });
    await expect(page.getByText(/starting Nov 2026/)).toBeVisible();
    await expect(page.getByRole('radio', { name: /Half-speed recovery/ })).toBeChecked();
    await expect(page.getByText('✅ Passes the Half-speed recovery test').first()).toBeVisible();

    await page.getByRole('radio', { name: /No recovery/ }).check();
    await expect(page.getByText(/30-Year Simulation: FAILED/)).toBeVisible();
    await expect(page.getByTestId('test-neverRecovers')).toContainText(/Lasts \d+ of 30 years · needs \d+\.\d\d BTC \(assuming \$0 cash\)/);
    await expect(withdrawalRows(page).nth(2).locator('td').nth(3)).toHaveText(usd(fairValue(retirementYear(2)) * 0.27));

    await page.getByRole('radio', { name: /Normal recovery/ }).check();
    await expect(page.getByText(/30-Year Simulation: PASSED/)).toBeVisible();
  });

  test('a pass in the mildest test never reads as "you can retire"', async ({ page }) => {
    await setInputs(page, { bitcoin: '3.2', cash: '0', withdrawal: '60000', years: '0' });
    await page.getByRole('radio', { name: /Faster growth/ }).check();
    await expect(page.getByText('✅ Passes the Faster growth test').first()).toBeVisible();
    await expect(page.getByTestId('odds-summary')).toContainText('lasts 30 years: 8%');
    await expect(page.locator('.chart-container')).not.toContainText(/can retire|Ready to Retire|Congratulations/i);
  });

  test('odds: start at 100%, add up the passing tests, and reject a bad total', async ({ page }) => {
    const summary = page.getByTestId('odds-summary');
    await setInputs(page, { bitcoin: '4.2', cash: '0', withdrawal: '60000', years: '0' });
    await expect(summary).toContainText('lasts 30 years: 73%'); // faster 8 + normal 40 + half-speed 25
    await setInputs(page, { bitcoin: '20', cash: '0', withdrawal: '60000', years: '0' });
    await expect(summary).toContainText('lasts 30 years: 95%');
    await expect(page.getByTestId('test-slowerGrowth')).toContainText('90% confidence');
    await expect(page.getByTestId('test-broken')).toContainText('Not tested');
    const odds = page.getByLabel('Odds of No recovery, percent');
    await odds.fill('20');
    await expect(summary).toContainText('They now add up to 117%');
    await expect(page.getByRole('radio', { name: /Half-speed recovery/ })).toBeChecked();
    await page.getByRole('button', { name: 'Reset odds' }).click();
    await expect(odds).toHaveValue('3');
    await expect(summary).toContainText('lasts 30 years: 95%');
  });

  test('stress tests fit a phone screen', async ({ page }) => {
    await setInputs(page, { bitcoin: '4.2', cash: '0', withdrawal: '60000', years: '0' });
    const box = page.getByTestId('stress-tests');
    for (const width of [375, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await expect(box).toBeVisible();
      // Every control must sit inside the panel, not just avoid widening it.
      expect(await box.evaluate(el => {
        const right = el.getBoundingClientRect().right;
        return Array.from(el.querySelectorAll('*')).every(child => child.getBoundingClientRect().right <= right + 1);
      })).toBe(true);
    }
  });

  test('σ lines are labelled on the chart, and the header and legend stay short', async ({ page }) => {
    await expect(page.locator('.current-stats .stat')).toHaveCount(3);
    const distance = Math.log10(LIVE_PRICE / fairValue(new Date('2026-10-24T12:00:00Z'))) / 0.3;
    await expect(page.locator('.current-stats')).toContainText(`−${Math.abs(distance).toFixed(1)}σ`);
    const chart = page.locator('.chart-wrapper');
    for (const line of ['+3σ', '+2σ', '+1σ', '−1σ', '−2σ', '−3σ']) {
      await expect(chart.locator('svg text', { hasText: line })).toHaveCount(1);
    }
    await expect(page.locator('.recharts-legend-item')).toHaveCount(3);
    await expect(page.locator('.chart-container')).not.toContainText(/0\.42/);
  });

  test('chart tooltip fits on a phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 1300 });
    const chart = page.locator('.chart-wrapper');
    await chart.scrollIntoViewIfNeeded();
    const box = (await chart.boundingBox())!;
    for (const across of [0.35, 0.6, 0.8]) {
      await page.mouse.move(box.x + box.width * across, box.y + 200);
      await expect.poll(async () => {
        const tip = await page.locator('.chart-tooltip').boundingBox();
        return tip !== null && tip.x >= 0 && tip.x + tip.width <= 390;
      }).toBe(true);
    }
  });

  test('cash-only portfolio gets a verdict', async ({ page }) => {
    await setInputs(page, { bitcoin: '0', cash: '190000', withdrawal: '60000', years: '0' });
    await expect(page.getByText(/30-Year Simulation: FAILED/)).toBeVisible();
    await expect(page.getByText(/3 of 30 withdrawals are fully funded/)).toBeVisible();
  });

  test('Bitcoin-at-retirement value and Total Assets agree (no cash)', async ({ page }) => {
    for (const years of ['0', '10']) {
      await setInputs(page, { bitcoin: '2', cash: '0', withdrawal: '60000', years });
      const valueText = await page.getByTestId('bitcoin-at-retirement-value').textContent();
      const product = (valueText || '').split('=').pop()?.trim();
      await expect(page.getByTestId('total-assets')).toHaveText(product as string);
    }
    // Retiring now values BTC at the live price; later starts use fair value on the start date.
    await setInputs(page, { bitcoin: '2', cash: '0', withdrawal: '60000', years: '10' });
    await expect(page.getByTestId('bitcoin-at-retirement-value')).toContainText('fair value on 1 Nov 2036');
    await setInputs(page, { bitcoin: '2', cash: '0', withdrawal: '60000', years: '0' });
    await expect(page.getByTestId('bitcoin-at-retirement-value')).toContainText('current price');
    await expect(page.getByTestId('bitcoin-at-retirement-value')).toContainText(`$${(2 * LIVE_PRICE / 1000).toFixed(0)}K`);
  });

  test('chart shows 10 years by default and the full retirement on request', async ({ page }) => {
    const horizon = async () => Number(await page.getByTestId('price-chart').getAttribute('data-horizon-end'));
    await setInputs(page, { bitcoin: '3', cash: '0', withdrawal: '60000', years: '0' });
    expect(await horizon()).toBeLessThanOrEqual(2037);
    await page.getByRole('button', { name: /Show full retirement \(through Nov 2055\)/ }).click();
    for (const years of [0, 10, 40, 50]) {
      await setInputs(page, { bitcoin: '3', cash: '0', withdrawal: '60000', years: String(years) });
      expect(await horizon()).toBeGreaterThanOrEqual(2026 + years + 29);
    }
    await page.getByRole('button', { name: 'Show next 10 years' }).click();
    expect(await horizon()).toBeLessThanOrEqual(2037);
  });

  test('savings: one retirement-years input, no Double Down, purchases stop at retirement', async ({ page }) => {
    await expect(page.getByLabel(/Years Until Retirement/i)).toHaveCount(1);
    await setInputs(page, { bitcoin: '0.5', cash: '0', withdrawal: '60000', years: '10', savings: '1000' });
    await expect(page.getByText(/Double Down/i)).toHaveCount(0);
    await expect(page.getByText('$120,000 over 120 months')).toBeVisible(); // Nov 2026 – Oct 2036
    const saveRows = page.locator('.projection-table tbody tr[data-phase="ACCUMULATION"]');
    await expect(saveRows).toHaveCount(10);
    await expect(saveRows.first().locator('td').first()).toContainText('Nov 2026 – Oct 2027');
    await expect(saveRows.last().locator('td').first()).toContainText('Nov 2035 – Oct 2036');
    await expect(withdrawalRows(page).first().locator('td').first()).toContainText('Nov 2036 – Oct 2037');
  });

  test('historical what-if shows a year computed from current holdings only', async ({ page }) => {
    await setInputs(page, { bitcoin: '10', cash: '0', withdrawal: '60000', years: '0', savings: '5000' });
    await expect(page.getByTestId('historical-year')).toHaveText(/^20\d\d$/);
    await expect(page.getByText(/no future savings/)).toBeVisible();
  });

  test('validation: blocking errors hide the analysis; large values only warn', async ({ page }) => {
    await setInputs(page, { bitcoin: '1', cash: '0', withdrawal: '', years: '0' });
    await expect(page.getByRole('alert')).toContainText('Annual withdrawal is required');
    await expect(page.locator('.retirement-status')).toHaveCount(0);

    await setInputs(page, { bitcoin: '1', cash: '0', withdrawal: '60000', years: '2.5' });
    await expect(page.getByRole('alert')).toContainText('whole number');

    await setInputs(page, { bitcoin: '1000.01', cash: '0', withdrawal: '60000', years: '0' });
    await expect(page.getByText(/above 1,000 BTC/)).toBeVisible();
    await expect(page.locator('.retirement-status')).toHaveCount(1);
  });

  test('page text: no "$$", no inflation or real-terms wording', async ({ page }) => {
    await setInputs(page, { bitcoin: '1', cash: '50000', withdrawal: '60000', years: '5', savings: '500' });
    await expect(page.locator('.retirement-status')).toBeVisible();
    const html = await page.content();
    expect(html).not.toContain('$$');
    expect(html).not.toMatch(/inflation|real terms|purchasing power/i);
    // Whole-dollar prices in the table (no "$49,595.656"-style decimals).
    await expect(page.locator('.projection-table')).not.toContainText(/\$[\d,]+\.\d/);
  });
});

test('5-minute refresh keeps inputs, focus and scroll position', async ({ page }) => {
  const calls = await mockMarket(page, { installClock: true });
  await page.goto('/');
  await expect(page.getByText('Retirement Inputs')).toBeVisible();
  await setInputs(page, { bitcoin: '1.234', cash: '5000', withdrawal: '60000', years: '3' });
  await page.locator('#cashAmount').focus();
  await page.evaluate(() => window.scrollTo(0, 900));
  const scrollBefore = await page.evaluate(() => window.scrollY);
  const callsBefore = calls.api;

  await page.clock.runFor(5 * 60 * 1000 + 1000);
  await expect.poll(() => calls.api).toBeGreaterThan(callsBefore);
  await expect(page.getByText('Loading Bitcoin data...')).toHaveCount(0);

  await expect(page.locator('#bitcoinAmount')).toHaveValue('1.234');
  await expect(page.locator('#cashAmount')).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore);
});

test.describe('outside UTC', () => {
  test.use({ timezoneId: 'America/Los_Angeles' });

  test('retirement still starts on the first of next month in local time', async ({ page }) => {
    await mockMarket(page);
    await page.goto('/');
    await setInputs(page, { bitcoin: '4.2', cash: '0', withdrawal: '60000', years: '0' });
    await expect(withdrawalRows(page).first().locator('td').first()).toContainText('Nov 2026 – Oct 2027');
    await expect(page.getByText(/starting Nov 2026/)).toBeVisible();
  });
});
