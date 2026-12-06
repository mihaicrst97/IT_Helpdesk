import { expect, test } from '@playwright/test';
import { loginAs, STANDARD_USER } from './helpers';

test.describe('Authentication & Route Protection', () => {
  test('redirects unauthenticated visitors from protected routes to /login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('displays error alert when credentials are invalid', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(STANDARD_USER.email);
    await page.getByLabel('Password').fill('WrongPassword123!');
    await page.getByRole('button', { name: 'Sign In' }).click();

    await expect(page.getByRole('alert')).toContainText('Invalid email or password');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('logs in standard user, persists JWT, and blocks access to /admin', async ({ page }) => {
    await loginAs(page, STANDARD_USER.email, STANDARD_USER.password);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'My Tickets' })).toBeVisible();

    const storedToken = await page.evaluate(() => localStorage.getItem('helpdesk_token'));
    expect(storedToken).toBeTruthy();

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard$/);
  });
});
