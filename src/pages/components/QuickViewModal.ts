import { expect, Locator, Page } from '@playwright/test';

/**
 * Quick View modal opened from a product card.
 * It has no dialog role, so it is located through its close button.
 */
export class QuickViewModal {

    readonly closeButton: Locator;
    readonly container: Locator;
    readonly productName: Locator;
    readonly price: Locator;
    readonly image: Locator;
    readonly previousImageButton: Locator;
    readonly nextImageButton: Locator;
    readonly quantityInput: Locator;
    readonly increaseQuantityButton: Locator;
    readonly decreaseQuantityButton: Locator;
    readonly addToCartButton: Locator;
    readonly addToWishListButton: Locator;
    readonly addToCompareButton: Locator;
    readonly availability: Locator;
    readonly sku: Locator;
    readonly viewFullDetailsLink: Locator;

    constructor(page: Page) {
        this.closeButton = page.getByRole('button', { name: 'Close quick view' });
        this.container = this.closeButton.locator('..');

        this.productName = this.container.getByRole('heading', { level: 2 });
        this.price = this.container.getByText(/^\$[\d,]+\.\d{2}$/).first();
        this.image = this.container.getByRole('img').first();
        this.previousImageButton = this.container.getByRole('button', { name: 'Previous image' });
        this.nextImageButton = this.container.getByRole('button', { name: 'Next image' });
        this.quantityInput = this.container.getByRole('spinbutton', { name: 'quantity' });
        this.increaseQuantityButton = this.container.getByRole('button', { name: 'Increase quantity' });
        this.decreaseQuantityButton = this.container.getByRole('button', { name: 'Decrease quantity' });
        this.addToCartButton = this.container.getByRole('button', { name: 'Add to Cart', exact: true });
        this.addToWishListButton = this.container.getByRole('button', { name: 'Add to Wish List' });
        this.addToCompareButton = this.container.getByRole('button', { name: /^Add(ed)? to Compare$/ });
        this.availability = this.container.getByText(/^Availability:/);
        this.sku = this.container.getByText(/^SKU:/);
        this.viewFullDetailsLink = this.container.getByRole('link', { name: 'View full details' });
    }

    async verifyOpen(productName: string): Promise<void> {
        await expect(this.closeButton).toBeVisible();
        await expect(this.productName).toHaveText(productName);
    }

    async close(): Promise<void> {
        await this.closeButton.click();

        await expect(this.closeButton).not.toBeVisible();
    }

    async getPrice(): Promise<number> {
        const text = await this.price.textContent();

        return Number(text?.replace(/[$,]/g, ''));
    }

    async setQuantity(quantity: number): Promise<void> {
        const current = Number(await this.quantityInput.inputValue());

        // One click per step, waiting for the input each time so clicks don't race the re-render
        for (let value = current + 1; value <= quantity; value++) {
            await this.increaseQuantityButton.click();

            await expect(this.quantityInput).toHaveValue(String(value));
        }
    }

    async addToCart(): Promise<void> {
        await this.addToCartButton.click();
    }
}
