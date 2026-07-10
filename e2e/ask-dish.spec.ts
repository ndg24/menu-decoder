import { test, expect } from './fixtures';

test('asking about a dish shows a dish card, and tapping it opens the detail sheet', async ({ signedInPage: page }) => {
  await page.route('**/api/ask-dish', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        name: 'Miso',
        description: 'A fermented soybean paste used in Japanese cooking.',
        similar_to: ['Doenjang', 'Soy sauce'],
        flavor_tags: ['umami', 'salty'],
        image_url: '',
      }),
    });
  });

  await page.getByTestId('input-bar-textarea').fill('what is miso?');
  await page.getByTestId('input-bar-send-button').click();

  const dishCard = page.getByTestId('dish-card');
  await expect(dishCard).toBeVisible();
  await expect(dishCard).toContainText('Miso');

  await dishCard.click();

  const sheet = page.getByTestId('detail-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('Miso');
  await expect(sheet).toContainText('A fermented soybean paste');

  await page.getByTestId('detail-sheet-close').click();
  await expect(sheet).not.toBeVisible();
});
