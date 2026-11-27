import { test as setup, expect } from '@playwright/test';
import fs from 'node:fs';

const authFile = 'playwright/.auth/user.json';

// The customer_token is a JWT that expires 60 minutes after login
const MIN_REMAINING_MINUTES = 10;

function sessionMinutesLeft(): number {
  if (!fs.existsSync(authFile)) {
    return 0;
  }

  const state = JSON.parse(fs.readFileSync(authFile, 'utf8'));
  const token = state.cookies?.find((cookie: { name: string }) => cookie.name === 'customer_token')?.value;

  if (!token) {
    return 0;
  }

  const { exp } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());

  return (exp * 1000 - Date.now()) / 60_000;
}

setup('authenticate', async ({ playwright }) => {
  const minutesLeft = sessionMinutesLeft();

  if (minutesLeft > MIN_REMAINING_MINUTES) {
    console.log(`Saved session still valid for ${Math.floor(minutesLeft)} minutes.`);
    return;
  }

  // Enough time to receive the email and type the code by hand
  setup.setTimeout(6 * 60_000);

  // Headed: reCAPTCHA rejects headless logins, and the OTP is typed by a person
  const browser = await playwright.chromium.launch({ headless: false });
  const context = await browser.newContext({ baseURL: process.env.BASE_URL });
  const page = await context.newPage();

  await page.goto('/login');

  const loginForm = page.getByRole('main');

  await loginForm.getByRole('textbox', { name: 'Email Address', exact: true }).fill(process.env.TEST_USERNAME!);
  await loginForm.getByRole('textbox', { name: 'Password', exact: true }).fill(process.env.TEST_PASSWORD!);
  await loginForm.getByRole('button', { name: 'Sign In', exact: true }).click();

  // 2FA: receive the code by email
  await page.getByRole('button', { name: /Email/ }).click();
  await expect(page.getByRole('textbox', { name: 'Verification code' })).toBeVisible();

  console.log('Enter the emailed verification code in the browser window and click Verify.');

  await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 5 * 60_000 });

  await page.goto('/account');
  await expect(page).not.toHaveURL(/\/login/);

  await context.storageState({ path: authFile });
  await browser.close();
});
