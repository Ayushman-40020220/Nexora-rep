import { expect, test } from '@playwright/test';

test.describe('Nexora ERP End-to-End Workflows', () => {
  test('dashboard loads executive KPIs and charts with zero errors', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Overview|Good /i }).first()).toBeVisible();
    await expect(page.locator('aside')).toBeVisible();

    // Time range switchers
    for (const label of ['7D', '30D', '90D', '12M']) {
      const btn = page.getByRole('button', { name: label, exact: true });
      if (await btn.count()) {
        await btn.first().click();
      }
    }

    // Recharts SVG containers render
    await expect(page.locator('.recharts-wrapper').first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('CRM creates a deal, adds a note, and converts deal to Sales Order (with duplicate guard)', async ({ page }) => {
    await page.goto('/');
    await page.locator('aside').getByRole('button', { name: /CRM/i }).click();
    await expect(page.getByRole('heading', { name: 'CRM & Pipeline' })).toBeVisible();

    // Open New Deal modal and fill required fields
    await page.getByRole('button', { name: /New Deal/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Create New Deal' })).toBeVisible();
    await page.getByPlaceholder('e.g., Global Telemetry Rollout').fill('E2E Enterprise Rollout');
    await page.getByPlaceholder('Acme Logistics').fill('Playwright Corp');
    await page.getByPlaceholder('50000').fill('42500');
    await page.getByPlaceholder('Jordan Ellis').fill('Morgan QA');
    await page.getByPlaceholder('jordan@acmelogistics.com').fill('morgan@playwright.test');
    await page.getByRole('button', { name: /Create Deal|Save Deal/i }).click();

    await expect(page.getByText('E2E Enterprise Rollout').first()).toBeVisible();

    // Open deal drawer, add a note, and convert to Sales Order
    await page.getByText('E2E Enterprise Rollout').first().click();
    await page.getByPlaceholder('Log a quick call summary or next step…').fill('Verified scope during E2E test.');
    await page.getByRole('button', { name: /^Add$/i }).click();
    await expect(page.getByText('Verified scope during E2E test.')).toBeVisible();

    await page.getByRole('button', { name: /Convert to Order/i }).click();
    await expect(page.getByText(/Sales Order created/i).first()).toBeVisible();

    // Verify duplicate conversion guard when clicking Convert to Order again
    const convertBtn = page.getByRole('button', { name: /Convert to Order/i });
    if (await convertBtn.isVisible()) {
      await convertBtn.click();
      await expect(page.getByText(/Order already exists/i).first()).toBeVisible();
    }
  });

  test('Inventory creates SKU, rejects duplicate SKU, and adjusts stock', async ({ page }) => {
    await page.goto('/');
    await page.locator('aside').getByRole('button', { name: /Inventory/i }).click();
    await expect(page.getByRole('heading', { name: 'Inventory' })).toBeVisible();

    // Create a unique SKU
    const sku = 'NX-E2E-901';
    await page.getByRole('button', { name: /Add Product|New Product|Add SKU/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Add Product / SKU' })).toBeVisible();
    await page.getByPlaceholder('Edge Gateway 500').fill('E2E Sensor Kit');
    await page.locator('[role="dialog"] input').first().fill(sku);
    await page.getByRole('button', { name: /Add Product|Save Product|Create/i }).last().click();

    await expect(page.locator('table').getByText('E2E Sensor Kit', { exact: true })).toBeVisible();

    // Attempt to create duplicate SKU -> rejected with toast error
    await page.getByRole('button', { name: /Add Product|New Product|Add SKU/i }).first().click();
    await page.getByPlaceholder('Edge Gateway 500').fill('Duplicate Test');
    await page.locator('[role="dialog"] input').first().fill(sku.toLowerCase());
    await page.getByRole('button', { name: /Add Product|Save Product|Create/i }).last().click();
    await expect(page.getByText(/Duplicate SKU/i).first()).toBeVisible();
  });

  test('Sales Orders, Invoices, Team, and Analytics render all business views cleanly', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');

    await page.locator('aside').getByRole('button', { name: /Sales/i }).click();
    await expect(page.getByRole('heading', { name: /Sales Orders/i })).toBeVisible();
    await expect(page.locator('table tbody tr').first()).toBeVisible();

    await page.locator('aside').getByRole('button', { name: /Invoices/i }).click();
    await expect(page.getByRole('heading', { name: 'Invoices & Billing' })).toBeVisible();
    await expect(page.locator('table tbody tr').first()).toBeVisible();

    // Invite a team member
    await page.locator('aside').getByRole('button', { name: /Team/i }).click();
    await expect(page.getByRole('heading', { name: 'Team Directory' })).toBeVisible();
    await page.getByRole('button', { name: /Invite Member/i }).first().click();
    await expect(page.getByRole('heading', { name: 'Invite Team Member' })).toBeVisible();
    await page.locator('[role="dialog"] input').nth(0).fill('Alex E2E');
    await page.locator('[role="dialog"] input[type="email"]').fill('alex.e2e@nexora.io');
    await page.getByPlaceholder('Account Executive').fill('QA Engineer');
    await page.getByRole('button', { name: /Send Invite/i }).click();
    await expect(page.getByRole('heading', { name: 'Alex E2E' })).toBeVisible();

    // Analytics charts
    await page.locator('aside').getByRole('button', { name: /Analytics/i }).click();
    await expect(page.getByRole('heading', { name: 'Analytics' })).toBeVisible();
    await expect(page.locator('.recharts-wrapper').first()).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('Command Palette, Theme toggle, Clear All empty states, and Demo Reset work', async ({ page }) => {
    await page.goto('/');

    // Command palette Ctrl+K navigates to Settings
    await page.keyboard.press('Control+k');
    await expect(page.getByPlaceholder(/Search pages, deals, orders/i)).toBeVisible();
    await page.getByPlaceholder(/Search pages, deals, orders/i).fill('Settings');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    // Appearance tab -> Dark mode toggle
    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByRole('button', { name: /Dark/i }).first().click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('button', { name: /Light/i }).first().click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Data & API tab -> Clear All Records -> verify empty state -> Reset Demo Data
    await page.getByRole('button', { name: 'Data & API' }).click();
    await page.getByRole('button', { name: /Clear All Records/i }).click();
    await page.getByRole('button', { name: /Clear Workspace/i }).click();
    await expect(page.getByText(/Workspace cleared/i).first()).toBeVisible();

    await page.locator('aside').getByRole('button', { name: /Overview|Dashboard/i }).first().click();
    await expect(page.getByText('Your Nexora command center is blank')).toBeVisible();

    await page.locator('aside').getByRole('button', { name: /Settings/i }).click();
    await page.getByRole('button', { name: 'Data & API' }).click();
    await page.getByRole('button', { name: /Reset Demo Data/i }).click();
    await page.getByRole('button', { name: /Restore Data/i }).click();
    await expect(page.getByText(/Demo data restored/i).first()).toBeVisible();
  });

  test('mobile viewport renders with zero horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.locator('body')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(overflow).toBe(false);
  });
});
