import path from 'path';
import { test, expect } from './fixtures';

test('uploading a menu photo shows multiple dish cards in one ai bubble', async ({ signedInPage: page }) => {
  await page.route('**/api/analyze-menu', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        dishes: [
          {
            name: 'Pad Thai',
            description: 'Stir-fried rice noodles with egg and tamarind.',
            similar_to: ['Chow mein'],
            flavor_tags: ['savory', 'sweet'],
            image_url: '',
          },
          {
            name: 'Tom Yum',
            description: 'A hot and sour Thai soup.',
            similar_to: ['Hot and sour soup'],
            flavor_tags: ['sour', 'spicy'],
            image_url: '',
          },
          {
            name: 'Green Curry',
            description: 'A coconut-based curry with green chilies.',
            similar_to: ['Yellow curry'],
            flavor_tags: ['spicy', 'creamy'],
            image_url: '',
          },
        ],
      }),
    });
  });

  await page.setInputFiles(
    '[data-testid="input-bar-file-input"]',
    path.join(__dirname, 'fixtures', 'menu-sample.jpg')
  );

  await expect(page.getByAltText('Menu photo')).toBeVisible();

  const bubble = page.getByTestId('message-bubble').filter({ has: page.getByTestId('dish-card') });
  await expect(bubble.getByTestId('dish-card')).toHaveCount(3);
  await expect(bubble).toContainText('Pad Thai');
  await expect(bubble).toContainText('Tom Yum');
  await expect(bubble).toContainText('Green Curry');
});
