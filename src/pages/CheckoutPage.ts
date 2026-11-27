import { expect, FrameLocator, Locator, Page, Request } from '@playwright/test';
import { BasePage } from './BasePage';
import { Address, CardDetails, ShippingMethod } from '../data/checkoutData';

export type ShippingRate = ShippingMethod & {
    price: number;
};

export type OrderTotals = {
    subtotal: number;
    shipping: number | null;
    tax: number;
    discount: number;
    total: number;
};

export class CheckoutPage extends BasePage {

    protected url = '/checkout';

    readonly checkoutHeading: Locator;
    readonly signInButton: Locator;
    readonly signInPanel: Locator;

    // Logged-in customer only
    readonly signedInAsText: Locator;
    readonly accountEmailNote: Locator;
    readonly shipToSelect: Locator;
    readonly billToSelect: Locator;
    readonly lookingUpShippingMethods: Locator;

    // Shipping address
    readonly shippingAddressHeading: Locator;
    readonly emailInput: Locator;
    readonly createAccountCheckbox: Locator;
    readonly accountPasswordInput: Locator;
    readonly accountConfirmPasswordInput: Locator;
    readonly shippingFirstNameInput: Locator;
    readonly shippingLastNameInput: Locator;
    readonly shippingCompanyInput: Locator;
    readonly shippingStreet1Input: Locator;
    readonly shippingStreet2Input: Locator;
    readonly shippingCityInput: Locator;
    readonly shippingCountrySelect: Locator;
    readonly shippingRegionSelect: Locator;
    readonly shippingPostcodeInput: Locator;
    readonly shippingIndustryTypeSelect: Locator;
    readonly shippingTelephoneInput: Locator;
    readonly shippingMobileNumberCheckbox: Locator;
    readonly mobileNumberHint: Locator;

    // Billing address
    readonly billingSameAsShippingCheckbox: Locator;
    readonly billingMobileNumberCheckbox: Locator;
    readonly billingAddressHeading: Locator;
    readonly billingFirstNameInput: Locator;
    readonly billingLastNameInput: Locator;
    readonly billingCompanyInput: Locator;
    readonly billingStreet1Input: Locator;
    readonly billingStreet2Input: Locator;
    readonly billingCityInput: Locator;
    readonly billingCountrySelect: Locator;
    readonly billingRegionSelect: Locator;
    readonly billingPostcodeInput: Locator;
    readonly billingIndustryTypeSelect: Locator;
    readonly billingTelephoneInput: Locator;

    // Shipping methods (ShipperHQ)
    readonly shippingMethodsSection: Locator;
    readonly shippingMethodsPlaceholder: Locator;
    readonly shippingMethodsTable: Locator;
    readonly shippingMethodRows: Locator;

    // Payment methods (Braintree)
    readonly paymentMethodsSection: Locator;
    readonly creditCardRadio: Locator;
    readonly payPalRadio: Locator;
    readonly cardNumberFrame: FrameLocator;
    readonly cardNumberInput: Locator;
    readonly cardExpiryFrame: FrameLocator;
    readonly cardExpiryInput: Locator;
    readonly cardCvvFrame: FrameLocator;
    readonly cardCvvInput: Locator;
    readonly securePaymentNote: Locator;
    readonly enterCardDetailsHint: Locator;
    readonly invalidCardNumberMessage: Locator;
    readonly payPalRedirectNote: Locator;
    readonly payPalButtonFrame: Locator;
    readonly discountCodeInput: Locator;
    readonly applyDiscountButton: Locator;

    // Order summary
    readonly orderSummary: Locator;
    readonly lineItemQuantityInput: Locator;
    readonly increaseQuantityButton: Locator;
    readonly decreaseQuantityButton: Locator;
    readonly removeItemButton: Locator;
    readonly subtotalValue: Locator;
    readonly shippingValue: Locator;
    readonly taxLabel: Locator;
    readonly taxValue: Locator;
    readonly discountValue: Locator;
    readonly orderTotalValue: Locator;
    readonly termsCheckbox: Locator;
    readonly placeOrderButton: Locator;

