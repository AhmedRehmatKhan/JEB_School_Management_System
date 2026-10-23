import { expect, test } from '@playwright/test';

const adminUsername = process.env.E2E_ADMIN_USERNAME;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const hasCredentials = Boolean(adminUsername && adminPassword);

test.describe('academics module', () => {
  test.skip(!hasCredentials, 'Requires E2E admin credentials');

  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Username').fill(adminUsername as string);
    await page.getByLabel('Password').fill(adminPassword as string);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL(/\/dashboard(\/|$)/, { timeout: 30_000 });
  });

  test('admin views classes, sections, and subjects', async ({ page }) => {
    await page.getByRole('link', { name: 'Academics', exact: true }).click();
    await page.waitForURL(/\/dashboard\/academics/);
    await expect(page.getByRole('heading', { name: 'Academics' })).toBeVisible();

    await expect(page.getByRole('cell', { name: 'Class 1', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Class 10', exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Sections/ }).click();
    await expect(page.getByText('Class 1 — A', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Subjects/ }).click();
    await expect(page.getByRole('cell', { name: 'ENG', exact: true })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'MATH', exact: true })).toBeVisible();
  });

  test('duplicate level is rejected by the API without creating a class', async ({ page }) => {
    await page.goto('/dashboard/academics');
    await page.getByLabel('Name', { exact: true }).fill('Class 1 duplicate');
    await page.getByLabel(/Level/).fill('1');
    await page.getByRole('button', { name: 'Add class' }).click();

    await expect(page.locator('[role="alert"]', { hasText: 'already exists' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Class 1 duplicate', exact: true })).toHaveCount(0);
  });
});
