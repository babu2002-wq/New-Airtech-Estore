import { expect, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { ProductDetailsPage } from './ProductDetailsPage';

export type CartLine = {
    name: string;
    sku: string;
    quantity: number;
};

export class CartPage extends BasePage {
    protected url = '/cart';

    constructor(page: Page) {
        super(page);
    }

    readonly cartHeading = this.page.getByRole('heading', {
        name: 'Shopping Cart',
        exact: true,
    });

    readonly proceedToCheckoutButton = this.page.getByRole('link', {
        name: 'Proceed to Checkout',
        exact: true,
    });

    readonly subtotalLabel = this.page
        .getByRole('main')
        .getByText('Subtotal', {
            exact: true,
        });

    readonly totalLabel = this.page
        .getByRole('main')
        .getByText('Total', {
            exact: true,
        });

    readonly emptyCartMessage = this.page.getByText(
        'Your cart is empty',
        { exact: true }
    );

    readonly mainContent = this.page.getByRole('main');

    readonly emptyCartHeading = this.mainContent.getByRole('heading', {
        name: 'Your cart is empty',
        level: 1,
    });

    readonly continueShoppingLink = this.mainContent.getByRole('link', {
        name: 'Continue shopping →',
    });

    readonly headerCartButton = this.page.getByRole('banner').getByRole('button', {
        name: /^Cart, \d+ items?$/,
    });

    // ---------- Summary panel ----------

    readonly summary = this.mainContent.getByRole('complementary');

    readonly shippingLabel = this.summary.getByText('Shipping', { exact: true });
    readonly taxLabel = this.summary.getByText(/^Tax\b/);

    // Expandable sections (no aria-expanded; the label ends in "+" or "−")
    readonly estimateShippingToggle = this.summary.getByRole('button', { name: /^Estimate Shipping and Tax/ });
    readonly discountToggle = this.summary.getByRole('button', { name: /^Apply Discount Code/ });

    // Estimate fields have no ids and the selects no labels
    readonly estimateCountrySelect = this.summary.getByRole('combobox').first();
    readonly estimateRegionSelect = this.summary.getByRole('combobox').nth(1);
    readonly estimatePostcodeInput = this.summary.getByRole('textbox', { name: 'Zip/Postal code' });
    readonly estimateCityInput = this.summary.getByRole('textbox', { name: 'City' });
    readonly estimateHint = this.summary.getByText(/to see shipping rates\.$/);
    // "Estimated shipping" label and its amount are separate elements, so use the row
    readonly estimatedShippingText = this.summary.getByText(/^Estimated shipping/).locator('..');

    readonly discountCodeInput = this.summary.getByRole('textbox', { name: 'Enter discount code' });
    readonly applyDiscountButton = this.summary.getByRole('button', { name: 'Apply Discount', exact: true });

    async gotoCart(): Promise<void> {
        await this.page.goto(this.url);
    }

    async verifyCartPage(): Promise<void> {
        await expect(this.cartHeading).toBeVisible();
    }

    // ---------- Cart lines ----------

    /** A cart line: image, name, SKU, quantity controls, price, Move to Wish List, Remove. */
    cartLine(productName: string) {
        return this.mainContent
            .locator('div')
            .filter({ has: this.page.getByText(productName, { exact: true }) })
            .filter({ has: this.page.getByRole('button', { name: 'Remove', exact: true }) })
            .last();
    }

    lineQuantity(productName: string) {
        return this.mainContent.getByRole('spinbutton', { name: `quantity of ${productName}` });
    }

    increaseQuantityButton(productName: string) {
        return this.mainContent.getByRole('button', { name: `Increase quantity of ${productName}` });
    }

    decreaseQuantityButton(productName: string) {
        return this.mainContent.getByRole('button', { name: `Decrease quantity of ${productName}` });
    }

    async getLinePrice(productName: string): Promise<number> {
        const text = await this.cartLine(productName).getByText(/^\$[\d,]+\.\d{2}$/).textContent();

        return this.parseMoney(text);
    }

    async getLineSku(productName: string): Promise<string> {
        return ((await this.cartLine(productName).getByText(/^SKU:/).textContent()) ?? '').replace(/^SKU:\s*/, '').trim();
    }

    async moveToWishList(productName: string): Promise<void> {
        await this.cartLine(productName).getByRole('button', { name: 'Move to Wish List' }).click();
    }

    async getHeaderCartCount(): Promise<number> {
        return Number((await this.headerCartButton.getAttribute('aria-label'))?.match(/\d+/)?.[0]);
    }

    // ---------- Summary ----------

    private parseMoney(text: string | null): number {
        const match = text?.match(/[\d,]+\.\d{2}/);

        if (!match) {
            throw new Error(`Unable to extract an amount from: ${text}`);
        }

        return Number(match[0].replace(/,/g, ''));
    }

    /** Shipping row only appears once a rate has been estimated. */
    async getShipping(): Promise<number> {
        if (await this.shippingLabel.count() === 0) {
            return 0;
        }

        return this.parseMoney(await this.shippingLabel.locator('..').textContent());
    }

    /** Tax row only appears once an address has been estimated. */
    async getTax(): Promise<number> {
        if (await this.taxLabel.count() === 0) {
            return 0;
        }

        return this.parseMoney(await this.taxLabel.locator('..').textContent());
    }

    /**
     * Total = Subtotal + Shipping + Tax. The subtotal updates instantly but tax and
     * total follow ~2.5s later from the server, so wait for them to agree.
     */
    async verifyTotalIsSumOfParts(): Promise<void> {
        await expect(async () => {
            const expected = (await this.getSubtotal()) + (await this.getShipping()) + (await this.getTax());

            expect(await this.getTotal()).toBeCloseTo(expected, 2);
        }).toPass({ timeout: 20_000 });
    }

    // ---------- Estimate shipping and tax ----------

    async openEstimateShipping(): Promise<void> {
        if (!(await this.estimatePostcodeInput.isVisible())) {
            await this.estimateShippingToggle.click();
        }

        await expect(this.estimatePostcodeInput).toBeVisible();
    }

    /** All four fields (country, state, ZIP and city) are needed before rates load. */
    async estimateShipping(destination: { countryCode: string; region: string; postcode: string; city?: string }): Promise<void> {
        await this.openEstimateShipping();

        await this.estimateCountrySelect.selectOption(destination.countryCode);
        await this.estimateRegionSelect.selectOption({ label: destination.region });
        await this.estimatePostcodeInput.fill(destination.postcode);
        await this.estimatePostcodeInput.press('Tab');

        if (destination.city !== undefined) {
            await this.estimateCityInput.fill(destination.city);
            await this.estimateCityInput.press('Tab');
        }
    }

    /** Estimated rate radio, labelled "<method> $<price>", e.g. "Ground $19.38". */
    estimateRate(methodTitle: string) {
        return this.summary.getByRole('radio', {
            name: new RegExp(`^${methodTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\$[\\d,]+\\.\\d{2}$`),
        });
    }

    async getEstimateRatePrice(methodTitle: string): Promise<number> {
        // The radio's accessible name comes from its label, e.g. "Ground $19.38"
        const label = await this.estimateRate(methodTitle).evaluate(
            (radio) => radio.getAttribute('aria-label') ?? radio.closest('label')?.textContent ?? '',
        );

        return this.parseMoney(label);
    }

    async selectEstimateRate(methodTitle: string): Promise<number> {
        const price = await this.getEstimateRatePrice(methodTitle);

        await this.estimateRate(methodTitle).check();

        await expect.poll(() => this.getShipping(), { timeout: 20_000 }).toBe(price);

        return price;
    }

    // ---------- Discount ----------

    async applyDiscountCode(code: string): Promise<void> {
        if (!(await this.discountCodeInput.isVisible())) {
            await this.discountToggle.click();
        }

        await this.discountCodeInput.fill(code);
        await this.applyDiscountButton.click();
    }

    async verifyProductInCart(productName: string): Promise<void> {
        await expect(
            this.mainContent.getByText(productName, { exact: true })
        ).toBeVisible();
    }

    async getProductQuantity(productName: string): Promise<number> {

        const cartItem = this.mainContent
            .getByText(productName, { exact: true })
            .locator('xpath=../..');

        const quantityInput = cartItem.getByRole('spinbutton');

        await expect(quantityInput).toBeVisible();

        return Number(await quantityInput.inputValue());
    }

    async setProductQuantity(
        productName: string,
        quantity: number
    ): Promise<void> {

        const cartItem = this.mainContent
            .getByText(productName, { exact: true })
            .locator('xpath=../..');

        const quantityInput = cartItem.getByRole('spinbutton');

        await expect(quantityInput).toBeEnabled();

        await quantityInput.fill(String(quantity));
        await quantityInput.press('Enter');

        await expect(quantityInput).toHaveValue(String(quantity));
    }

    async removeProduct(productName: string): Promise<void> {
        const cartItem = this.mainContent
            .getByText(productName, { exact: true })
            .locator('xpath=../..');

        await cartItem.getByRole('button', {
            name: 'Remove',
            exact: true,
        }).click();

        await expect(
            this.mainContent.getByText(productName, { exact: true })
        ).not.toBeVisible();
    }

    async getSubtotal(): Promise<number> {
        return this.parseMoney(await this.subtotalLabel.locator('..').textContent());
    }

    async getTotal(): Promise<number> {
        return this.parseMoney(await this.totalLabel.locator('..').textContent());
    }

    async proceedToCheckout(): Promise<void> {
        await expect(this.proceedToCheckoutButton).toBeVisible();

        await this.proceedToCheckoutButton.click();
    }

    async verifyCheckoutPage(): Promise<void> {
        await expect(this.page).toHaveURL(/checkout/);
    }

    /** Kept for existing callers; only the cart page's own Remove buttons are used. */
    async clearCart(): Promise<void> {
        await this.removeAll();
    }

    /** Removes every cart line of a product (e.g. all variants), leaving other lines alone. */
    async removeAllLinesOf(productName: string): Promise<void> {
        await this.gotoCart();
        await expect(this.cartHeading.or(this.emptyCartMessage)).toBeVisible();

        const names = this.mainContent.getByText(productName, { exact: true });

        while (await names.count() > 0) {
            const before = await names.count();

            const line = this.mainContent
                .locator('div')
                .filter({ has: this.page.getByText(productName, { exact: true }) })
                .filter({ has: this.page.getByRole('button', { name: 'Remove', exact: true }) })
                .last();

            await line.getByRole('button', { name: 'Remove', exact: true }).click();

            await expect(names).toHaveCount(before - 1);
        }
    }

    /** Name, SKU and quantity of every cart line, in page order. */
    async getLines(): Promise<CartLine[]> {
        await this.gotoCart();
        await expect(this.cartHeading.or(this.emptyCartMessage)).toBeVisible();

        const quantities = this.mainContent.getByRole('spinbutton', { name: /^quantity of / });
        const skus = await this.mainContent.getByText(/^SKU:/).allTextContents();
        const lines: CartLine[] = [];

        for (const [index, quantity] of (await quantities.all()).entries()) {
            lines.push({
                name: ((await quantity.getAttribute('aria-label')) ?? '').replace(/^quantity of /, '').trim(),
                sku: skus[index]?.replace(/^SKU:\s*/, '').trim() ?? '',
                quantity: Number(await quantity.inputValue()),
            });
        }

        return lines;
    }

    /** Removes every line from the cart. */
    async removeAll(): Promise<void> {
        await this.gotoCart();
        await expect(this.cartHeading.or(this.emptyCartMessage)).toBeVisible();

        const removeButtons = this.mainContent.getByRole('button', { name: 'Remove', exact: true });

        while (await removeButtons.count() > 0) {
            const before = await removeButtons.count();

            await removeButtons.first().click();

            await expect(removeButtons).toHaveCount(before - 1, { timeout: 15_000 });
        }

        await expect(this.emptyCartMessage).toBeVisible();
    }

    /**
     * Re-adds saved cart lines. The cart has no product links, so each product is
     * found by searching its SKU and matching the name on the result card.
     */
    async restoreLines(lines: CartLine[]): Promise<void> {
        const productPage = new ProductDetailsPage(this.page);

        for (const line of lines) {
            await this.page.goto(`/search?q=${encodeURIComponent(line.sku)}`);

            const result = this.mainContent.getByRole('link')
                .filter({ has: this.page.getByRole('button', { name: 'Add to Cart', exact: true }) })
                .filter({ has: this.page.getByText(line.name, { exact: true }) })
                .first();

            await expect(result, `search result for ${line.sku}`).toBeVisible();

            await this.page.goto((await result.getAttribute('href'))!);
            await expect(productPage.productName).toBeVisible();

            await productPage.setQuantity(line.quantity);
            await productPage.addToCart();
            await productPage.closeMiniCart();
        }
    }

    async verifyCartIsEmpty(): Promise<void> {
        await expect(this.emptyCartMessage).toBeVisible();
    }


}