    // Checkout state is saved through Next.js server actions; track them so
    // tests can wait for the cart (address, method, totals) to settle.
    private readonly pendingCheckoutActions = new Set<Request>();
    private lastCheckoutActivity = Date.now();

    /** 5xx responses from checkout server actions, for failure diagnostics. */
    readonly serverErrors: string[] = [];

    constructor(page: Page) {
        super(page);

        this.trackCheckoutActions();

        const main = page.getByRole('main');

        this.checkoutHeading = main.getByRole('heading', {
            name: 'Checkout',
            exact: true,
        });

        this.signInButton = main.getByRole('button', {
            name: 'Sign In',
            exact: true,
        });

        this.signInPanel = page.getByRole('complementary').filter({
            has: page.getByRole('heading', { name: 'Sign In' }),
        });

        // Shipping address
        this.shippingAddressHeading = main.getByRole('heading', {
            name: 'Shipping Address',
            exact: true,
        });

        this.emailInput = page.locator('#customer-email');

        // Logged-in customer only: account email is locked and saved addresses are offered
        this.signedInAsText = main.getByText(/^Signed in as /);
        this.accountEmailNote = main.getByText('Your order confirmation will be sent to your account email.');
        this.shipToSelect = main.getByRole('combobox', { name: 'Ship to' });
        this.billToSelect = main.getByRole('combobox', { name: 'Bill to' });
        this.lookingUpShippingMethods = main.getByText('Looking up shipping methods…');

        this.createAccountCheckbox = main.getByRole('checkbox', {
            name: 'Create an account for faster checkout next time',
        });

        this.accountPasswordInput = page.locator('#checkout-account-password');
        this.accountConfirmPasswordInput = page.locator('#checkout-account-confirm-password');

        this.shippingFirstNameInput = page.locator('#shipping-firstname');
        this.shippingLastNameInput = page.locator('#shipping-lastname');
        this.shippingCompanyInput = page.locator('#shipping-company');
        this.shippingStreet1Input = page.locator('#shipping-street1');
        this.shippingStreet2Input = page.locator('#shipping-street2');
        this.shippingCityInput = page.locator('#shipping-city');
        this.shippingCountrySelect = page.locator('#shipping-country');
        this.shippingRegionSelect = page.locator('#shipping-region');
        this.shippingPostcodeInput = page.locator('#shipping-postcode');
        this.shippingIndustryTypeSelect = page.locator('#shipping-industrytype');
        this.shippingTelephoneInput = page.locator('#shipping-telephone');

        // New build: phone is a mobile by default; billing has its own copy (#billing-is-mobile)
        this.shippingMobileNumberCheckbox = page.locator('#shipping-is-mobile');
        this.mobileNumberHint = main.getByText(/^Untick if this is a landline/).first();

        // Billing address
        this.billingSameAsShippingCheckbox = page.locator('#billing-address-same-as-shipping');
        // Only rendered while "same as shipping" is unticked
        this.billingMobileNumberCheckbox = page.locator('#billing-is-mobile');

        this.billingAddressHeading = main.getByRole('heading', {
            name: 'Billing Address',
            exact: true,
        });

        this.billingFirstNameInput = page.locator('#billing-firstname');
        this.billingLastNameInput = page.locator('#billing-lastname');
        this.billingCompanyInput = page.locator('#billing-company');
        this.billingStreet1Input = page.locator('#billing-street1');
        this.billingStreet2Input = page.locator('#billing-street2');
        this.billingCityInput = page.locator('#billing-city');
        this.billingCountrySelect = page.locator('#billing-country');
        this.billingRegionSelect = page.locator('#billing-region');
        this.billingPostcodeInput = page.locator('#billing-postcode');
        this.billingIndustryTypeSelect = page.locator('#billing-industrytype');
        this.billingTelephoneInput = page.locator('#billing-telephone');

        // Shipping methods (ShipperHQ)
        this.shippingMethodsSection = main.getByRole('heading', {
            name: 'Shipping Methods',
            exact: true,
        }).locator('..');

        this.shippingMethodsPlaceholder = this.shippingMethodsSection.getByText(
            'Enter your address above to see shipping options.',
            { exact: true },
        );

        this.shippingMethodsTable = this.shippingMethodsSection.getByRole('table');

        this.shippingMethodRows = this.shippingMethodsTable
            .locator('tbody')
            .getByRole('row');

        // Payment methods (Braintree)
        this.paymentMethodsSection = main.getByRole('heading', {
            name: 'Payment Methods',
            exact: true,
        }).locator('..');

        // Separate options since the new build (previously one "Credit Card or PayPal" option)
        this.creditCardRadio = this.paymentMethodsSection.getByRole('radio', {
            name: 'Credit Card',
            exact: true,
        });

        this.payPalRadio = this.paymentMethodsSection.getByRole('radio', {
            name: 'PayPal',
            exact: true,
        });

        // Braintree hosted fields, shown as soon as Credit Card is chosen
        this.cardNumberFrame = page.frameLocator('#braintree-hosted-field-number');
        this.cardNumberInput = this.cardNumberFrame.locator('#credit-card-number');

        this.cardExpiryFrame = page.frameLocator('#braintree-hosted-field-expirationDate');
        this.cardExpiryInput = this.cardExpiryFrame.locator('#expiration');

        this.cardCvvFrame = page.frameLocator('#braintree-hosted-field-cvv');
        this.cardCvvInput = this.cardCvvFrame.locator('#cvv');

        this.securePaymentNote = this.paymentMethodsSection.getByText(
            'Card details are entered securely with our payment provider.',
        );

        this.enterCardDetailsHint = this.paymentMethodsSection.getByText(
            'Enter your card details to continue.',
        );

        // Shown by the previous build; the new build gives no message (see known issues)
        this.invalidCardNumberMessage = this.paymentMethodsSection.getByText(/card number is not valid/i);

        // With PayPal chosen, Place Order is replaced by PayPal's own button
        this.payPalRedirectNote = page.getByText("You'll be redirected to PayPal to complete your purchase.");
        this.payPalButtonFrame = page.locator('iframe[title*="PayPal" i], iframe[name^="__zoid__paypal"], iframe[src*="paypal.com"]').first();

        this.discountCodeInput = this.paymentMethodsSection.getByRole('textbox', {
            name: 'Enter discount code',
        });

        this.applyDiscountButton = this.paymentMethodsSection.getByRole('button', {
            name: 'Apply Discount',
            exact: true,
        });

        // Order summary
        this.orderSummary = page.getByRole('complementary').filter({
            has: page.getByRole('heading', { name: 'Order Summary' }),
        });

        this.lineItemQuantityInput = this.orderSummary.getByRole('spinbutton').first();

        this.increaseQuantityButton = this.orderSummary.getByRole('button', {
            name: /^Increase quantity of/,
        }).first();

        this.decreaseQuantityButton = this.orderSummary.getByRole('button', {
            name: /^Decrease quantity of/,
        }).first();

        this.removeItemButton = this.orderSummary.getByRole('button', {
            name: /^Remove .* from cart$/,
        }).first();

        this.subtotalValue = this.summaryValue('Subtotal');
        this.shippingValue = this.summaryValue('Shipping');

        this.taxLabel = this.orderSummary.getByText(/^Tax\b/);
        this.taxValue = this.taxLabel.locator('xpath=following-sibling::span[1]');

        this.discountValue = this.orderSummary
            .getByText(/^Discount\b/)
            .locator('xpath=following-sibling::span[1]');

        this.orderTotalValue = this.summaryValue('Order Total');

        this.termsCheckbox = this.orderSummary.getByRole('checkbox', {
            name: /I agree to the Warranty\/Terms and Conditions/,
        });

        this.placeOrderButton = this.orderSummary.getByRole('button', {
            name: 'Place Order',
            exact: true,
        });
    }

