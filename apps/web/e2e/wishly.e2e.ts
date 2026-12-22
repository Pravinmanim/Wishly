import { expect, test } from '@playwright/test';

test.describe('Wishly MVP End-to-End Smoke Suite', () => {
  test('renders landing page with launch policy wording and navigates to legal pages', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(
      page.getByText('Free during launch', { exact: true }),
    ).toBeVisible();
    const bodyText = (await page.locator('body').textContent()) ?? '';
    expect(bodyText).not.toMatch(
      /free forever|always free|lifetime free|unlimited/i,
    );

    await page.getByRole('link', { name: 'Privacy Policy' }).click();
    await expect(
      page.getByRole('heading', { name: 'Privacy Policy' }),
    ).toBeVisible();
    await expect(page.getByText(/without storing IP addresses/i)).toBeVisible();

    await page.getByRole('link', { name: 'Terms' }).click();
    await expect(
      page.getByRole('heading', { name: 'Terms of Use' }),
    ).toBeVisible();
    await expect(page.getByText(/30 days/i)).toBeVisible();
    await expect(page.getByText(/60 days/i)).toBeVisible();
  });

  test('redirects unauthenticated /app visits to /login and shows unavailable page for invalid tokens', async ({
    page,
  }) => {
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login/);

    await page.goto('/s/invalid-token');
    await expect(
      page.getByRole('heading', { name: 'Surprise unavailable' }),
    ).toBeVisible();
  });

  test('plays complete /demo reveal flow at 360px mobile width and opens sharing modals', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/demo');

    await expect(page.getByText('A surprise for Priya')).toBeVisible();
    await page.getByRole('button', { name: 'Start' }).click();

    await expect(page.getByText('Made just for you, Priya')).toBeVisible();
    await page.getByRole('button', { name: /Tap to open your gift/i }).click();

    // Under reduced motion, opening advances quickly; skip if visible.
    const skipBtn = page.getByRole('button', { name: 'Skip' });
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    }

    await expect(page.getByText('1 / 3')).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Next', exact: true }).click();

    await expect(
      page.getByRole('button', { name: 'Show full letter' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Show full letter' }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();

    await expect(
      page.getByRole('button', { name: 'Create My Wishly Moment ❤️' }),
    ).toBeVisible({ timeout: 10_000 });

    // Verify no horizontal overflow at 360px
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(overflow).toBe(false);

    await page
      .getByRole('button', {
        name: /Or share a “Guess Who Sent This\?” Story card/i,
      })
      .click();
    await expect(
      page.getByRole('heading', { name: 'Guess Who Sent This?' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();
  });
});
