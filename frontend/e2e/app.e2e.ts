import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('ROADWISE AI — Pre-login & Post-login E2E Verification', () => {
  test('Pre-login landing page renders without overflow or errors at 1440px and 390px', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.locator('h1:visible').first()).toBeVisible();
    const overflowDesktop = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowDesktop).toBe(false);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const overflowMobile = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowMobile).toBe(false);
    expect(errors).toEqual([]);
  });

  test('Sign in as Administrator, verify modules, axe scan, and switch to Field Operations Team', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/sign-in');

    // Verify exactly 2 role radio buttons
    const radios = page.getByRole('radio');
    await expect(radios).toHaveCount(2);

    // Axe scan on sign-in
    const signInAxe = await new AxeBuilder({ page }).analyze();
    expect(signInAxe.violations.filter((v) => v.impact === 'critical')).toEqual([]);

    // Sign in as Administrator
    await page.getByRole('button', { name: /Enter Workspace/i }).click();
    await expect(page).toHaveURL(/\/app\/overview/);
    await expect(page.getByText('Maintenance Lifecycle', { exact: true })).toBeVisible();

    // Verify Lenis is not active on /app/*
    const hasLenisClass = await page.evaluate(() =>
      document.documentElement.classList.contains('lenis')
    );
    expect(hasLenisClass).toBe(false);

    // Axe scan on Overview
    const overviewAxe = await new AxeBuilder({ page }).analyze();
    expect(overviewAxe.violations.filter((v) => v.impact === 'critical')).toEqual([]);

    // Navigate through key Administrator modules
    await page.goto('/app/inspections');
    await expect(page.getByRole('heading', { name: 'Inspections & Reports' })).toBeVisible();

    await page.goto('/app/detection');
    await expect(page.getByText(/Development placeholder:/i)).toBeVisible();

    await page.goto('/app/analytics');
    await expect(page.getByRole('heading', { name: 'Analytics & Reports' })).toBeVisible();

    await page.goto('/app/team');
    await expect(page.getByRole('heading', { name: 'Team & Crews' })).toBeVisible();

    // Switch role to Field Operations Team via user menu
    await page.getByRole('button', { name: /Ananya Rao/i }).click();
    await page.getByRole('button', { name: /Field Operations Team/i }).click();
    await expect(page).toHaveURL(/\/app\/overview/);

    // Verify Field Ops cannot access Analytics
    await page.goto('/app/analytics');
    await expect(page.getByText(/You don't have access/i)).toBeVisible();

    // Verify BeforeAfterSlider keyboard operation
    await page.goto('/app/verification');
    const slider = page.getByRole('slider', { name: /Before and after comparison position/i });
    await expect(slider).toBeVisible();
    await slider.focus();
    await page.keyboard.press('Shift+ArrowRight');
    const valAfter = Number(await slider.getAttribute('aria-valuenow'));
    expect(valAfter).toBeGreaterThan(50);
  });

  test('Responsive layout check at tablet (834px) and mobile (390px) without overflow', async ({
    page,
  }) => {
    await page.goto('/sign-in');
    await page.getByRole('button', { name: /Enter Workspace/i }).click();
    await expect(page).toHaveURL(/\/app\/overview/);

    for (const vp of [
      { width: 834, height: 1112 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      for (const path of ['/app/overview', '/app/inspections', '/app/repairs', '/app/roads']) {
        await page.goto(path);
        await expect(page.locator('h1').first()).toBeVisible();
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(overflow, `Horizontal overflow at ${vp.width}px on ${path}`).toBe(false);
      }
    }
  });
});
