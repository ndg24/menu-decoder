import { test, expect } from './fixtures';

test('shows a rate-limit message on 429', async ({ signedInPage: page }) => {
  await page.route('**/api/ask-dish', (route) => route.fulfill({ status: 429, contentType: 'application/json', body: '{}' }));

  await page.getByTestId('input-bar-textarea').fill('what is miso?');
  await page.getByTestId('input-bar-send-button').click();

  await expect(page.getByText("You've reached your daily limit. Come back tomorrow!")).toBeVisible();
});

test('shows a food-guardrail message on 400', async ({ signedInPage: page }) => {
  await page.route('**/api/ask-dish', (route) => route.fulfill({ status: 400, contentType: 'application/json', body: '{}' }));

  await page.getByTestId('input-bar-textarea').fill('who is the president?');
  await page.getByTestId('input-bar-send-button').click();

  await expect(page.getByText('I can only help with food and menu questions!')).toBeVisible();
});

test('shows a generic error message on 500', async ({ signedInPage: page }) => {
  await page.route('**/api/ask-dish', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }));

  await page.getByTestId('input-bar-textarea').fill('what is miso?');
  await page.getByTestId('input-bar-send-button').click();

  await expect(page.getByText('Something went wrong. Please try again.')).toBeVisible();
});