    private trackCheckoutActions(): void {
        const isCheckoutAction = (request: Request) =>
            request.method() === 'POST' && request.headers()['next-action'] !== undefined;

        const onDone = (request: Request) => {
            if (this.pendingCheckoutActions.delete(request)) {
                this.lastCheckoutActivity = Date.now();
            }
        };

        this.page.on('request', (request) => {
            // A redirect fires a new request but no "finished" event for the original
            const redirectedFrom = request.redirectedFrom();

            if (redirectedFrom) {
                this.pendingCheckoutActions.delete(redirectedFrom);
            }

            if (isCheckoutAction(request)) {
                this.pendingCheckoutActions.add(request);
                this.lastCheckoutActivity = Date.now();
            }
        });

        this.page.on('requestfinished', onDone);
        this.page.on('requestfailed', onDone);

        this.page.on('response', (response) => {
            if (isCheckoutAction(response.request()) && response.status() >= 500) {
                this.serverErrors.push(
                    `HTTP ${response.status()} for action ${(response.request().postData() ?? '').slice(0, 80)}`,
                );
            }
        });

        // Requests from a previous document never report back after navigation
        this.page.on('framenavigated', (frame) => {
            if (frame === this.page.mainFrame()) {
                this.pendingCheckoutActions.clear();
            }
        });
    }

