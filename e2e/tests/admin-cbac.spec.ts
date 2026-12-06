import { expect, test } from '@playwright/test';
import {
  createCategorizedTicket,
  HW_ADMIN,
  LIC_ADMIN,
  loginAs,
  logout,
  STANDARD_USER,
} from './helpers';

test.describe('Certification-Based Access Control & Status Flow', () => {
  test('isolates HARDWARE tickets from LICENSES admin and lets HARDWARE admin resolve them', async ({
    page,
  }) => {
    const ticketTitle = `E2E CBAC Hardware ${Date.now()}`;

    await loginAs(page, STANDARD_USER.email, STANDARD_USER.password);
    await createCategorizedTicket(page, {
      title: ticketTitle,
      category: 'HARDWARE',
      priority: 'CRITICAL',
      description: 'Automated E2E CBAC isolation and resolution verification.',
    });
    await logout(page);

    await loginAs(page, LIC_ADMIN.email, LIC_ADMIN.password);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Admin Management Board' })).toBeVisible();
    await expect(page.getByText('LICENSES', { exact: true }).first()).toBeVisible();

    await expect(
      page
        .getByTestId('admin-tickets-table')
        .or(page.getByText('No tickets match your certifications.')),
    ).toBeVisible();
    await expect(page.getByText(ticketTitle)).not.toBeVisible();
    await logout(page);

    await loginAs(page, HW_ADMIN.email, HW_ADMIN.password);
    await expect(page).toHaveURL(/\/admin$/);

    const adminTable = page.getByTestId('admin-tickets-table');
    await expect(adminTable).toBeVisible();

    const row = adminTable.locator('tbody tr', { hasText: ticketTitle });
    await expect(row).toBeVisible();
    await expect(row.getByText('Open', { exact: true })).toBeVisible();

    const statusSelect = row.getByTestId('status-select');
    const [patchResponse] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes('/api/tickets/') &&
          res.url().endsWith('/status') &&
          res.request().method() === 'PATCH',
      ),
      statusSelect.selectOption('RESOLVED'),
    ]);

    expect(patchResponse.status()).toBe(200);
    await expect(row.getByText('Resolved', { exact: true })).toBeVisible();
  });
});
