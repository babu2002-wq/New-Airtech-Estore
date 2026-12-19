import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { HeaderComponent } from './components/HeaderComponent';
import { MiniCartComponent } from './components/MiniCartComponent';
import { QuickViewModal } from './components/QuickViewModal';

export type SortOption = 'Position' | 'Price' | 'Name' | 'SKU';

export class ProductListingPage extends BasePage {

    protected url = '/category/infusion-low-temp-curing';

    readonly header: HeaderComponent;
    readonly miniCart: MiniCartComponent;
    readonly quickView: QuickViewModal;

    readonly main: Locator;
    readonly heading: Locator;
    readonly breadcrumb: Locator;
    readonly emptyCategoryMessage: Locator;

    // Sidebar
    readonly sidebar: Locator;
    readonly priceFilterToggle: Locator;
    readonly minPriceSlider: Locator;
    readonly maxPriceSlider: Locator;
    readonly priceFilterGoButton: Locator;
    readonly productCountText: Locator;
    readonly featuredProductLinks: Locator;

    // Toolbar
    readonly sortSelect: Locator;
    readonly sortDirectionButton: Locator;
    readonly pageSizeSelect: Locator;

    // Product grid
    readonly productCards: Locator;
    readonly pagination: Locator;

    constructor(page: Page) {
        super(page);

        this.header = new HeaderComponent(page);
        this.miniCart = new MiniCartComponent(page);
        this.quickView = new QuickViewModal(page);

        this.main = page.getByRole('main');
        this.heading = this.main.getByRole('heading', { level: 1 });
        this.breadcrumb = this.main.getByRole('navigation', { name: 'Breadcrumb' });

        // Shown as just "No products" (the old wording is gone).
        this.emptyCategoryMessage = this.main.getByText('No products', { exact: true });

        // Sidebar. The sidebar no longer has its own Category sub-navigation section
        // (that moved to the header's hover dropdown, see HeaderComponent.navMenu/dropdownLink) —
        // it now only holds Price, Featured products and an "Our websites" widget.
        this.sidebar = this.main.getByRole('complementary');
        this.priceFilterToggle = this.sidebar.getByRole('button', { name: 'Price', exact: true });
        this.minPriceSlider = this.sidebar.getByRole('slider').first();
        this.maxPriceSlider = this.sidebar.getByRole('slider').nth(1);
        this.priceFilterGoButton = this.sidebar.getByRole('button', { name: 'Go', exact: true });

        // "Showing 1–12 of 56 products" in the toolbar; the sidebar has no count of its own.
        this.productCountText = this.main.getByText(/^Showing /);

        this.featuredProductLinks = this.sidebar
            .getByRole('heading', { name: 'Featured products' })
            .locator('..')
            .getByRole('link');

        // Toolbar
        this.sortSelect = this.main.getByRole('combobox', { name: 'Sort by' });
        this.sortDirectionButton = this.main.getByRole('button', { name: /^Sort direction/ });

        // The page-size select has no accessible name; identify it by its options
        this.pageSizeSelect = this.main.getByRole('combobox').filter({
            has: page.getByRole('option', { name: /per page$/ }),
        });

        // Each card is an <article> (not a single wrapping link) with a level-3 heading
        // holding the product name link.
        this.productCards = this.main.locator('article').filter({
            has: page.getByRole('heading', { level: 3 }),
        });

        this.pagination = this.main.getByRole('navigation', { name: 'Pagination' });
    }

    async gotoCategory(path = this.url): Promise<void> {
        await this.page.goto(path);

        await this.waitForListing();
    }

    async waitForListing(): Promise<void> {
        await expect(this.heading).toBeVisible();
        await expect(this.productCards.first().or(this.emptyCategoryMessage)).toBeVisible();
    }

    // ---------- Product cards ----------

    productCard(productName: string): Locator {
        return this.productCards.filter({
            has: this.page.getByText(productName, { exact: true }),
        });
    }

    compareButton(productName: string): Locator {
        return this.productCard(productName).getByRole('button', { name: /^Add(ed)? to Compare$/ });
    }

    async addToCart(productName: string): Promise<void> {
        // Visible text is just "Add"; the accessible name is "Add {heading name} to cart" —
        // note the card's *heading* name (e.g. "Airflow 65R"), not the model-number
        // paragraph text used to scope the card, so match by suffix instead.
        await this.productCard(productName)
            .getByRole('button', { name: /to cart$/i })
            .click();
    }

    async addToWishList(productName: string): Promise<void> {
        await this.productCard(productName).getByRole('button', { name: 'Add to Wish List' }).click();
    }

    /** Clicking toggles the product in/out of the compare list. */
    async toggleCompare(productName: string): Promise<void> {
        await this.compareButton(productName).click();
    }

