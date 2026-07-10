import { test, expect, signIn } from './fixtures';

test('signs in via the emulator popup and shows the chat screen', async ({ page }) => {
  await signIn(page);

  await expect(page.getByTestId('chat-empty-state')).toBeVisible();
  await expect(page.getByText('Menu Decoder')).toBeVisible();
});

test('signs out and returns to the sign-in screen', async ({ signedInPage: page }) => {
  await page.getByLabel('Sign out').click();

  await expect(page.getByText('Sign in with Google')).toBeVisible();
});
