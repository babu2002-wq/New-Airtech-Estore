import { test, expect } from '../../src/fixtures/merge.fixture';
import {
  billingAddress,
  californiaTaxLabel,
  checkoutProductSlug,
  expectedCarriers,
  guestEmail,
  invalidDiscountCode,
  shippingAddresses,
  shippingMethods,
  testCards,
} from '../../src/data/checkoutData';

test.describe('Guest Checkout', () => {

  // Every test waits on live ShipperHQ / Braintree responses, and the
  // environment intermittently answers checkout actions with HTTP 520
  test.describe.configure({ timeout: 120_000, retries: 2 });

  test.beforeEach(async ({ productDetails, cartPage, checkoutPage }) => {
    await productDetails.gotoProduct(checkoutProductSlug);

    await productDetails.addToCart();

    await productDetails.viewCart();

    await cartPage.verifyCartPage();

    await cartPage.proceedToCheckout();

    await checkoutPage.waitForCheckoutReady();
  });


  test.describe('Page load', () => {

    test('Guest user should see all checkout sections', async ({
      checkoutPage,
    }) => {
      await checkoutPage.verifyCheckoutPage();

      await expect(checkoutPage.signInButton).toBeVisible();
      await expect(checkoutPage.emailInput).toBeVisible();
      await expect(checkoutPage.createAccountCheckbox).toBeVisible();
      await expect(checkoutPage.termsCheckbox).toBeVisible();

      // Credit Card and PayPal are separate options, neither chosen up front
      await expect(checkoutPage.creditCardRadio).not.toBeChecked();
      await expect(checkoutPage.payPalRadio).not.toBeChecked();
    });


    test('Shipping methods should ask for an address before one is entered', async ({
      checkoutPage,
    }) => {
      await expect(checkoutPage.shippingMethodsPlaceholder).toBeVisible();

      await expect(checkoutPage.shippingMethodsRadioGroup).not.toBeVisible();
    });


    test('Order summary should show subtotal and shipping as not yet calculated', async ({
      checkoutPage,
    }) => {
      await expect(checkoutPage.lineItemQuantityInput).toHaveValue('1');

      expect(await checkoutPage.getSubtotal()).toBeGreaterThan(0);

      expect(await checkoutPage.getShippingAmount()).toBeNull();
    });


    test('Place Order should highlight required fields on an empty checkout form', async ({
      checkoutPage,
    }) => {
      // The new build never disables Place Order (no disabled attribute, aria-disabled,
      // or pointer-events change regardless of form state); instead, clicking it with an
      // incomplete form highlights every empty required field and leaves the order unplaced.
      await checkoutPage.attemptPlaceOrder();

      await expect(checkoutPage.validationToast).toBeVisible();
      await expect(checkoutPage.emailInput).toHaveAttribute('aria-invalid', 'true');
      await expect(checkoutPage.shippingFirstNameInput).toHaveAttribute('aria-invalid', 'true');
      await expect(checkoutPage.termsCheckbox).toHaveAttribute('aria-invalid', 'true');

      await checkoutPage.verifyOrderNotPlaced();
    });


    test('Sign In button should open the sign in panel', async ({
      checkoutPage,
    }) => {
      await checkoutPage.openSignInPanel();
    });

  });


  test.describe('Shipping address', () => {

    test('Invalid email should fail browser validation', async ({
      checkoutPage,
    }) => {
      await checkoutPage.fillEmail('invalid-email');

      const isValid = await checkoutPage.emailInput.evaluate(
        (input: HTMLInputElement) => input.checkValidity(),
      );

      expect(isValid).toBe(false);
    });


    test('Create account checkbox should show password fields', async ({
      checkoutPage,
    }) => {
      await expect(checkoutPage.accountPasswordInput).not.toBeVisible();

      await checkoutPage.checkCreateAccount();

      await expect(checkoutPage.accountPasswordInput).toBeVisible();
      await expect(checkoutPage.accountConfirmPasswordInput).toBeVisible();
    });


    test('Billing should default to the shipping address and show its form when unticked', async ({
      checkoutPage,
    }) => {
      // New build: ticked by default, so the billing form starts hidden
      await expect(checkoutPage.billingSameAsShippingCheckbox).toBeChecked();
      await expect(checkoutPage.billingFirstNameInput).not.toBeVisible();

      await checkoutPage.setBillingSameAsShipping(false);

      await expect(checkoutPage.billingAddressHeading).toBeVisible();
      await expect(checkoutPage.billingFirstNameInput).toBeVisible();
      await expect(checkoutPage.billingCountrySelect).toHaveValue('US');

      await checkoutPage.setBillingSameAsShipping(true);

      await expect(checkoutPage.billingFirstNameInput).not.toBeVisible();
    });


    test('Phone should be marked as a mobile number by default and can be unticked', async ({
      checkoutPage,
    }) => {
      await expect(checkoutPage.shippingMobileNumberCheckbox).toBeChecked();
      await expect(checkoutPage.mobileNumberHint).toHaveText(
        'Untick if this is a landline — verification codes will then be sent by voice call or email only, not SMS.',
      );

      await checkoutPage.shippingMobileNumberCheckbox.uncheck();
      await expect(checkoutPage.shippingMobileNumberCheckbox).not.toBeChecked();

      await checkoutPage.shippingMobileNumberCheckbox.check();
      await expect(checkoutPage.shippingMobileNumberCheckbox).toBeChecked();
    });


    test('A separate billing address should have its own mobile number checkbox', async ({
      checkoutPage,
    }) => {
      await expect(checkoutPage.billingMobileNumberCheckbox).toHaveCount(0);

      await checkoutPage.setBillingSameAsShipping(false);

      await expect(checkoutPage.billingMobileNumberCheckbox).toBeChecked();

      await checkoutPage.billingMobileNumberCheckbox.uncheck();

      // Independent of the shipping phone's setting
      await expect(checkoutPage.shippingMobileNumberCheckbox).toBeChecked();
    });


    test('Entering a US address should add tax to the order summary', async ({
      checkoutPage,
    }) => {
      await checkoutPage.fillShippingAddress(
        shippingAddresses.california,
        guestEmail,
      );

      await expect(checkoutPage.taxLabel).toHaveText(californiaTaxLabel, {
        timeout: 30_000,
      });

      expect(await checkoutPage.getTax()).toBeGreaterThan(0);

      await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();
    });

  });


  test.describe('Shipping methods (ShipperHQ)', () => {

    test.beforeEach(async ({ checkoutPage }) => {
      await checkoutPage.fillShippingAddress(
        shippingAddresses.california,
        guestEmail,
      );

      await checkoutPage.waitForShippingMethods();
    });


    test('ShipperHQ should return shipping methods after the address is entered', async ({
      checkoutPage,
    }) => {
      await expect(checkoutPage.shippingMethodsPlaceholder).not.toBeVisible();

      await expect(checkoutPage.shippingMethodsRadioGroup).toBeVisible();

      const rates = await checkoutPage.getShippingRates();

      expect(rates.length).toBeGreaterThan(0);

      for (const carrier of expectedCarriers) {
        expect(rates.some((rate) => rate.carrier === carrier)).toBe(true);
      }

      for (const rate of rates) {
        expect(rate.title).not.toBe('');
        expect(rate.price).toBeGreaterThanOrEqual(0);
      }
    });


    test('Free pickup should be offered at $0.00', async ({
      checkoutPage,
    }) => {
      const price = await checkoutPage.getShippingMethodPrice(
        shippingMethods.freePickup,
      );

      expect(price).toBe(0);
    });


    for (const [name, method] of Object.entries(shippingMethods)) {

      test(`Selecting ${name} should add its price to the order total`, async ({
        checkoutPage,
      }) => {
        const subtotal = await checkoutPage.getSubtotal();

        const methodPrice = await checkoutPage.selectShippingMethod(method);

        await checkoutPage.verifyShippingMethodSelected(method);

        expect(await checkoutPage.getShippingAmount()).toBe(methodPrice);

        const totals = await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();

        expect(totals.subtotal).toBe(subtotal);

        expect(totals.total).toBeCloseTo(
          subtotal + methodPrice + totals.tax,
          2,
        );
      });

    }


    test('Switching shipping method should recalculate the order total', async ({
      checkoutPage,
    }) => {
      const groundPrice = await checkoutPage.selectShippingMethod(
        shippingMethods.fedexGround,
      );

      const groundTotals = await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();

      const upsPrice = await checkoutPage.selectShippingMethod(
        shippingMethods.upsGround,
      );

      const upsTotals = await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();

      expect(upsTotals.total - groundTotals.total).toBeCloseTo(
        upsPrice - groundPrice,
        2,
      );
    });


    test('Changing the address should refresh the shipping rates', async ({
      checkoutPage,
    }) => {
      const usRates = await checkoutPage.getShippingRates();

      await checkoutPage.fillShippingAddress(shippingAddresses.canada);

      await expect
        .poll(
          async () => JSON.stringify(await checkoutPage.getShippingRates()),
          { timeout: 60_000 },
        )
        .not.toBe(JSON.stringify(usRates));

      const canadaRates = await checkoutPage.getShippingRates();

      expect(canadaRates.length).toBeGreaterThan(0);
    });


    test('Changing quantity should recalculate subtotal, shipping and total', async ({
      checkoutPage,
    }) => {
      const unitPrice = await checkoutPage.getSubtotal();

      await checkoutPage.selectShippingMethod(shippingMethods.fedexGround);

      await checkoutPage.increaseQuantity();

      await expect
        .poll(() => checkoutPage.getSubtotal(), { timeout: 30_000 })
        .toBeCloseTo(unitPrice * 2, 2);

      // ShipperHQ re-rates the cart; the summary must follow the current rate
      await checkoutPage.verifyShippingMethodSelected(shippingMethods.fedexGround);

      const newShipping = await checkoutPage.getShippingMethodPrice(
        shippingMethods.fedexGround,
      );

      await expect
        .poll(() => checkoutPage.getShippingAmount(), { timeout: 30_000 })
        .toBe(newShipping);

      await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();
    });

  });


  test.describe('Order summary', () => {

    test('Decrease quantity should be disabled at quantity 1', async ({
      checkoutPage,
    }) => {
      await expect(checkoutPage.lineItemQuantityInput).toHaveValue('1');

      await expect(checkoutPage.decreaseQuantityButton).toBeDisabled();
    });


    test('Increasing then decreasing quantity should restore the subtotal', async ({
      checkoutPage,
    }) => {
      const unitPrice = await checkoutPage.getSubtotal();

      await checkoutPage.increaseQuantity();

      await expect
        .poll(() => checkoutPage.getSubtotal(), { timeout: 30_000 })
        .toBeCloseTo(unitPrice * 2, 2);

      await checkoutPage.decreaseQuantity();

      await expect
        .poll(() => checkoutPage.getSubtotal(), { timeout: 30_000 })
        .toBeCloseTo(unitPrice, 2);
    });


    test('Removing the only item should redirect to an empty cart', async ({
      checkoutPage,
      cartPage,
    }) => {
      await checkoutPage.removeItem();

      await expect(cartPage.emptyCartMessage).toBeVisible({ timeout: 30_000 });

      await cartPage.verifyCurrentUrl();
    });


    test('Apply Discount should be enabled only after a code is entered', async ({
      checkoutPage,
    }) => {
      await checkoutPage.openDiscountCodeForm();

      await expect(checkoutPage.applyDiscountButton).toBeDisabled();

      await checkoutPage.discountCodeInput.fill(invalidDiscountCode);

      await expect(checkoutPage.applyDiscountButton).toBeEnabled();
    });


    test('Invalid discount code should not change the order total', async ({
      checkoutPage,
    }) => {
      const totalBefore = await checkoutPage.getOrderTotal();

      await checkoutPage.applyDiscountCode(invalidDiscountCode);

      await expect(checkoutPage.applyDiscountButton).toBeEnabled({ timeout: 30_000 });

      expect(await checkoutPage.getDiscount()).toBe(0);

      expect(await checkoutPage.getOrderTotal()).toBe(totalBefore);
    });

  });


  test.describe('Payment and place order', () => {

    test.beforeEach(async ({ checkoutPage }) => {
      await checkoutPage.fillShippingAddress(
        shippingAddresses.california,
        guestEmail,
      );

      await checkoutPage.waitForShippingMethods();

      await checkoutPage.selectShippingMethod(shippingMethods.upsGround);
    });


    test('Credit Card should show the secure card number, expiry and CVV fields', async ({
      checkoutPage,
    }) => {
      await checkoutPage.selectCreditCard();

      await expect(checkoutPage.creditCardRadio).toBeChecked();
      await expect(checkoutPage.cardExpiryInput).toBeVisible();
      await expect(checkoutPage.securePaymentNote).toBeVisible();
      await expect(checkoutPage.enterCardDetailsHint).toBeVisible();
      await expect(checkoutPage.payPalRedirectNote).toHaveCount(0);
    });


    test('PayPal should replace Place Order with the PayPal button', async ({
      checkoutPage,
    }) => {
      await checkoutPage.selectPayPal();

      await expect(checkoutPage.payPalRadio).toBeChecked();
      await expect(checkoutPage.placeOrderButton).toHaveCount(0);
      await expect(checkoutPage.payPalButtonFrame).toBeVisible({ timeout: 30_000 });

      // Switching back brings Place Order back
      await checkoutPage.selectCreditCard();

      await expect(checkoutPage.payPalRedirectNote).toHaveCount(0);
      await expect(checkoutPage.placeOrderButton).toBeVisible();
    });


    for (const [name, card] of Object.entries({
      'a missing CVV': testCards.visaWithoutCvv,
      'an invalid card number': testCards.invalidNumber,
      'a too-short CVV': testCards.shortCvv,
      'an expired card': testCards.expired,
    })) {

      test(`Place Order should show a validation message with ${name}`, async ({
        checkoutPage,
      }) => {
        // The new build never disables Place Order; clicking it with invalid/incomplete
        // card details instead shows this generic message and leaves the order unplaced.
        await checkoutPage.payWithCard(card);
        await checkoutPage.acceptTerms();

        await checkoutPage.attemptPlaceOrder();

        await expect(checkoutPage.cardValidationMessage).toBeVisible({ timeout: 5_000 });

        await checkoutPage.verifyOrderNotPlaced();
      });

    }


    test('Place Order should highlight the terms checkbox when left unaccepted', async ({
      checkoutPage,
    }) => {
      await checkoutPage.setBillingSameAsShipping(true);

      await checkoutPage.payWithCard(testCards.visa);

      await checkoutPage.attemptPlaceOrder();

      await expect(checkoutPage.termsCheckbox).toHaveAttribute('aria-invalid', 'true');
      await expect(checkoutPage.termsValidationAlert).toBeVisible();

      await checkoutPage.verifyOrderNotPlaced();

      // Accepting it clears the highlight
      await checkoutPage.acceptTerms();

      await expect(checkoutPage.termsCheckbox).not.toHaveAttribute('aria-invalid', 'true');
    });


    test('Place Order should highlight billing address fields when left empty', async ({
      checkoutPage,
    }) => {
      await checkoutPage.payWithCard(testCards.visa);
      await checkoutPage.acceptTerms();

      // A separate, empty billing address is required once unticked from shipping
      await checkoutPage.setBillingSameAsShipping(false);

      await checkoutPage.attemptPlaceOrder();

      await expect(checkoutPage.validationToast).toBeVisible();
      await expect(checkoutPage.billingFirstNameInput).toHaveAttribute('aria-invalid', 'true');
      await expect(checkoutPage.billingStreet1Input).toHaveAttribute('aria-invalid', 'true');

      await checkoutPage.verifyOrderNotPlaced();
    });


    test('Place Order should be enabled with a separate billing address', async ({
      checkoutPage,
    }) => {
      await checkoutPage.fillBillingAddress(billingAddress);

      await checkoutPage.payWithCard(testCards.visa);

      await checkoutPage.acceptTerms();

      await expect(checkoutPage.placeOrderButton).toBeEnabled();
    });


    test('Final order total should match subtotal + shipping + tax before placing order', async ({
      checkoutPage,
    }) => {
      await checkoutPage.setBillingSameAsShipping(true);

      await checkoutPage.payWithCard(testCards.visa);

      await checkoutPage.acceptTerms();

      const upsPrice = await checkoutPage.getShippingMethodPrice(shippingMethods.upsGround);

      const totals = await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();

      expect(totals.shipping).toBe(upsPrice);

      expect(totals.total).toBeCloseTo(totals.subtotal + upsPrice + totals.tax, 2);

      await expect(checkoutPage.placeOrderButton).toBeEnabled();
    });


    test.describe('Place order', () => {

      test.skip(
        process.env.PLACE_ORDER !== 'true',
        'Creates a real order and needs reCAPTCHA to accept automated traffic. Set PLACE_ORDER=true to run.',
      );

      test('Guest user should be able to place an order', async ({
        checkoutPage,
      }) => {
        await checkoutPage.setBillingSameAsShipping(true);

        await checkoutPage.payWithCard(testCards.visa);

        await checkoutPage.acceptTerms();

        await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();

        await checkoutPage.placeOrder();

        await checkoutPage.verifyOrderPlaced();
      });

    });

  });

});
