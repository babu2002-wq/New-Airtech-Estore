import { expect, Page } from '@playwright/test';

export class BasePage {

  protected url = '';

  constructor(protected readonly page: Page) { }

  async goto(): Promise<void> {
    await this.page.goto(this.url);
  }

  async getTitle(): Promise<string> {
    return await this.page.title();
  }

  async verifyCurrentUrl(): Promise<void> {
    await expect(this.page).toHaveURL(
      new RegExp(this.url),
    );
  }

  async verifyCurrentUrlContains(value: string): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(value));
  }
}