    /** Waits until no checkout server action has been in flight for `quietMs`. */
    async waitForCheckoutToSettle(quietMs = 2_000): Promise<void> {
        await expect
            .poll(
                () => this.pendingCheckoutActions.size === 0
                    && Date.now() - this.lastCheckoutActivity >= quietMs,
                { timeout: 60_000, intervals: [250] },
            )
            .toBe(true);
    }

    private summaryValue(label: string): Locator {
        return this.orderSummary
            .getByText(label, { exact: true })
            .locator('xpath=following-sibling::span[1]');
    }

    private parsePrice(text: string | null): number {
        const match = text?.match(/-?\$?\s*([\d,]+\.\d{2})/);

        if (!match) {
            throw new Error(`Unable to extract price from: ${text}`);
        }

        const value = Number(match[1].replace(/,/g, ''));

        return text!.trim().startsWith('-') ? -value : value;
    }

    /**
     * The form is re-initialised once the store config (default country etc.)
     * loads; typing before that can leave the address unsaved and ShipperHQ
     * never gets asked for rates.
     */
    async waitForCheckoutReady(): Promise<void> {
        await expect(this.checkoutHeading).toBeVisible();
        await expect(this.shippingCountrySelect).not.toHaveValue('', { timeout: 30_000 });
        await expect(this.shippingFirstNameInput).toBeEditable();

        // Totals show "—" until the cart totals have loaded
        await expect(this.subtotalValue).toHaveText(/\$[\d,]+\.\d{2}/, { timeout: 30_000 });
        await expect(this.orderTotalValue).toHaveText(/\$[\d,]+\.\d{2}/, { timeout: 30_000 });
    }

    async verifyCheckoutPage(): Promise<void> {
        await this.verifyCurrentUrl();
        await expect(this.checkoutHeading).toBeVisible();
        await expect(this.shippingAddressHeading).toBeVisible();
        await expect(this.shippingMethodsSection).toBeVisible();
        await expect(this.paymentMethodsSection).toBeVisible();
        await expect(this.orderSummary).toBeVisible();
    }

    // ---------- Shipping address ----------

    async fillEmail(email: string): Promise<void> {
        await this.emailInput.fill(email);
    }

