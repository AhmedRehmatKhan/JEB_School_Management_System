import { expect, test } from '@playwright/test';

const hasSupabaseEnv = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);

test('health endpoint responds', async ({ request }) => {
  const response = await request.get('/api/v1/health');
  expect(response.ok()).toBeTruthy();

  const body = await response.json();
  expect(body.success).toBe(true);
  expect(body.data.service).toBe('JEB OS');
  expect(['ok', 'unavailable', 'not_configured']).toContain(body.data.db);
});

test('login page renders the username form', async ({ page }) => {
  await page.goto('/login');

  await expect(page.getByRole('heading', { name: 'Sign in to JEB OS' })).toBeVisible();
  await expect(page.getByLabel('Username')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('unauthenticated users are redirected from /dashboard to /login', async ({ page }) => {
  test.skip(!hasSupabaseEnv, 'Requires Supabase env variables');

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
});

test('root redirects to /login for guests', async ({ page }) => {
  test.skip(!hasSupabaseEnv, 'Requires Supabase env variables');

  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
});
