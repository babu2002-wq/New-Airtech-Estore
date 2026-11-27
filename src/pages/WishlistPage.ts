import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { HeaderComponent } from './components/HeaderComponent';
import { MiniCartComponent } from './components/MiniCartComponent';

/** Logged-in customer's wish list (/account/wishlist). */
export class WishlistPage extends BasePage {

    protected url = '/account/wishlist';

    readonly header: HeaderComponent;
    readonly miniCart: MiniCartComponent;

    readonly heading: Locator;
    readonly savedCountText: Locator;
    readonly backToAccountLink: Locator;

    constructor(page: Page) {
        super(page);

        this.header = new HeaderComponent(page);
        this.miniCart = new MiniCartComponent(page);

        const main = page.getByRole('main');

        this.heading = main.getByRole('heading', { name: 'My Wish List', level: 1 });
        this.savedCountText = main.getByText(/^\d+ items? saved$/);
        this.backToAccountLink = main.getByRole('link', { name: 'Back to Account' });
    }

    async gotoWishlist(): Promise<void> {
        await this.page.goto(this.url);

        await expect(this.heading).toBeVisible();
        await expect(this.savedCountText).toBeVisible();
    }

    /** Product link of a wish-list item (the card with image, heading, price and Add to Cart). */
    itemLink(productName: string): Locator {
        return this.page.getByRole('main').getByRole('link').filter({
            has: this.page.getByRole('heading', { name: productName, exact: true }),
        });
    }

    /** Whole wish-list entry: product link plus its Qty, Edit and Remove controls. */
    item(productName: string): Locator {
        return this.itemLink(productName).first().locator('..');
    }

    async getSavedCount(): Promise<number> {
        return Number((await this.savedCountText.textContent())?.match(/\d+/)?.[0]);
    }

    async getItemQuantity(productName: string): Promise<number> {
        const text = await this.item(productName).getByText(/^Qty:/).textContent();

        return Number(text?.replace(/\D/g, ''));
    }

    async getItemPrice(productName: string): Promise<number> {
        const text = await this.itemLink(productName).first().getByText(/^\$[\d,]+\.\d{2}$/).textContent();

        return Number(text?.replace(/[$,]/g, ''));
    }

    async addItemToCart(productName: string): Promise<void> {
        await this.itemLink(productName).first().getByRole('button', { name: 'Add to Cart' }).click();
    }

    async openItem(productName: string): Promise<void> {
        await this.itemLink(productName).first().getByRole('heading').click();
    }

    async editQuantity(productName: string, increaseBy: number, action: 'Save' | 'Cancel'): Promise<void> {
        const item = this.item(productName);

        await item.getByRole('button', { name: 'Edit' }).click();

        const increase = item.getByRole('button', { name: `Increase quantity of ${productName}` });

        for (let i = 0; i < increaseBy; i++) {
            await increase.click();
        }

        await item.getByRole('button', { name: action, exact: true }).click();

        await expect(item.getByRole('button', { name: 'Edit' })).toBeVisible();
    }

    async removeItem(productName: string): Promise<void> {
        const countBefore = await this.itemLink(productName).count();

        await this.item(productName).getByRole('button', { name: 'Remove' }).click();

        // The list refreshes a few seconds after the server confirms the removal
        await expect(this.itemLink(productName)).toHaveCount(countBefore - 1, { timeout: 20_000 });
    }

    /**
     * Test cleanup: removes every entry for the product, leaving other items alone.
     * Reloads before each attempt because the page can show items the server has
     * already deleted (e.g. after a failed Add to Cart).
     */
    async removeAllOf(productName: string): Promise<void> {
        for (let attempt = 0; attempt < 5; attempt++) {
            await this.gotoWishlist();

            if (await this.itemLink(productName).count() === 0) {
                return;
            }

            await this.item(productName).getByRole('button', { name: 'Remove' }).click();

            await expect(this.itemLink(productName))
                .toHaveCount(0, { timeout: 10_000 })
                .catch(() => { /* re-checked after the reload */ });
        }

        throw new Error(`Could not remove "${productName}" from the wish list`);
    }
}
