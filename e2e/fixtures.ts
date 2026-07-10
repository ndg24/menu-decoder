import { test as base, expect, type Page } from '@playwright/test';

async function signIn(page: Page, email = 'test-user@example.com') {
  await page.goto('/');

  const [popup] = await Promise.all([
    page.waitForEvent('popup'),
    page.getByText('Sign in with Google').click(),
  ]);

  await popup.waitForLoadState('domcontentloaded');
  await popup.click('#add-account-button');
  await popup.fill('#email-input', email);
  await popup.fill('#display-name-input', 'Test User');
  await popup.click('#sign-in');

  await expect(page.getByTestId('chat-empty-state')).toBeVisible({ timeout: 15000 });
}

export const test = base.extend<{ signedInPage: Page }>({
  signedInPage: async ({ page }, use) => {
    await signIn(page);
    await use(page);
  },
});

export { expect, signIn };
