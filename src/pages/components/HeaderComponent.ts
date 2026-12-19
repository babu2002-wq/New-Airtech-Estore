import { expect, Locator, Page } from '@playwright/test';

/** Site header: main navigation (with hover dropdowns), search, wish list and cart. */
export class HeaderComponent {

    readonly banner: Locator;
    readonly searchButton: Locator;
    readonly searchDialog: Locator;
    readonly searchInput: Locator;
    readonly wishListLink: Locator;
    readonly cartButton: Locator;
    readonly compareLink: Locator;

    constructor(private readonly page: Page) {
        // The <header> tag is nested inside a <nav> on most pages, which (per ARIA
        // spec) strips its implicit banner landmark role, so this is scoped via the
        // header container's id instead of role=banner.
        this.banner = page.locator('#hdr');

        this.searchButton = this.banner.getByRole('button', { name: 'Search', exact: true });

        // Search now opens in its own dialog, with a combobox (not a plain textbox).
        this.searchDialog = page.getByRole('dialog', { name: 'Search', exact: true });
        this.searchInput = this.searchDialog.getByRole('combobox', { name: 'Search products and part numbers' });

        // Now an icon button (e.g. "Wish list — sign in"), not a link.
        this.wishListLink = this.banner.getByRole('button', { name: /^Wish list/i });

        // "Cart (N items)" on most pages, but /login still uses the older "Cart, N items".
        this.cartButton = this.banner.getByRole('button', { name: /^Cart,? \(?\d+ items?\)?$/ });

        // "Compare products", or "Compare products (N)" once something's compared.
        this.compareLink = this.banner.getByRole('link', { name: /^Compare products(?: \(\d+\))?$/ });
    }

    /** Top-level menu link, e.g. "Infusion & Low Temp Curing" (its label ends with "▾"). */
    navMenu(name: string): Locator {
        return this.banner.getByRole('navigation').getByRole('link', {
            name: new RegExp(`^${escapeRegExp(name)}`),
        });
    }

    /** Sub-category link shown in a menu's hover dropdown. */
    dropdownLink(name: string): Locator {
        return this.banner.getByRole('navigation').getByRole('link', { name, exact: true });
    }

    async openNavDropdown(menuName: string): Promise<void> {
        await this.navMenu(menuName).hover();
    }

    async getCartCount(): Promise<number> {
        const label = await this.cartButton.getAttribute('aria-label');
        const match = label?.match(/Cart,? \(?(\d+) items?\)?/);

        if (!match) {
            throw new Error(`Unable to read cart count from: ${label}`);
        }

        return Number(match[1]);
    }

    async verifyCartCount(count: number): Promise<void> {
        await expect(this.cartButton).toHaveAccessibleName(
            new RegExp(`^Cart,? \\(?${count} items?\\)?$`),
            { timeout: 15_000 },
        );
    }

    async getCompareCount(): Promise<number> {
        const label = await this.compareLink.getAttribute('aria-label');
        const match = label?.match(/Compare products(?: \((\d+)\))?/);

        if (!match) {
            throw new Error(`Unable to read compare count from: ${label}`);
        }

        return Number(match[1] ?? 0);
    }

    async verifyCompareCount(count: number): Promise<void> {
        const expected = count === 0 ? 'Compare products' : `Compare products (${count})`;

        await expect(this.compareLink).toHaveAccessibleName(expected, { timeout: 15_000 });
    }

    async openSearch(): Promise<void> {
        await this.searchButton.click();

        await expect(this.searchInput).toBeVisible();
    }

    /**
     * "Products" results panel shown while typing. There's no longer a separate
     * "View all results" action; this list of results is shown inline instead.
     */
    get searchSuggestionPanel(): Locator {
        return this.searchDialog
            .getByRole('heading', { name: 'Products', level: 2 })
            .locator('xpath=../..');
    }

    /** Suggestion button shown while typing; its name is "{SKU} {product name} {price}". */
    searchSuggestion(productName: string): Locator {
        return this.searchSuggestionPanel.getByRole('button', {
            name: new RegExp(escapeRegExp(productName)),
        });
    }

    /**
     * Pressing Enter no longer navigates straight to the results page - it
     * switches the dialog's inline panel to a "Results for ..." view with this
     * link, which is what actually navigates to /search.
     */
    get searchViewAllResultsLink(): Locator {
        return this.searchDialog.getByRole('link', { name: /^See all \d+ results?$/ });
    }

    async search(term: string): Promise<void> {
        await this.openSearch();
        await this.searchInput.fill(term);
        await this.searchInput.press('Enter');
        await this.searchViewAllResultsLink.click();
    }
}

export function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
