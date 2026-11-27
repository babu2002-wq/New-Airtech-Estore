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
    readonly categoryToggle: Locator;
    readonly categoryLinks: Locator;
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
        this.breadcrumb = this.main.getByRole('navigation').first();

        this.emptyCategoryMessage = this.main.getByText(
            "We can't find products matching the selection.",
            { exact: true },
        );

        // Sidebar
        this.sidebar = this.main.getByRole('complementary');
        this.categoryToggle = this.sidebar.getByRole('button', { name: 'Category', exact: true });
        // Scoped to the Category section: when it collapses its list leaves the DOM,
        // and a plain "first list in the sidebar" would match Featured Products instead
        this.categoryLinks = this.categoryToggle.locator('..').getByRole('link');
        this.priceFilterToggle = this.sidebar.getByRole('button', { name: 'Filters by Price', exact: true });
        this.minPriceSlider = this.sidebar.getByRole('slider').first();
        this.maxPriceSlider = this.sidebar.getByRole('slider').nth(1);
        // exact: "Go" is also a substring of "Category"
        this.priceFilterGoButton = this.sidebar.getByRole('button', { name: 'Go', exact: true });
        this.productCountText = this.sidebar.getByText(/^\d+ products?$/);

        this.featuredProductLinks = this.sidebar
            .getByRole('heading', { name: 'Featured Products' })
            .locator('..')
            .getByRole('link');

        // Toolbar
        this.sortSelect = this.main.getByRole('combobox', { name: 'Sort by' });
        this.sortDirectionButton = this.main.getByRole('button', { name: /^Sort direction/ });

        // The page-size select has no accessible name; identify it by its options
        this.pageSizeSelect = this.main.getByRole('combobox').filter({
            has: page.getByRole('option', { name: /per page$/ }),
        });

        // Featured Products links show the same names but have no action buttons.
        // Simple products have "Add to Cart"; variant products have "Choose Options".
        this.productCards = this.main.getByRole('link').filter({
            has: page.getByRole('button', { name: /^(Add to Cart|Choose Options)$/ }),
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
        await this.productCard(productName).getByRole('button', { name: 'Add to Cart', exact: true }).click();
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
        await this.notification(/was added to Compare\./)
            .locator('..')
            .getByRole('link', { name: 'View Compare' })
            .click();
    }

    /**
     * Card prices. Sale items show "old$new" in one paragraph, so the last
     * amount is the price actually charged.
     */
    async getCardPrices(): Promise<number[]> {
        const texts = await this.productCards.getByText(ProductListingPage.cardPricePattern).allTextContents();

        return texts.map((text) => this.parseCardPrice(text));
    }

    /** "$67.50", sale "$880.75$879.75", or variant "From$23.04". */
    static readonly cardPricePattern = /^(From\s*)?\$[\d,]+\.\d{2}/;

    async getCardPrice(productName: string): Promise<number> {
        const text = await this.productCard(productName).getByText(ProductListingPage.cardPricePattern).textContent();

        return this.parseCardPrice(text ?? '');
    }

    private parseCardPrice(text: string): number {
        const amounts = text.match(/\$[\d,]+\.\d{2}/g) ?? [];

        if (amounts.length === 0) {
            throw new Error(`Unable to extract price from: ${text}`);
        }

        return Number(amounts[amounts.length - 1].replace(/[$,]/g, ''));
    }

    /** Product-name line under each card heading (blank for some products). */
    async getCardProductNames(): Promise<string[]> {
        const names: string[] = [];

        for (const card of await this.productCards.all()) {
            names.push((await card.getByRole('paragraph').first().textContent())?.trim() ?? '');
        }

        return names;
    }

    async getCardHrefs(): Promise<string[]> {
        return this.productCards.evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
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
        return this.pagination.getByRole('link').allTextContents();
    }

    // ---------- Sidebar ----------

    categoryLink(name: string): Locator {
        return this.categoryLinks.filter({
            has: this.page.getByText(name, { exact: true }),
        });
    }

    /** Count shown next to a sub-category in the sidebar, e.g. "Bagging film (3)". */
    async getSidebarCategoryCount(name: string): Promise<number> {
        const text = await this.categoryLink(name).textContent();
        const match = text?.match(/\((\d+)\)\s*$/);

        if (!match) {
            throw new Error(`Unable to read sidebar count from: ${text}`);
        }

        return Number(match[1]);
    }

    async openCategory(name: string): Promise<void> {
        await this.categoryLink(name).click();

        await expect(this.heading).toHaveText(name);
    }

    async getProductCount(): Promise<number> {
        const text = await this.productCountText.textContent();

        return Number(text?.match(/\d+/)?.[0]);
    }

    async filterByPrice(min: number, max: number): Promise<void> {
        await this.maxPriceSlider.fill(String(max));
        await this.minPriceSlider.fill(String(min));

        await this.priceFilterGoButton.click();

        await expect(this.page).toHaveURL(new RegExp(`priceFrom=${min}&priceTo=${max}`));
    }
}