    /**
     * Fills the shipping address and waits for the checkout to save it
     * (that save is what triggers the ShipperHQ rate request).
     * For logged-in customers the email is locked (so it is skipped) and a saved
     * address is pre-selected, so "Enter a new address" is chosen first.
     */
    async fillShippingAddress(address: Address, email?: string): Promise<void> {
        const addressSaved = this.waitForAddressSaved(address.postcode);

        if (email && await this.emailInput.isVisible() && await this.emailInput.isEditable()) {
            await this.emailInput.fill(email);
        }

        if (await this.shipToSelect.isVisible()) {
            await this.useNewShippingAddress();
        }

        await this.shippingFirstNameInput.fill(address.firstName);
        await this.shippingLastNameInput.fill(address.lastName);
        await this.shippingCompanyInput.fill(address.company ?? '');
        await this.shippingStreet1Input.fill(address.street1);
        await this.shippingStreet2Input.fill(address.street2 ?? '');
        await this.shippingCityInput.fill(address.city);
        await this.shippingCountrySelect.selectOption(address.countryCode);
        await this.shippingRegionSelect.selectOption({ label: address.region });
        await this.shippingPostcodeInput.fill(address.postcode);
        await this.shippingIndustryTypeSelect.selectOption({ label: address.industryType });
        await this.shippingTelephoneInput.fill(address.telephone);

        await addressSaved;
        await this.waitForCheckoutToSettle();
    }

    // ---------- Saved addresses (logged-in customer) ----------

    /** Text of the selected "Ship to" option, e.g. "Asf Das — Fre, Dee (Default)". */
    async getSelectedShipTo(): Promise<string> {
        return this.shipToSelect.evaluate((select: HTMLSelectElement) => select.selectedOptions[0]?.text ?? '');
    }

    async getShipToOptions(): Promise<string[]> {
        return this.shipToSelect.locator('option').allTextContents();
    }

    /** Picks a saved address by (part of) its option text and waits for the fields to fill. */
    async selectSavedShippingAddress(optionText: string | RegExp): Promise<void> {
        const label = await this.shipToSelect.locator('option')
            .filter({ hasText: optionText })
            .first()
            .textContent();

        await this.shipToSelect.selectOption({ label: label! });

        await expect(this.shippingFirstNameInput).not.toHaveValue('');
        await this.waitForCheckoutToSettle();
    }

    /** "Enter a new address": clears the shipping fields for typing. */
    async useNewShippingAddress(): Promise<void> {
        await this.shipToSelect.selectOption('new');

        await expect(this.shippingFirstNameInput).toHaveValue('');
    }

    private async waitForAddressSaved(postcode: string): Promise<void> {
        await this.page.waitForResponse(
            (response) => {
                const request = response.request();

                return request.method() === 'POST'
                    && request.headers()['next-action'] !== undefined
                    && (request.postData() ?? '').includes(`"postcode":"${postcode}"`);
            },
            { timeout: 30_000 },
        ).catch(() => {
            // Not fatal: waitForShippingMethods() re-triggers the rate request if needed.
        });
    }

    async checkCreateAccount(): Promise<void> {
        await this.createAccountCheckbox.check();
    }

    // ---------- Billing address ----------

    async setBillingSameAsShipping(same: boolean): Promise<void> {
        await this.billingSameAsShippingCheckbox.setChecked(same);
    }

    async fillBillingAddress(address: Address): Promise<void> {
        await this.setBillingSameAsShipping(false);

        await this.billingFirstNameInput.fill(address.firstName);
        await this.billingLastNameInput.fill(address.lastName);
        await this.billingCompanyInput.fill(address.company ?? '');
        await this.billingStreet1Input.fill(address.street1);
        await this.billingStreet2Input.fill(address.street2 ?? '');
        await this.billingCityInput.fill(address.city);
        await this.billingCountrySelect.selectOption(address.countryCode);
        await this.billingRegionSelect.selectOption({ label: address.region });
        await this.billingPostcodeInput.fill(address.postcode);
        await this.billingIndustryTypeSelect.selectOption({ label: address.industryType });
        await this.billingTelephoneInput.fill(address.telephone);
    }

    // ---------- Shipping methods (ShipperHQ) ----------

    /**
     * ShipperHQ rates take a few seconds and occasionally never arrive on the
     * first save, so re-enter the postcode once to re-trigger the request.
     */
    async waitForShippingMethods(): Promise<void> {
        await expect(async () => {
            if (!(await this.shippingMethodRows.first().isVisible())) {
                const postcode = await this.shippingPostcodeInput.inputValue();

                await this.shippingPostcodeInput.fill('');
                await this.shippingPostcodeInput.fill(postcode);
            }

            await expect(this.shippingMethodRows.first()).toBeVisible({ timeout: 30_000 });
        }).toPass({ timeout: 90_000 });

        await this.waitForCheckoutToSettle();
    }

