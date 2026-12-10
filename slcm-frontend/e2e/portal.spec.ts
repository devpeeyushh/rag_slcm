import { expect, test } from '@playwright/test';

test.describe('MIT Manipal SLCM Browser Verification', () => {
  test('completes login flow with error handling and redirect to /dashboard', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(`${msg.text()} (${msg.location().url})`);
      }
    });

    await page.goto('/login');
    await expect(
      page.getByRole('heading', { name: /Sign in to your account/i }),
    ).toBeVisible();

    const passwordInput = page.getByLabel(/^Password/i, { exact: false });
    await passwordInput.fill('wrongpass');
    await page.getByRole('button', { name: /^Sign in$/i }).click();

    await expect(
      page.getByText(/Invalid institutional email or password/i),
    ).toBeVisible();

    await page.getByRole('button', { name: /Use sample account/i }).click();
    await page.getByRole('button', { name: /^Sign in$/i }).click();

    await expect(page).toHaveURL(/\/dashboard$/);
    const main = page.getByRole('main');
    await expect(main.getByText(/Aarav Kulkarni/i)).toBeVisible();
    await expect(main.getByText('Semester 5', { exact: true })).toBeVisible();
    await expect(main.getByText(/Seeded Demo Data/i)).toHaveCount(0);
    expect(consoleErrors).toEqual([]);
  });

  test('renders conflicting citations, verifies source URL, and supports chat send + error retry', async ({
    page,
  }) => {
    await page.goto('/chat/conv-makeup-exam');
    const main = page.getByRole('main');
    await expect(
      main.getByText(/Conflicting rules detected across active policy documents/i),
    ).toBeVisible();
    await expect(main.getByRole('link', { name: /Open source/i })).toHaveCount(2);

    // Verify static source citation target resolves with HTTP 200
    const sourceResp = await page.request.get('/policies/POL-ACD-104.html');
    expect(sourceResp.status()).toBe(200);

    // Test Book Flip Policy Folio reader from citation card
    await main.getByRole('button', { name: /Read in Folio/i }).first().click();
    const folioDialog = page.getByRole('dialog', {
      name: /Examination & Grading Handbook/i,
    });
    await expect(folioDialog).toBeVisible();
    await folioDialog.getByRole('button', { name: /Previous/i }).click();
    await expect(folioDialog.getByText(/Folio 1 of 2/i)).toBeVisible();
    await folioDialog.getByRole('button', { name: /^Close/i }).click();
    await expect(folioDialog).not.toBeVisible();

    const composer = main.getByLabel(/Ask a college policy question/i);
    await composer.fill('simulate error');
    await composer.press('Enter');

    await expect(main.getByText(/Failed to send inquiry/i)).toBeVisible();
    await expect(main.getByRole('button', { name: /Retry/i })).toBeVisible();

    await composer.fill('What CGPA is required for Merit-cum-Means scholarship?');
    await composer.press('Enter');

    await expect(main.getByText(/7\.00 or higher/i).first()).toBeVisible({
      timeout: 5000,
    });
    await expect(main.getByText(/POL-FIN-088/i).first()).toBeVisible();
  });

  test('displays responsive mobile layout without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await expect(
      page.getByRole('main').getByText(/Aarav Kulkarni/i),
    ).toBeVisible();

    const overflowDashboard = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowDashboard).toBe(false);

    await page.goto('/chat/conv-attendance-medical');
    await expect(
      page.getByRole('main').getByText(/POL-ACD-104/i).first(),
    ).toBeVisible();

    const overflowChat = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflowChat).toBe(false);
  });

  test('admin document management supports role guard, upload, live polling, retry, and retire', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(`${msg.text()} (${msg.location().url})`);
      }
    });

    // Student cannot access /admin/documents directly without role guard block
    await page.goto('/admin/documents');
    const main = page.getByRole('main');
    await expect(
      main.getByRole('heading', { name: /Administrator access required/i }),
    ).toBeVisible();

    // Switch to Admin role via TopBar preview toggle
    await page.getByRole('button', { name: /^Admin$/i }).click();
    await expect(
      main.getByRole('heading', { name: /College Policy Documents/i }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: /Policy Documents/i }).first(),
    ).toBeVisible();

    // Open Upload modal and upload a TXT document
    await main.getByRole('button', { name: /Upload Document/i }).click();
    const uploadDialog = page.getByRole('dialog', {
      name: /Upload Policy Document/i,
    });
    await expect(uploadDialog).toBeVisible();

    await uploadDialog.locator('#admin-doc-file-input').setInputFiles({
      name: 'placement-guidelines-2027.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Sample Campus Placement Policy 2027'),
    });
    await uploadDialog
      .getByLabel(/Document title/i)
      .fill('Campus Placement Guidelines 2027');
    await uploadDialog
      .getByRole('button', { name: /Upload & Queue Ingestion/i })
      .click();

    await expect(
      main.getByText(/Campus Placement Guidelines 2027/i).first(),
    ).toBeVisible();

    // Wait for 2-second polling to transition uploaded doc to Ready
    await expect(
      main.getByText(/finished indexing and is now Ready/i),
    ).toBeVisible({ timeout: 7000 });

    // Retry failed scholarship doc
    await main.getByRole('button', { name: /^Retry$/i }).click();
    await expect(
      main.getByText(/Re-queued "Merit-cum-Means Scholarship/i),
    ).toBeVisible();

    // Retire an active doc via confirmation dialog
    await main.getByRole('button', { name: /^Retire$/i }).first().click();
    const retireDialog = page.getByRole('dialog', {
      name: /Retire Policy Document\?/i,
    });
    await expect(retireDialog).toBeVisible();
    await retireDialog.getByRole('button', { name: /Retire Document/i }).click();
    await expect(
      main.getByText(/has been retired from active policy retrieval/i),
    ).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
