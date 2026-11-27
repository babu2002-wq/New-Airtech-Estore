import { expect, Locator, Page } from '@playwright/test';
import { ProductListingPage } from './ProductListingPage';
import { escapeRegExp } from './components/HeaderComponent';

/**
 * Category listing with configurable ("variant") products, e.g. 3D Printing.
 * Variant cards show colour swatches, a "+N" overflow, a "From $x" price and
 * "Choose Options" instead of "Add to Cart".
 */
export class VariantListingPage extends ProductListingPage {

    protected url = '/category/3d-printing';

    readonly variantCards: Locator;
    readonly quickViewChooseOptionsLink: Locator;
    readonly quickViewDetailsLink: Locator;

    constructor(page: Page) {
        super(page);

        this.variantCards = this.main.getByRole('link').filter({
            has: page.getByRole('button', { name: 'Choose Options', exact: true }),
        });

        this.quickViewChooseOptionsLink = this.quickView.container.getByRole('link', { name: 'Choose Options' });
        this.quickViewDetailsLink = this.quickView.container.getByRole('link', { name: 'View full details' });
    }

    /** Variant cards are matched by their heading (they have no product-name line). */
    variantCard(productName: string): Locator {
        return this.variantCards.filter({
            has: this.page.getByRole('heading', { name: productName, exact: true }),
        });
    }

    chooseOptionsButton(productName: string): Locator {
        return this.variantCard(productName).getByRole('button', { name: 'Choose Options', exact: true });
    }

    /** Colour swatch buttons, labelled "<product> in <colour>". */
    cardSwatches(productName: string): Locator {
        return this.variantCard(productName).getByRole('button', {
            name: new RegExp(`^${escapeRegExp(productName)} in `),
        });
    }

    cardSwatch(productName: string, color: string): Locator {
        return this.variantCard(productName).getByRole('button', {
            name: `${productName} in ${color}`,
            exact: true,
        });
    }

    /** "+N" text for colours that don't fit on the card. */
    cardSwatchOverflow(productName: string): Locator {
        return this.variantCard(productName).getByText(/^\+\d+$/);
    }

    async getCardSwatchColors(productName: string): Promise<string[]> {
        const labels = await this.cardSwatches(productName).evaluateAll(
            (buttons) => buttons.map((button) => button.getAttribute('aria-label') ?? ''),
        );

        return labels.map((label) => label.replace(`${productName} in `, ''));
    }

    async getCardSwatchOverflow(productName: string): Promise<number> {
        const overflow = this.cardSwatchOverflow(productName);

        if (await overflow.count() === 0) {
            return 0;
        }

        return Number((await overflow.textContent())?.replace('+', ''));
    }

    /** Card price shown as "From $23.04". */
    async getCardFromPrice(productName: string): Promise<number> {
        const text = await this.variantCard(productName).getByText(/^From\s*\$/).textContent();

        return Number(text?.replace(/^From\s*\$/, '').replace(/,/g, ''));
    }

    async chooseOptions(productName: string): Promise<void> {
        await this.chooseOptionsButton(productName).click();
    }

    async clickSwatch(productName: string, color: string): Promise<void> {
        await this.cardSwatch(productName, color).click();
    }

    async openVariantQuickView(productName: string): Promise<void> {
        await this.variantCard(productName).getByRole('button', { name: 'Quick View' }).click();

        await expect(this.quickView.closeButton).toBeVisible();
    }

    /** "Add to Wish List", or "Saved to Wish List" (disabled) for a logged-in customer. */
    variantWishListButton(productName: string): Locator {
        return this.variantCard(productName).getByRole('button', { name: /^(Add to|Saved to) Wish List$/ });
    }

    /** Saves the product and waits for the (sometimes slow) server confirmation. */
    async saveToWishList(productName: string): Promise<void> {
        const button = this.variantWishListButton(productName);

        await expect(button).toHaveAccessibleName('Add to Wish List');

        await button.click();

        await expect(button).toHaveAccessibleName('Saved to Wish List', { timeout: 20_000 });
    }

    variantCompareButton(productName: string): Locator {
        return this.variantCard(productName).getByRole('button', { name: /^Add(ed)? to Compare$/ });
    }

    async getCardHeadings(): Promise<string[]> {
        return (await this.productCards.getByRole('heading', { level: 3 }).allTextContents()).map((name) => name.trim());
    }

    /** Featured Products link for a product (sidebar). */
    featuredProduct(productName: string): Locator {
        return this.featuredProductLinks.filter({
            has: this.page.getByText(productName, { exact: true }),
        });
    }
}
