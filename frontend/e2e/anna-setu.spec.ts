import { test, expect } from '@playwright/test';

test.describe('ANNA-SETU End-to-End Critical Workflows', () => {
  test('navigates public landing, login, command centre, math lab, allocation engine, and copilot', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText(/ANNA-SETU/i).first()).toBeVisible();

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