    async openQuickView(productName: string): Promise<void> {
        await this.productCard(productName).getByRole('button', { name: 'Quick View' }).click();

        await expect(this.quickView.closeButton).toBeVisible();
    }

    async openProduct(productName: string): Promise<void> {
        await this.productCard(productName).getByRole('heading').click();
    }

    /** Latest toast matching the text (several can be on screen at once). */
    notification(text: string | RegExp): Locator {
        return this.page.getByText(text).last();
    }

    async openCompareFromNotification(): Promise<void> {
        // Now a button, not a link. The toast text sits two levels below the
        // listitem that also holds the "View Compare" button as a sibling.
        // No trailing period any more - now "... was added to Compare · N product(s)".
        await this.notification(/was added to Compare/)
            .locator('xpath=../..')
            .getByRole('button', { name: 'View Compare' })
            .click();
    }

    /**
     * Card prices. Sale items show the old and new amounts as two separate
     * sibling elements, so each card's matches are joined before parsing —
     * otherwise the old price would be returned as an extra, out-of-order entry.
     */
    async getCardPrices(): Promise<number[]> {
        const prices: number[] = [];

        for (const card of await this.productCards.all()) {
            const texts = await card.getByText(ProductListingPage.cardPricePattern).allTextContents();
            prices.push(this.parseCardPrice(texts.join(' ')));
        }

        return prices;
    }

    /** "$67.50", sale "$880.75" + "$879.75" (separate elements), or variant "From$23.04". */
    static readonly cardPricePattern = /^(From\s*)?\$[\d,]+\.\d{2}/;

    async getCardPrice(productName: string): Promise<number> {
        const texts = await this.productCard(productName).getByText(ProductListingPage.cardPricePattern).allTextContents();

        return this.parseCardPrice(texts.join(' '));
    }

    private parseCardPrice(text: string): number {
        const amounts = text.match(/\$[\d,]+\.\d{2}/g) ?? [];

        if (amounts.length === 0) {
            throw new Error(`Unable to extract price from: ${text}`);
        }

        return Number(amounts[amounts.length - 1].replace(/[$,]/g, ''));
    }

    /** Product-name line under each card heading (blank for some products). */
    /**
     * Card display/marketing names (the heading), e.g. "Wrightlon® 7400" — this
     * is what "Sort by Name" actually orders by, unlike the separate model-number
     * paragraph used elsewhere to identify a card.
     */
    async getCardProductNames(): Promise<string[]> {
        const names: string[] = [];

        for (const card of await this.productCards.all()) {
            names.push((await card.getByRole('heading', { level: 3 }).textContent())?.trim() ?? '');
        }

        return names;
    }

    async getCardHrefs(): Promise<string[]> {
        // Cards are <article>s; the product link is the nested image/heading link.
        return this.productCards.evaluateAll((articles) =>
            articles.map((article) => article.querySelector('a[href]')?.getAttribute('href') ?? ''),
        );
    }

    // ---------- Toolbar ----------

    async sortBy(option: SortOption): Promise<void> {
        await this.sortSelect.selectOption({ label: `Sort by ${option}` });
    }

    async toggleSortDirection(): Promise<void> {
        const label = await this.sortDirectionButton.getAttribute('aria-label');

        await this.sortDirectionButton.click();

        await expect(this.sortDirectionButton).not.toHaveAttribute('aria-label', label ?? '');
    }

    async setPageSize(size: number): Promise<void> {
        await this.pageSizeSelect.selectOption(String(size));

        await expect(this.page).toHaveURL(new RegExp(`pageSize=${size}`));
    }

    async goToPage(pageNumber: number): Promise<void> {
        await this.pagination.getByRole('link', { name: String(pageNumber), exact: true }).click();

        await expect(this.page).toHaveURL(new RegExp(`page=${pageNumber}`));
    }

    async getPageNumbers(): Promise<string[]> {
        // Exclude "Previous page"/"Next page" (icon-only links with no visible text).
        const texts = await this.pagination.getByRole('link').allTextContents();

        return texts.filter((text) => /^\d+$/.test(text));
    }

    // ---------- Sidebar ----------

    /** Total product count, read from the toolbar's "Showing 1–12 of 56 products". */
    async getProductCount(): Promise<number> {
        const text = await this.productCountText.textContent();
        const match = text?.match(/of (\d+) products?/);

        if (!match) {
            throw new Error(`Unable to read product count from: ${text}`);
        }

        return Number(match[1]);
    }

    async filterByPrice(min: number, max: number): Promise<void> {
        await this.maxPriceSlider.fill(String(max));
        await this.minPriceSlider.fill(String(min));

        await this.priceFilterGoButton.click();

        await expect(this.page).toHaveURL(new RegExp(`priceFrom=${min}&priceTo=${max}`));
    }
}