    async verifyShippingMethodsTableHeaders(): Promise<void> {
        const headerRow = this.shippingMethodsTable.locator('thead').getByRole('row');

        await expect(headerRow.getByRole('columnheader', { name: 'Select Method' })).toBeVisible();
        await expect(headerRow.getByRole('columnheader', { name: 'Price' })).toBeVisible();
        await expect(headerRow.getByRole('columnheader', { name: 'Method Title' })).toBeVisible();
        await expect(headerRow.getByRole('columnheader', { name: 'Carrier Title' })).toBeVisible();
    }

    private shippingMethodRow(method: ShippingMethod): Locator {
        return this.shippingMethodRows
            .filter({ has: this.page.getByRole('cell', { name: method.title, exact: true }) })
            .filter({ has: this.page.getByRole('cell', { name: method.carrier, exact: true }) });
    }

    async getShippingRates(): Promise<ShippingRate[]> {
        const rows = await this.shippingMethodRows.all();
        const rates: ShippingRate[] = [];

        for (const row of rows) {
            const cells = row.getByRole('cell');

            rates.push({
                price: this.parsePrice(await cells.nth(2).textContent()),
                title: (await cells.nth(3).textContent())?.trim() ?? '',
                carrier: (await cells.nth(4).textContent())?.trim() ?? '',
            });
        }

        return rates;
    }

    async getShippingMethodPrice(method: ShippingMethod): Promise<number> {
        const priceCell = this.shippingMethodRow(method).getByRole('cell').nth(2);

        await expect(priceCell).toBeVisible();

        return this.parsePrice(await priceCell.textContent());
    }

    /**
     * Selects a ShipperHQ method and waits until the order summary shows
     * its price. Returns the selected method's price.
     * A background address re-save can clear the selection, so it is retried.
     */
    async selectShippingMethod(method: ShippingMethod): Promise<number> {
        const row = this.shippingMethodRow(method);

        await this.waitForCheckoutToSettle();

        await expect(row).toHaveCount(1);

        let price = 0;
        let attempt = 0;

        await expect(async () => {
            price = await this.getShippingMethodPrice(method);

            // Re-checking an already checked radio sends nothing, so on a retry
            // pick a different method first to force a fresh selection
            if (attempt++ > 0 && await row.getByRole('radio').isChecked()) {
                await this.shippingMethodRows
                    .filter({
                        hasNot: this.page.getByRole('cell', { name: method.title, exact: true }),
                    })
                    .first()
                    .getByRole('radio')
                    .check();

                await this.waitForCheckoutToSettle(1_000);
            }

            await row.getByRole('radio').check();

            await expect(row.getByRole('radio')).toBeChecked();

            await expect
                .poll(() => this.getShippingAmount(), { timeout: 15_000 })
                .toBe(price);
        }).toPass({ timeout: 60_000 });

        await this.waitForCheckoutToSettle();

        // Still selected once everything has settled
        await expect(row.getByRole('radio')).toBeChecked();
        expect(await this.getShippingAmount()).toBe(price);

        return price;
    }

    async verifyShippingMethodSelected(method: ShippingMethod): Promise<void> {
        await expect(this.shippingMethodRow(method).getByRole('radio')).toBeChecked();
    }

    // ---------- Payment methods (Braintree) ----------

    /** Choosing Credit Card shows the Braintree card number, expiry and CVV fields directly. */
    async selectCreditCard(): Promise<void> {
        await this.creditCardRadio.check();

        await expect(this.cardNumberInput).toBeVisible({ timeout: 30_000 });
        await expect(this.cardCvvInput).toBeVisible();
    }

