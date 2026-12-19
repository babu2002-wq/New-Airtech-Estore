import { expect, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { ProductDetailsPage } from './ProductDetailsPage';

export type CartLine = {
    name: string;
    /** Product page path (e.g. "/product/some-slug"); SKU is no longer shown in the cart UI. */
    url: string;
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
        name: 'Proceed to checkout',
        exact: true,
    });

    readonly subtotalLabel = this.page
        .getByRole('main')
        .getByText('Subtotal', {
            exact: true,
        });

    // "Total" also appears as the cart-lines table's column header, so this must
    // be scoped to the order summary, not just the main content.
    readonly totalLabel = this.page
        .getByRole('main')
        .getByRole('complementary')
        .getByText('Total', {
            exact: true,
        });

    // Text locators (unlike getByRole) still match inside the closed, aria-hidden
    // mini-cart drawer, so these must be scoped to the main content.
    /** Shown as "Ohhh… Your cart is empty" (no longer a heading, just a paragraph). */
    readonly emptyCartMessage = this.page.getByRole('main').getByText('Your cart is empty');

    readonly mainContent = this.page.getByRole('main');

    readonly emptyCartHeading = this.mainContent.getByText('Your cart is empty');

    readonly continueShoppingLink = this.mainContent.getByRole('link', {
        name: 'Continue shopping',
        exact: true,
    });

    // The cart page itself shows "Cart (N items)", but /login still uses the older
    // "Cart, N items" wording, so this must match both. Not scoped to role=banner:
    // the header's <header> tag is nested inside a <nav> on most pages, which (per
    // ARIA spec) strips its implicit banner landmark role.
    readonly headerCartButton = this.page.getByRole('button', {
        name: /^Cart,? \(?\d+ items?\)?$/,
    });

    // ---------- Summary panel ----------

    readonly summary = this.mainContent.getByRole('complementary');

    // The "Shipping" row is always rendered (with a "Calculated at checkout" placeholder
    // before an estimate), so this only counts it once an actual amount is shown.
    readonly shippingLabel = this.summary
        .getByText('Shipping', { exact: true })
        .locator('..')
        .filter({ hasText: /\$[\d,]+\.\d{2}/ })
        .getByText('Shipping', { exact: true });
    readonly taxLabel = this.summary.getByText(/^Tax\b/);

    readonly estimateShippingToggle = this.summary.getByRole('button', { name: /^Estimate shipping (&|and) tax/i });
    readonly discountToggle = this.summary.getByRole('button', { name: /^Discount code/ });

    // Estimate fields have no ids; the region select only replaces the free-text
    // placeholder once a country with known states/provinces has been chosen
    readonly estimateCountrySelect = this.summary.getByRole('combobox').first();
    readonly estimateRegionSelect = this.summary.getByRole('combobox').nth(1);
    readonly estimatePostcodeInput = this.summary.getByRole('textbox', { name: 'Zip / Postal' });
    readonly estimateCityInput = this.summary.getByRole('textbox', { name: /^City/ });
    readonly estimateHint = this.summary.getByText(/to see shipping rates\.$/);
    // The label is just "Shipping" (no "Estimated" prefix); it and its amount are
    // separate elements, so use the row.
    readonly estimatedShippingText = this.shippingLabel.locator('..');

    // Rates are grouped by carrier (FedEx, UPS, …) behind a collapsed "N options · from $X" toggle
    readonly carrierToggle = this.summary.getByRole('button', { name: /options · from \$/ });

    readonly discountCodeInput = this.summary.getByRole('textbox', { name: 'Enter code' });
    readonly applyDiscountButton = this.summary.getByRole('button', { name: 'Apply', exact: true });

    async gotoCart(): Promise<void> {
        await this.page.goto(this.url);
    }

    async verifyCartPage(): Promise<void> {
        await expect(this.cartHeading).toBeVisible();
    }

    // ---------- Cart lines ----------

    /**
     * A cart line: image, name, quantity controls, price, Move to Wish List, Remove.
     * Scoped via the quantity spinbutton's unique aria-label, since the line's own
     * wrapper div is a CSS grid with sibling (not nested) name/price/actions blocks,
     * and some rows are duplicated off-screen for a responsive layout.
     */
    cartLine(productName: string) {
        return this.mainContent.getByRole('listitem').filter({
            has: this.page.getByRole('spinbutton', { name: `quantity of ${productName}` }),
        });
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

    /** Navigates to the product page in edit mode (Add to cart becomes Update cart), existing quantity pre-filled. */
    editLink(productName: string) {
        return this.cartLine(productName).getByRole('link', { name: 'Edit', exact: true });
    }

    async getLinePrice(productName: string): Promise<number> {
        // The line total is duplicated for mobile/desktop responsive layouts (one of the
        // two is always display:none), and there's also a separate, visible per-unit
        // price (in a <span>, unlike the two <p> line-total copies) that never changes
        // with quantity. Scope to <p> and take the one actually on-screen.
        const text = await this.cartLine(productName)
            .locator('p')
            .filter({ hasText: /^\$[\d,]+\.\d{2}$/ })
            .filter({ visible: true })
            .first()
            .textContent();

        return this.parseMoney(text);
    }

    async moveToWishList(productName: string): Promise<void> {
        await this.cartLine(productName).getByRole('button', { name: 'Move to Wish List' }).click();
    }

    /**
     * Clicks Edit on a cart line, which navigates to that product's page with
     * an `?edit=<id>` query param: Add to cart becomes Update cart there, and
     * quantity (and any selected options) are pre-filled from the cart line.
     */
    async editProduct(productName: string): Promise<ProductDetailsPage> {
        await this.editLink(productName).click();

        const productDetails = new ProductDetailsPage(this.page);

        await expect(this.page).toHaveURL(/[?&]edit=/);
        await expect(productDetails.updateCartButton).toBeVisible();

        return productDetails;
    }

    async getHeaderCartCount(timeout = 30_000): Promise<number> {
        return Number((await this.headerCartButton.getAttribute('aria-label', { timeout }))?.match(/\d+/)?.[0]);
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

        // The country list loads asynchronously; selecting before it's ready throws.
        await expect(this.estimateCountrySelect.getByRole('option', { name: /^Loading/ })).toHaveCount(0, { timeout: 10_000 });

        await this.estimateCountrySelect.selectOption(destination.countryCode);
        await this.estimateRegionSelect.selectOption({ label: destination.region });
        await this.estimatePostcodeInput.fill(destination.postcode);
        await this.estimatePostcodeInput.press('Tab');

        if (destination.city !== undefined) {
            await this.estimateCityInput.fill(destination.city);
            await this.estimateCityInput.press('Tab');
            await this.expandAllCarrierOptions();
        }
    }

    /** Rate radios only render once their carrier's "N options · from $X" group is expanded. */
    async expandAllCarrierOptions(): Promise<void> {
        await expect(this.carrierToggle.first().or(this.estimateRate('Free')).first()).toBeVisible({ timeout: 20_000 });

        while (await this.carrierToggle.count() > 0) {
            await this.carrierToggle.first().click();
        }
    }

    /**
     * Estimated rate radio, labelled "<method> $<price>", e.g. "Ground $19.38" —
     * except the free pickup option, which is labelled "Free Free" (no price).
     */
    estimateRate(methodTitle: string) {
        const escaped = methodTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        return this.summary.getByRole('radio', {
            name: new RegExp(`^${escaped} (\\$[\\d,]+\\.\\d{2}|Free)$`),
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
        // Selecting a rate from one carrier re-collapses any other carrier's
        // options back behind its "N options · from $X" toggle, so a carrier
        // left collapsed by a previous selection needs re-expanding here.
        await this.expandAllCarrierOptions();

        const price = await this.getEstimateRatePrice(methodTitle);

        // The radio input itself is visually hidden and disabled (custom-styled via its
        // label); only its clickable label wrapper can actually select it.
        await this.estimateRate(methodTitle).locator('..').click();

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

        const quantityInput = this.lineQuantity(productName);

        await expect(quantityInput).toBeVisible();

        return Number(await quantityInput.inputValue());
    }

    async setProductQuantity(
        productName: string,
        quantity: number
    ): Promise<void> {

        const quantityInput = this.lineQuantity(productName);

        await expect(quantityInput).toBeEnabled();

        await quantityInput.fill(String(quantity));
        await quantityInput.press('Enter');

        await expect(quantityInput).toHaveValue(String(quantity));
    }

    async removeProduct(productName: string): Promise<void> {
        const cartItemsBefore = await this.getHeaderCartCount();

        const cartItem = this.mainContent
            .getByText(productName, { exact: true })
            .locator('xpath=../..');

        await cartItem.getByRole('button', {
            name: 'Remove',
            exact: true,
        }).click();

        // The row disappears optimistically, but can take a few seconds to actually
        // leave the DOM once the server confirms the removal - longer than the
        // default assertion timeout allows for.
        await expect(
            this.mainContent.getByText(productName, { exact: true })
        ).not.toBeVisible({ timeout: 15_000 });

        // The header badge updates on the same server confirmation, ~a few seconds
        // after the optimistic row removal.
        await expect.poll(() => this.getHeaderCartCount(), { timeout: 20_000 }).not.toBe(cartItemsBefore);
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

        const lines = this.cartLine(productName);

        while (await lines.count() > 0) {
            const before = await lines.count();

            await lines.first().getByRole('button', { name: 'Remove', exact: true }).click();

            await expect(lines).toHaveCount(before - 1);
        }
    }

    /** Name, product URL and quantity of every cart line, in page order. */
    async getLines(): Promise<CartLine[]> {
        await this.gotoCart();
        await expect(this.cartHeading.or(this.emptyCartMessage)).toBeVisible();

        const quantities = this.mainContent.getByRole('spinbutton', { name: /^quantity of / });
        const lines: CartLine[] = [];

        for (const quantity of await quantities.all()) {
            const name = ((await quantity.getAttribute('aria-label')) ?? '').replace(/^quantity of /, '').trim();

            // The product image link (decorative, aria-hidden) still carries the
            // real product URL; SKU is no longer shown in the cart UI.
            const url = await this.cartLine(name).locator('a[href^="/product"]').first().getAttribute('href');

            lines.push({
                name,
                url: url ?? '',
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

    /** Re-adds saved cart lines by revisiting each product's own page directly. */
    async restoreLines(lines: CartLine[]): Promise<void> {
        const productPage = new ProductDetailsPage(this.page);

        for (const line of lines) {
            await this.page.goto(line.url);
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