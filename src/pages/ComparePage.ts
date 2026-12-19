import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { escapeRegExp, HeaderComponent } from './components/HeaderComponent';
import { MiniCartComponent } from './components/MiniCartComponent';

export class ComparePage extends BasePage {

    protected url = '/compare';

    readonly header: HeaderComponent;
    readonly miniCart: MiniCartComponent;

    readonly heading: Locator;
    readonly clearAllButton: Locator;
    readonly compareTable: Locator;
    readonly productCountHeader: Locator;
    readonly emptyMessage: Locator;
    readonly browseProductsLink: Locator;

    constructor(page: Page) {
        super(page);

        this.header = new HeaderComponent(page);
        this.miniCart = new MiniCartComponent(page);

        const main = page.getByRole('main');

        // "Compare products" when empty, or "Compare products N" with a count once
        // something's compared (lower-case "products" now, unlike the old title case).
        this.heading = main.getByRole('heading', { name: /^Compare products/, level: 1 });
        // Lower-case "all" now, not "Clear All".
        this.clearAllButton = main.getByRole('button', { name: 'Clear all', exact: true });
        this.compareTable = main.getByRole('table');
        this.productCountHeader = this.compareTable.getByRole('rowheader').first();
        this.emptyMessage = main.getByText('No products to compare yet', { exact: true });
        // "Discover Products ->" is gone; the empty state now links to the 3D
        // Printing category instead of a generic discovery page.
        this.browseProductsLink = main.getByRole('link', { name: 'Browse products' });
    }

    async verifyComparePage(): Promise<void> {
        await this.verifyCurrentUrl();
        await expect(this.heading).toBeVisible();
    }

    async verifyProductCount(count: number): Promise<void> {
        await expect(this.productCountHeader).toHaveText(
            `${count} ${count === 1 ? 'product' : 'products'}`,
        );
    }

    productColumn(productName: string): Locator {
        return this.compareTable.getByRole('cell').filter({
            has: this.page.getByRole('link', { name: productName, exact: true }),
        });
    }

    /** Text link to the product (the image link shares the same accessible name). */
    productLink(productName: string): Locator {
        return this.productColumn(productName).getByRole('link').filter({ hasText: /\S/ });
    }

    async removeProduct(productName: string): Promise<void> {
        await this.compareTable
            .getByRole('button', { name: `Remove ${productName} from compare` })
            .click();
    }

    async addToCart(productName: string): Promise<void> {
        // Lower-case "cart" now, not "Add to Cart".
        await this.productColumn(productName)
            .getByRole('button', { name: 'Add to cart', exact: true })
            .click();
    }

    async clearAll(): Promise<void> {
        await this.clearAllButton.click();

        await expect(this.emptyMessage).toBeVisible();
    }

    /**
     * Cell values of an attribute row (e.g. "Price", "SKU") in column order.
     * Scoped to the same product-column count as getProductNames(), so the
     * trailing "Add a product" placeholder slot's empty cell isn't included.
     */
    async getAttributeValues(attribute: string): Promise<string[]> {
        // Rows whose values differ across the compared products now append a
        // hidden "Differs" badge to the rowheader's accessible name (e.g.
        // "Price Differs"), so match it as a prefix, not an exact name.
        const row = this.compareTable.getByRole('row').filter({
            has: this.page.getByRole('rowheader', { name: new RegExp(`^${escapeRegExp(attribute)}( Differs)?$`) }),
        });

        const productCount = await this.compareTable.getByRole('row').first()
            .getByRole('cell')
            .filter({ has: this.page.getByRole('button', { name: /^Remove /i }) })
            .count();

        const values = await row.getByRole('cell').allTextContents();

        return values.slice(0, productCount).map((value) => value.trim());
    }

    /**
     * Product names (the friendly display name, not the SKU) in column order.
     * Scoped to cells with a "Remove ... from compare" button so the trailing
     * "Add a product" placeholder slot isn't picked up as a product.
     */
    async getProductNames(): Promise<string[]> {
        const productCells = this.compareTable.getByRole('row').first()
            .getByRole('cell')
            .filter({ has: this.page.getByRole('button', { name: /^Remove /i }) });

        return (await productCells.getByRole('link').filter({ hasText: /\S/ }).allTextContents())
            .map((name) => name.trim());
    }
}
