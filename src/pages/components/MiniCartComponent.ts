import { expect, Locator, Page } from '@playwright/test';

/** Slide-out "My Cart" drawer opened after adding a product to the cart. */
export class MiniCartComponent {

    readonly drawer: Locator;
    readonly closeButton: Locator;
    readonly viewCartLink: Locator;
    readonly checkoutLink: Locator;
    readonly emptyMessage: Locator;

    constructor(private readonly page: Page) {
        // The drawer's role changed from complementary to dialog, and its heading
        // from "My Cart" to "Shopping Cart".
        this.drawer = page.getByRole('dialog').filter({
            has: page.getByRole('heading', { name: 'Shopping Cart' }),
        });

        this.closeButton = this.drawer.getByRole('button', { name: 'Close cart' });
        this.viewCartLink = this.drawer.getByRole('link', { name: 'View Cart', exact: true });
        this.checkoutLink = this.drawer.getByRole('link', { name: 'Checkout', exact: true });
        // Shown as "Ohhh… Your cart is empty" (same copy as the full cart page).
        this.emptyMessage = this.drawer.getByText('Your cart is empty');
    }

    itemQuantity(productName: string): Locator {
        return this.drawer.getByRole('spinbutton', { name: `quantity of ${productName}` });
    }

    /**
     * The drawer is never hidden, only slid off-screen with a CSS transform,
     * so open/closed is checked with toBeInViewport() rather than toBeVisible().
     */
    async verifyOpen(): Promise<void> {
        await expect(this.viewCartLink).toBeInViewport({ timeout: 15_000 });
    }

    async verifyItemQuantity(productName: string, quantity: number): Promise<void> {
        await expect(this.itemQuantity(productName)).toHaveValue(String(quantity));
    }

    async close(): Promise<void> {
        await this.closeButton.click();

        await expect(this.drawer).not.toBeInViewport();
    }
}
