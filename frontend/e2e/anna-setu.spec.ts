import { test, expect } from '@playwright/test';

test.describe('ANNA-SETU End-to-End Critical Workflows', () => {
  test('navigates the allocation story, math lab, allocation engine, and copilot', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: /When food is limited, fairness shouldn’t be/,
      })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore ANNA-SETU', exact: true })).toBeVisible();
    const stock = page.getByRole('slider', { name: 'Available food stock in kilograms' });
    await stock.fill('600');
    await expect(page.locator('.story-coverage strong')).toHaveText('100%');
    await stock.fill('0');
    await expect(page.locator('.story-coverage strong')).toHaveText('0%');
    await page.getByRole('button', { name: 'Reset story' }).click();
    await expect(stock).toHaveValue('360');

    // Check mobile viewport (375px) has no horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(hasOverflow).toBe(false);

    // Restore desktop viewport for workspace pages
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/math-lab');
    await expect(page.getByText(/Mathematical Lab/i).first()).toBeVisible();

    await page.goto('/resource-inventory');
    await expect(page.getByLabel('Sort inventory')).toBeVisible();

    await page.goto('/allocation-engine');
    await expect(page.getByRole('button', { name: /Run Multi-Commodity FEFO/i })).toBeVisible();

    // Open Global AI Copilot Drawer
    const copilotBtn = page.getByRole('button', { name: /Open AI Copilot/i });
    await copilotBtn.click();
    await expect(page.getByRole('dialog', { name: /Global AI Copilot/i })).toBeVisible();

    await page.goto('/reports');
    await expect(page.getByRole('button', { name: /CSV/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /Print \/ Save PDF/i })).toBeVisible();
  });
});