    /** Choosing PayPal replaces Place Order with PayPal's own button. */
    async selectPayPal(): Promise<void> {
        await this.payPalRadio.check();

        await expect(this.payPalRedirectNote).toBeVisible({ timeout: 30_000 });
    }

    async fillCardDetails(card: CardDetails): Promise<void> {
        await this.cardNumberInput.fill(card.number);
        await this.cardExpiryInput.fill(card.expiry);

        if (card.cvv !== undefined) {
            await this.cardCvvInput.fill(card.cvv);
        }
    }

    async payWithCard(card: CardDetails): Promise<void> {
        await this.selectCreditCard();
        await this.fillCardDetails(card);
    }

    async applyDiscountCode(code: string): Promise<void> {
        await this.discountCodeInput.fill(code);
        await this.applyDiscountButton.click();
    }

    // ---------- Order summary ----------

    async getSubtotal(): Promise<number> {
        return this.parsePrice(await this.subtotalValue.textContent());
    }

    /** Returns null while the summary still says "Not yet calculated". */
    async getShippingAmount(): Promise<number | null> {
        const text = (await this.shippingValue.textContent())?.trim() ?? '';

        if (/not yet calculated/i.test(text)) {
            return null;
        }

        return this.parsePrice(text);
    }

    async getTax(): Promise<number> {
        if (await this.taxLabel.count() === 0) {
            return 0;
        }

        return this.parsePrice(await this.taxValue.textContent());
    }

    async getDiscount(): Promise<number> {
        if (await this.discountValue.count() === 0) {
            return 0;
        }

        return Math.abs(this.parsePrice(await this.discountValue.textContent()));
    }

    async getOrderTotal(): Promise<number> {
        return this.parsePrice(await this.orderTotalValue.textContent());
    }

    async getOrderTotals(): Promise<OrderTotals> {
        return {
            subtotal: await this.getSubtotal(),
            shipping: await this.getShippingAmount(),
            tax: await this.getTax(),
            discount: await this.getDiscount(),
            total: await this.getOrderTotal(),
        };
    }

    /** Order Total must equal Subtotal + Shipping + Tax - Discount. */
    async verifyOrderTotalIsCalculatedCorrectly(): Promise<OrderTotals> {
        let totals!: OrderTotals;

        await expect(async () => {
            totals = await this.getOrderTotals();

            const expectedTotal =
                totals.subtotal + (totals.shipping ?? 0) + totals.tax - totals.discount;

            expect(totals.total).toBeCloseTo(expectedTotal, 2);
        }).toPass({ timeout: 30_000 });

        return totals;
    }

    async getLineItemQuantity(): Promise<number> {
        return Number(await this.lineItemQuantityInput.inputValue());
    }

    async increaseQuantity(): Promise<void> {
        const quantity = await this.getLineItemQuantity();

        await this.increaseQuantityButton.click();

        await expect(this.lineItemQuantityInput).toHaveValue(String(quantity + 1));

        await this.waitForCheckoutToSettle();
    }

    async decreaseQuantity(): Promise<void> {
        const quantity = await this.getLineItemQuantity();

        await this.decreaseQuantityButton.click();

        await expect(this.lineItemQuantityInput).toHaveValue(String(quantity - 1));

        await this.waitForCheckoutToSettle();
    }

    async removeItem(): Promise<void> {
        await this.removeItemButton.click();
    }

    async acceptTerms(): Promise<void> {
        await this.termsCheckbox.check();
    }

    async placeOrder(): Promise<void> {
        await expect(this.placeOrderButton).toBeEnabled();

        await this.placeOrderButton.click();
    }

    async verifyOrderPlaced(): Promise<void> {
        await expect(this.page).toHaveURL(/success|confirmation|order/i, { timeout: 60_000 });
    }

    // ---------- Sign in ----------

    async openSignInPanel(): Promise<void> {
        // Off-screen (CSS transform) when closed, so toBeVisible() would always pass
        await expect(this.signInPanel).not.toBeInViewport();

        await this.signInButton.click();

        await expect(this.signInPanel).toBeInViewport();
    }
}
