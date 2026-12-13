import { test, expect } from '@playwright/test';

test.describe('ANNA-SETU End-to-End Critical Workflows', () => {
  test('navigates public landing, opening slides, math lab, allocation engine, and copilot', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(
      page.getByRole('heading', {
        name: 'WHAT IF THE FOOD WE HAVE COULD REACH EVERYONE WHO NEEDS IT?',
      })
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Discover the Mission' })).toBeVisible();

    // Verify Slide 1 image loaded without error
    const img1Loaded = await page
      .locator('img[src="/images/hero-slide-1.jpg"]')
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
    expect(img1Loaded).toBe(true);

    // Switch to Slide 2
    await page.getByRole('button', { name: 'Next slide' }).click();
    await expect(
      page.getByRole('heading', {
        name: 'WHAT IF MATHEMATICS COULD MAKE HUMANITARIAN AID FAIRER?',
      })
    ).toBeVisible();
    await expect(page.getByRole('link', { name: 'Enter Command Centre' })).toBeVisible();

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
