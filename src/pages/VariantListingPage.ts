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
    readonly quickViewGoToProductLink: Locator;

    constructor(page: Page) {
        super(page);

        // Cards are now <article>s (not a single wrapping <a>), identified by their
        // "Choose options for <product>" button (simple products instead get "Add
        // <product> to cart").
        this.variantCards = this.main.getByRole('article').filter({
            has: page.getByRole('button', { name: /^Choose options for /i }),
        });

        // Quick View for a variant product now lets you pick Color/Diameter/Net
        // Weight and add straight to cart; "Go to product" (not "View full
        // details") is the link to the full product page.
        this.quickViewGoToProductLink = this.quickView.container.getByRole('link', { name: 'Go to product' });
    }

    /** Radiogroup of option buttons inside the variant Quick View, e.g. optionGroup('Color'). */
    quickViewOptionGroup(groupName: string): Locator {
        return this.quickView.container.getByRole('radiogroup', { name: groupName });
    }

    /**
     * Listing cards drop a common brand prefix from the product name shown in
     * their heading and swatch labels, e.g. "Kimya PLA-R 3D Filament" is shown
     * as just "PLA-R 3D Filament".
     */
    static cardName(productName: string): string {
        return productName.replace(/^Kimya\s+/, '');
    }

    /** Variant cards are matched by their heading (they have no product-name line). */
    variantCard(productName: string): Locator {
        return this.variantCards.filter({
            has: this.page.getByRole('heading', { name: VariantListingPage.cardName(productName), exact: true }),
        });
    }

    chooseOptionsButton(productName: string): Locator {
        return this.variantCard(productName).getByRole('button', { name: /^Choose options for /i });
    }

    /** Heading link; picks up the "#color=..." hash set by whichever swatch was last clicked. */
    cardHeadingLink(productName: string): Locator {
        return this.variantCard(productName).getByRole('heading').getByRole('link');
    }

    /** Colour swatch buttons, labelled "Show <product> in <colour>". */
    cardSwatches(productName: string): Locator {
        return this.variantCard(productName).getByRole('button', {
            name: new RegExp(`^Show ${escapeRegExp(VariantListingPage.cardName(productName))} in `),
        });
    }

    cardSwatch(productName: string, color: string): Locator {
        return this.variantCard(productName).getByRole('button', {
            name: `Show ${VariantListingPage.cardName(productName)} in ${color}`,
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

        const prefix = `Show ${VariantListingPage.cardName(productName)} in `;

        return labels.map((label) => label.replace(prefix, ''));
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
        await this.variantCard(productName).getByRole('button', { name: /^Quick view /i }).click();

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
        return (await this.variantCards.getByRole('heading', { level: 3 }).allTextContents()).map((name) => name.trim());
    }

    /**
     * Relative order of two products in the current listing. The category can
     * hold products beyond the small set of fully-documented test fixtures, so
     * tests compare two known products' positions instead of asserting the
     * full, exact order of every card.
     */
    async relativeOrder(productNameA: string, productNameB: string): Promise<'before' | 'after' | 'not-found'> {
        const headings = await this.getCardHeadings();
        const a = headings.indexOf(VariantListingPage.cardName(productNameA));
        const b = headings.indexOf(VariantListingPage.cardName(productNameB));

        if (a === -1 || b === -1) {
            return 'not-found';
        }

        return a < b ? 'before' : 'after';
    }

    /** Featured Products link for a product (sidebar); shown with the card's shorter name. */
    featuredProduct(productName: string): Locator {
        return this.featuredProductLinks.filter({
            has: this.page.getByText(VariantListingPage.cardName(productName), { exact: true }),
        });
    }
}
