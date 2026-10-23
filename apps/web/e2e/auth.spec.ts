import { expect, test } from '@playwright/test';

const adminUsername = process.env.E2E_ADMIN_USERNAME;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const hasCredentials = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && adminUsername && adminPassword
);

test.describe('authentication flow', () => {
  test.skip(
    !hasCredentials,
    'Requires NEXT_PUBLIC_SUPABASE_URL and E2E_ADMIN_USERNAME/E2E_ADMIN_PASSWORD'
  );

  test('invalid credentials show an error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill('nonexistent.user');
    await page.getByLabel('Password').fill('WrongPassword123!');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByText(/Invalid username or password/)).toBeVisible();
  });

  test('admin signs in and lands on the dashboard or password change', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(adminUsername as string);
    await page.getByLabel('Password').fill(adminPassword as string);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await page.waitForURL(/\/dashboard|\/change-password/, { timeout: 30_000 });
  });
});
