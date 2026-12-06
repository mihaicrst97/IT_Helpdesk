import { expect, Page } from '@playwright/test';

export const STANDARD_USER = {
  email: 'user@helpdesk.local',
  password: 'Password123!',
};

export const HW_ADMIN = {
  email: 'admin.hw@helpdesk.local',
  password: 'Admin123!',
};

export const LIC_ADMIN = {
  email: 'admin.lic@helpdesk.local',
  password: 'Admin123!',
};

export async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

export async function createCategorizedTicket(
  page: Page,
  params: {
    title: string;
    category: string;
    priority: 'LOW' | 'MEDIUM' | 'CRITICAL';
    description: string;
  },
): Promise<void> {
  await page.goto('/tickets/new');

  const categorySelect = page.getByLabel('Category');
  await expect(categorySelect).toBeEnabled();
  await expect(categorySelect.locator('option', { hasText: params.category })).toHaveCount(1);

  await page.getByLabel('Title').fill(params.title);
  await categorySelect.selectOption({ label: params.category });
  await page.getByLabel('Priority').selectOption(params.priority);
  await page.getByLabel('Description').fill(params.description);

  const [response] = await Promise.all([
    page.waitForResponse(
      (res) => res.url().includes('/api/tickets') && res.request().method() === 'POST',
    ),
    page.getByRole('button', { name: 'Submit Ticket' }).click(),
  ]);

  expect(response.status()).toBe(201);
  await expect(page).toHaveURL(/\/dashboard$/);
}
