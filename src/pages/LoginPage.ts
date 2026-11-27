import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class LoginPage extends BasePage {

  protected url = '/login';

  readonly usernameInput: Locator;
  readonly passwordInput: Locator;
  readonly loginButton: Locator;

  constructor(page: Page) {
    super(page);

    const loginForm = page.getByRole('main');

    this.usernameInput = loginForm.getByRole('textbox', {
      name: 'Email Address',
      exact: true,
    });

    this.passwordInput = loginForm.getByRole('textbox', {
      name: 'Password',
      exact: true,
    });

    this.loginButton = loginForm.getByRole('button', {
      name: 'Sign In',
      exact: true,
    });
  }

  async login(username: string, password: string): Promise<void> {
    await this.usernameInput.fill(username);
    await this.passwordInput.fill(password);
    await this.loginButton.click();
  }
}