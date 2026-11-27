import { expect, Locator, Page } from '@playwright/test';

/** Site header: main navigation (with hover dropdowns), search, wish list and cart. */
export class HeaderComponent {

    readonly banner: Locator;
    readonly searchButton: Locator;
    readonly searchInput: Locator;
    readonly viewAllSearchResultsButton: Locator;
    readonly wishListLink: Locator;
    readonly cartButton: Locator;

    constructor(private readonly page: Page) {
        this.banner = page.getByRole('banner');

        this.searchButton = this.banner.getByRole('button', { name: 'Search', exact: true });

        this.searchInput = page.getByRole('textbox', { name: 'Search…' });

        this.viewAllSearchResultsButton = page.getByRole('button', {
            name: /^View all results for/,
        });

        this.wishListLink = this.banner.getByRole('link', { name: 'Wish List', exact: true });

        this.cartButton = this.banner.getByRole('button', { name: /^Cart, \d+ items?$/ });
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
        const match = label?.match(/Cart, (\d+) items?/);

        if (!match) {
            throw new Error(`Unable to read cart count from: ${label}`);
        }

        return Number(match[1]);
    }

    async verifyCartCount(count: number): Promise<void> {
        await expect(this.cartButton).toHaveAccessibleName(
            new RegExp(`^Cart, ${count} items?$`),
            { timeout: 15_000 },
        );
    }

    async openSearch(): Promise<void> {
        await this.searchButton.click();

        await expect(this.searchInput).toBeVisible();
    }

    /** Panel holding the live suggestions (the page behind it stays in the accessibility tree). */
    get searchSuggestionPanel(): Locator {
        return this.viewAllSearchResultsButton.locator('..');
    }

    /** Suggestion link shown while typing; its name starts with the product name. */
    searchSuggestion(productName: string): Locator {
        return this.searchSuggestionPanel.getByRole('link', {
            name: new RegExp(`^${escapeRegExp(productName)}`),
        });
    }

    async search(term: string): Promise<void> {
        await this.openSearch();
        await this.searchInput.fill(term);
        await this.searchInput.press('Enter');
    }
}

export function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
