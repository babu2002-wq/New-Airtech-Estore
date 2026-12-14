import { expect, Locator, Page } from '@playwright/test';

/** Quick View modal opened from a product card. It now has a proper dialog role. */
export class QuickViewModal {

    readonly closeButton: Locator;
    readonly container: Locator;
    readonly productName: Locator;
    /** Model-number line right under the heading (same text as the card's model paragraph). */
    readonly productModel: Locator;
    readonly price: Locator;
    readonly image: Locator;
    readonly previousImageButton: Locator;
    readonly nextImageButton: Locator;
    /** Quantity is shown as plain text; it can only be changed via the +/- buttons. */
    readonly quantityText: Locator;
    readonly increaseQuantityButton: Locator;
    readonly decreaseQuantityButton: Locator;
    readonly addToCartButton: Locator;
    readonly addToWishListButton: Locator;
    readonly addToCompareButton: Locator;
    readonly availability: Locator;

    constructor(page: Page) {
        this.closeButton = page.getByRole('button', { name: 'Close quick view' });
        this.container = page.getByRole('dialog').filter({ has: this.closeButton });

        this.productName = this.container.getByRole('heading', { level: 2 });
        this.productModel = this.productName.locator('xpath=following-sibling::p[1]');
        this.price = this.container.getByText(/^\$[\d,]+\.\d{2}$/).first();
        this.image = this.container.getByRole('img').first();
        this.previousImageButton = this.container.getByRole('button', { name: 'Previous image' });
        this.nextImageButton = this.container.getByRole('button', { name: 'Next image' });
        this.increaseQuantityButton = this.container.getByRole('button', { name: 'Increase quantity' });
        this.decreaseQuantityButton = this.container.getByRole('button', { name: 'Decrease quantity' });
        this.quantityText = this.decreaseQuantityButton.locator('xpath=following-sibling::*[1]');
        // Lowercase "cart", not exact "Add to Cart".
        this.addToCartButton = this.container.getByRole('button', { name: 'Add to cart', exact: true });
        this.addToWishListButton = this.container.getByRole('button', { name: 'Add to Wish List' });
        this.addToCompareButton = this.container.getByRole('button', { name: /^Add(ed)? to Compare$/ });
        // Shown as plain "In stock" (the "Availability:" prefix is gone). Not
        // anchored: the markup is "<i></i> In stock", so the element's own text
        // has a leading space that an anchored regex wouldn't match.
        this.availability = this.container.getByText(/In stock|Out of stock|Limited stock/);
    }

    /** `productName` here is the model-number text (e.g. "WL7400-...-CF"), not the
     *  marketing heading (e.g. "Wrightlon® 7400") — same identifier used by the
     *  listing page's productCard()/addToCart()/etc. */
    async verifyOpen(productName: string): Promise<void> {
        await expect(this.closeButton).toBeVisible();
        await expect(this.productModel).toHaveText(productName);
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
        const current = Number(await this.quantityText.textContent());

        // One click per step, waiting for the display each time so clicks don't race the re-render
        for (let value = current + 1; value <= quantity; value++) {
            await this.increaseQuantityButton.click();

            await expect(this.quantityText).toHaveText(String(value));
        }
    }

    async addToCart(): Promise<void> {
        await this.addToCartButton.click();
    }
}
