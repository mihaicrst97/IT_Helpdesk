import { expect, test } from '@playwright/test';
import { createCategorizedTicket, loginAs, STANDARD_USER } from './helpers';

test.describe('Full Ticket Creation Flow', () => {
  test('creates a CRITICAL HARDWARE ticket and renders it on the dashboard', async ({ page }) => {
    const ticketTitle = `E2E Create Ticket ${Date.now()}`;

    await loginAs(page, STANDARD_USER.email, STANDARD_USER.password);
    await expect(page).toHaveURL(/\/dashboard$/);

    await createCategorizedTicket(page, {
      title: ticketTitle,
      category: 'HARDWARE',
      priority: 'CRITICAL',
      description: 'Automated E2E verification for ticket creation flow.',
    });

    const table = page.getByTestId('tickets-table');
    await expect(table).toBeVisible();

    const row = table.locator('tbody tr', { hasText: ticketTitle });
    await expect(row).toBeVisible();
    await expect(row.getByText('HARDWARE', { exact: true })).toBeVisible();
    await expect(row.getByText('CRITICAL', { exact: true })).toBeVisible();
    await expect(row.getByText('Open', { exact: true })).toBeVisible();
  });
});
