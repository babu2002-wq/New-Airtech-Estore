import { expect, FrameLocator, Locator, Page, Request } from '@playwright/test';
import { BasePage } from './BasePage';
import { escapeRegExp } from './components/HeaderComponent';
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
    readonly shippingMethodsRadioGroup: Locator;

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
    readonly cardValidationMessage: Locator;
    readonly payPalRedirectNote: Locator;
    readonly payPalButtonFrame: Locator;

    // Discount code (collapsed behind a disclosure button by default)
    readonly discountCodeDisclosureButton: Locator;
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
    readonly termsValidationAlert: Locator;
    readonly placeOrderButton: Locator;
    readonly validationToast: Locator;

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
            name: 'Sign in',
            exact: true,
        });

        // New build: a modal dialog, not an off-canvas complementary panel
        this.signInPanel = page.getByRole('dialog').filter({
            has: page.getByRole('heading', { name: 'Sign in' }),
        });

        // Shipping address (combined "Contact & shipping address" section; there is
        // no longer a separate "Shipping Address" heading)
        this.shippingAddressHeading = main.getByRole('heading', {
            name: 'Contact & shipping address',
            exact: true,
        });

        this.emailInput = page.locator('#customer-email');

        // Logged-in customer only: account email is locked and saved addresses are offered
        this.signedInAsText = main.getByText(/^Signed in as /);
        this.accountEmailNote = main.getByText('Your order confirmation will be sent to your account email.');
        this.shipToSelect = main.getByRole('combobox', { name: 'Ship to' });
        this.billToSelect = main.getByRole('combobox', { name: 'Bill to' });
        this.lookingUpShippingMethods = main.getByText('Looking up shipping methods…');

        // New build: a switch, not a checkbox
        this.createAccountCheckbox = main.getByRole('switch', {
            name: 'Create an account For faster checkout next time',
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
            name: 'Billing address',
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

        // Shipping methods (ShipperHQ). New build: a radiogroup grouped by
        // carrier, not a table.
        this.shippingMethodsSection = CheckoutPage.sectionCard(
            main.getByRole('heading', { name: 'Shipping method', exact: true }),
        );

        this.shippingMethodsPlaceholder = this.shippingMethodsSection.getByText(
            'Shipping rates for your order will show here once you enter your shipping address.',
            { exact: true },
        );

        this.shippingMethodsRadioGroup = this.shippingMethodsSection.getByRole('radiogroup', {
            name: 'Shipping methods',
        });

        // Payment methods (Braintree)
        this.paymentMethodsSection = CheckoutPage.sectionCard(
            main.getByRole('heading', { name: 'Payment', exact: true }),
        );

        // Separate options since the new build (previously one "Credit Card or PayPal" option);
        // accessible names now include descriptive subtext, so match a prefix
        this.creditCardRadio = this.paymentMethodsSection.getByRole('radio', {
            name: /^Credit card\b/,
        });

        this.payPalRadio = this.paymentMethodsSection.getByRole('radio', {
            name: /^PayPal\b/,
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

        // The new build no longer reports which part of the card is wrong
        // (missing CVV, invalid number, expired, too-short CVV); it shows this
        // one generic message instead, outside paymentMethodsSection's scope
        this.cardValidationMessage = page.getByText(
            /complete your card details or PayPal sign-in/i,
        ).first();

        // With PayPal chosen, Place Order is replaced by PayPal's own button
        this.payPalRedirectNote = page.getByText("You'll be redirected to PayPal to complete your purchase.");
        this.payPalButtonFrame = page.locator('iframe[title*="PayPal" i], iframe[name^="__zoid__paypal"], iframe[src*="paypal.com"]').first();

        // Order summary (new build: shares its "Payment"/"Order summary" parent
        // landmark, and the discount code moved here behind a disclosure button)
        this.orderSummary = CheckoutPage.sectionCard(
            main.getByRole('heading', { name: 'Order summary', exact: true }),
        );

        this.discountCodeDisclosureButton = this.orderSummary.getByRole('button', {
            name: /^Discount code\b/,
        });

        this.discountCodeInput = this.orderSummary.getByRole('textbox', {
            name: 'Discount code',
            exact: true,
        });

        this.applyDiscountButton = this.orderSummary.getByRole('button', {
            name: 'Apply',
            exact: true,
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

        this.taxLabel = this.summaryRow('Tax').locator('dt');
        this.taxValue = this.summaryValue('Tax');

        this.discountValue = this.summaryValue('Discount');

        this.orderTotalValue = this.summaryValue('Order total');

        this.termsCheckbox = this.orderSummary.getByRole('checkbox', {
            name: /I agree to the Warranty\/Terms and Conditions/,
        });

        // On an attempted submit, an unaccepted checkbox gets aria-invalid plus
        // this alert as the next sibling of its own wrapper div
        this.termsValidationAlert = this.termsCheckbox
            .locator('xpath=../following-sibling::*[@role="alert"][1]');

        this.placeOrderButton = this.orderSummary.getByRole('button', {
            name: 'Place order',
            exact: true,
        });

        // The new build never disables Place Order; clicking it with an
        // incomplete/invalid form instead highlights the offending fields
        // (aria-invalid + an inline "This field is required." alert) and
        // raises this toast, without submitting the order
        this.validationToast = page.getByText('Please fill in the highlighted fields.');
    }

    /** Climbs from a section heading to its card container (new build has no stable id/data-testid). */
    private static sectionCard(heading: Locator): Locator {
        return heading.locator('xpath=ancestor::*[contains(@class, "rounded-2xl")][1]');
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

    /**
     * Order summary rows are a <dl> of <div><dt>…</dt><dd>…</dd></div> pairs
     * (not plain text with a sibling <span>). Matched by text, not accessible
     * name: "term"/"definition" are not name-from-content roles, so a <dt>'s
     * accessible name is empty even though its text reads "Subtotal" etc.
     * The prefix match also tolerates "Shipping" gaining a nested carrier
     * note once a method is chosen (e.g. "ShippingUPS · UPS® Ground").
     */
    private summaryRow(label: string): Locator {
        return this.orderSummary.locator('dl > div').filter({
            hasText: new RegExp(`^${escapeRegExp(label)}`),
        });
    }

    private summaryValue(label: string): Locator {
        return this.summaryRow(label).locator('dd');
    }

    /**
     * Checks/unchecks a checkbox, radio or switch, tolerating controls whose
     * native input is visually hidden (sr-only, styled via a sibling) —
     * `{ force: true }` alone is unreliable there (its 1x1 box sometimes
     * resolves a click to the wrong point), so its wrapping <label> is
     * clicked instead when one exists. Not every control has one (e.g. the
     * terms checkbox), so that is force-clicked directly as a fallback.
     * A no-op if already in the desired state.
     */
    private async setCheckedViaLabel(control: Locator, checked: boolean): Promise<void> {
        if (await control.isChecked() === checked) {
            return;
        }

        const label = control.locator('xpath=ancestor::label[1]');

        if (await label.count() > 0) {
            await label.click();
        } else {
            await control.click({ force: true });
        }

        await expect(control).toBeChecked({ checked });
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
        await this.setCheckedViaLabel(this.createAccountCheckbox, true);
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
            if (!(await this.shippingMethodsRadioGroup.getByRole('radio').first().isVisible())) {
                const postcode = await this.shippingPostcodeInput.inputValue();

                await this.shippingPostcodeInput.fill('');
                await this.shippingPostcodeInput.fill(postcode);
            }

            await expect(this.shippingMethodsRadioGroup.getByRole('radio').first()).toBeVisible({ timeout: 30_000 });
        }).toPass({ timeout: 90_000 });

        await this.waitForCheckoutToSettle();
    }

    /**
     * Each radio's accessible name combines its title and price (e.g.
     * "UPS® Ground $20.20"), so a method is found by a title prefix match.
     */
    private shippingMethodLabel(method: ShippingMethod): Locator {
        return this.shippingMethodsRadioGroup.locator('label').filter({
            has: this.page.getByRole('radio', { name: new RegExp(`^${escapeRegExp(method.title)} `) }),
        });
    }

    /**
     * The radio's title/price are its own last two <span> siblings (not table
     * cells); a selected radio renders an extra decorative checkmark span
     * before them, so they are matched from the end, not by fixed index.
     */
    private shippingMethodPriceBadge(method: ShippingMethod): Locator {
        return this.shippingMethodLabel(method).locator('> span:last-child');
    }

    async getShippingRates(): Promise<ShippingRate[]> {
        const rates: ShippingRate[] = [];
        const groups = await this.shippingMethodsRadioGroup.locator(':scope > div').all();

        for (const group of groups) {
            const carrier = (await group.getByRole('paragraph').textContent())?.trim() ?? '';

            for (const label of await group.locator('label').all()) {
                const title = (await label.locator('> span:nth-last-child(2)').textContent())?.trim() ?? '';
                const priceText = (await label.locator('> span:last-child').textContent())?.trim() ?? '';

                rates.push({
                    title,
                    carrier,
                    price: priceText === 'Free' ? 0 : this.parsePrice(priceText),
                });
            }
        }

        return rates;
    }

    async getShippingMethodPrice(method: ShippingMethod): Promise<number> {
        const priceBadge = this.shippingMethodPriceBadge(method);

        await expect(priceBadge).toBeVisible();

        const text = await priceBadge.textContent();

        return text?.trim() === 'Free' ? 0 : this.parsePrice(text);
    }

    /**
     * Selects a ShipperHQ method and waits until the order summary shows
     * its price. Returns the selected method's price.
     * A background address re-save can clear the selection, so it is retried.
     */
    async selectShippingMethod(method: ShippingMethod): Promise<number> {
        const label = this.shippingMethodLabel(method);
        const radio = label.getByRole('radio');

        await this.waitForCheckoutToSettle();

        await expect(label).toHaveCount(1);

        let price = 0;
        let attempt = 0;

        await expect(async () => {
            price = await this.getShippingMethodPrice(method);

            // Re-checking an already checked radio sends nothing, so on a retry
            // pick a different method first to force a fresh selection
            if (attempt++ > 0 && await radio.isChecked()) {
                const otherRadio = this.shippingMethodsRadioGroup
                    .locator('label')
                    .filter({
                        hasNot: this.page.getByRole('radio', {
                            name: new RegExp(`^${escapeRegExp(method.title)} `),
                        }),
                    })
                    .first()
                    .getByRole('radio');

                await this.setCheckedViaLabel(otherRadio, true);

                await this.waitForCheckoutToSettle(1_000);
            }

            await this.setCheckedViaLabel(radio, true);

            await expect
                .poll(() => this.getShippingAmount(), { timeout: 15_000 })
                .toBe(price);
        }).toPass({ timeout: 60_000 });

        await this.waitForCheckoutToSettle();

        // Still selected once everything has settled
        await expect(radio).toBeChecked();
        expect(await this.getShippingAmount()).toBe(price);

        return price;
    }

    async verifyShippingMethodSelected(method: ShippingMethod): Promise<void> {
        await expect(this.shippingMethodLabel(method).getByRole('radio')).toBeChecked();
    }

    // ---------- Payment methods (Braintree) ----------

    /** Choosing Credit Card shows the Braintree card number, expiry and CVV fields directly. */
    async selectCreditCard(): Promise<void> {
        await this.setCheckedViaLabel(this.creditCardRadio, true);

        await expect(this.cardNumberInput).toBeVisible({ timeout: 30_000 });
        await expect(this.cardCvvInput).toBeVisible();
    }

    /** Choosing PayPal replaces Place Order with PayPal's own button. */
    async selectPayPal(): Promise<void> {
        await this.setCheckedViaLabel(this.payPalRadio, true);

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

    /** The discount code field is collapsed behind a disclosure button by default. */
    async openDiscountCodeForm(): Promise<void> {
        if (await this.discountCodeDisclosureButton.getAttribute('aria-expanded') !== 'true') {
            await this.discountCodeDisclosureButton.click();
        }

        await expect(this.discountCodeInput).toBeVisible();
    }

    async applyDiscountCode(code: string): Promise<void> {
        await this.openDiscountCodeForm();
        await this.discountCodeInput.fill(code);
        await this.applyDiscountButton.click();
    }

    // ---------- Order summary ----------

    async getSubtotal(): Promise<number> {
        return this.parsePrice(await this.subtotalValue.textContent());
    }

    /** Returns null before an address is entered ("Not yet calculated") or before a method is chosen ("Choose a method"). */
    async getShippingAmount(): Promise<number | null> {
        const text = (await this.shippingValue.textContent())?.trim() ?? '';

        if (/not yet calculated/i.test(text) || /choose a method/i.test(text)) {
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
        // The input is briefly disabled while a prior action settles; clicking
        // +/- during that window is a no-op, so settle first
        await this.waitForCheckoutToSettle();

        const quantity = await this.getLineItemQuantity();

        await this.increaseQuantityButton.click();

        await expect(this.lineItemQuantityInput).toHaveValue(String(quantity + 1));

        await this.waitForCheckoutToSettle();
    }

    async decreaseQuantity(): Promise<void> {
        await this.waitForCheckoutToSettle();

        const quantity = await this.getLineItemQuantity();

        await this.decreaseQuantityButton.click();

        await expect(this.lineItemQuantityInput).toHaveValue(String(quantity - 1));

        await this.waitForCheckoutToSettle();
    }

    async removeItem(): Promise<void> {
        await this.removeItemButton.click();
    }

    async acceptTerms(): Promise<void> {
        await this.setCheckedViaLabel(this.termsCheckbox, true);
    }

    async declineTerms(): Promise<void> {
        await this.setCheckedViaLabel(this.termsCheckbox, false);
    }

    async placeOrder(): Promise<void> {
        await expect(this.placeOrderButton).toBeEnabled();

        await this.placeOrderButton.click();
    }

    /**
     * The new build never disables Place Order; clicking it on an incomplete
     * or invalid form highlights the offending fields instead of submitting.
     */
    async attemptPlaceOrder(): Promise<void> {
        await this.placeOrderButton.click();
    }

    async verifyOrderPlaced(): Promise<void> {
        await expect(this.page).toHaveURL(/success|confirmation|order/i, { timeout: 60_000 });
    }

    async verifyOrderNotPlaced(): Promise<void> {
        await expect(this.page).toHaveURL(/\/checkout/);
    }

    // ---------- Sign in ----------

    async openSignInPanel(): Promise<void> {
        // Off-screen (CSS transform) when closed, so toBeVisible() would always pass
        await expect(this.signInPanel).not.toBeInViewport();

        await this.signInButton.click();

        await expect(this.signInPanel).toBeInViewport();
    }
}
