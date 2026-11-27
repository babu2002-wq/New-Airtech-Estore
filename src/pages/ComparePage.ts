import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { HeaderComponent } from './components/HeaderComponent';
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
    readonly discoverProductsLink: Locator;

    constructor(page: Page) {
        super(page);

        this.header = new HeaderComponent(page);
        this.miniCart = new MiniCartComponent(page);

        const main = page.getByRole('main');

        this.heading = main.getByRole('heading', { name: 'Compare Products', level: 1 });
        this.clearAllButton = main.getByRole('button', { name: 'Clear All', exact: true });
        this.compareTable = main.getByRole('table');
        this.productCountHeader = this.compareTable.getByRole('rowheader').first();
        this.emptyMessage = main.getByText('You have no products to compare.', { exact: true });
        this.discoverProductsLink = main.getByRole('link', { name: 'Discover Products →' });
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
        await this.productColumn(productName)
            .getByRole('button', { name: 'Add to Cart', exact: true })
            .click();
    }

    async clearAll(): Promise<void> {
        await this.clearAllButton.click();

        await expect(this.emptyMessage).toBeVisible();
    }

    /** Cell values of an attribute row (e.g. "Price", "SKU") in column order. */
    async getAttributeValues(attribute: string): Promise<string[]> {
        const row = this.compareTable.getByRole('row').filter({
            has: this.page.getByRole('rowheader', { name: attribute, exact: true }),
        });

        return (await row.getByRole('cell').allTextContents()).map((value) => value.trim());
    }

    /** Product names in column order. */
    async getProductNames(): Promise<string[]> {
        const firstRow = this.compareTable.getByRole('row').first();

        return (await firstRow.getByRole('cell').getByRole('link').filter({ hasText: /\S/ }).allTextContents())
            .map((name) => name.trim());
    }
}
