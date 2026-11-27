import { test, expect } from '../../src/fixtures/merge.fixture';
import { CartLine, CartPage } from '../../src/pages/CartPage';
import { existingAddresses } from '../../src/data/addressData';
import {
  checkoutProductSlug,
  expectedCarriers,
  shippingAddresses,
  shippingMethods,
  testCards,
} from '../../src/data/checkoutData';

test.describe('Logged In Checkout', () => {

  // A logged-in cart lives on the server, so tests must not run in parallel.
  // 'default' mode (not 'serial') so one failure doesn't skip the rest.
  test.describe.configure({ mode: 'default', timeout: 120_000, retries: 2 });

  // The account's own cart is put aside for the run and restored afterwards
  let savedCart: CartLine[] = [];

  const accountContext = (browser: import('@playwright/test').Browser) => browser.newContext({
    baseURL: process.env.BASE_URL,
    storageState: 'playwright/.auth/user.json',
  });

  test.beforeAll(async ({ browser }) => {
    const context = await accountContext(browser);

    savedCart = await new CartPage(await context.newPage()).getLines();

    // Printed so the cart can be rebuilt by hand if a restore ever fails
    console.log('Saved account cart:', JSON.stringify(savedCart));

    await context.close();
  });

  test.afterAll(async ({ browser }) => {
    test.setTimeout(180_000);

    const context = await accountContext(browser);
    const cartPage = new CartPage(await context.newPage());

    await cartPage.removeAll();
    await cartPage.restoreLines(savedCart);

    expect(await cartPage.getLines()).toEqual(savedCart);

    await context.close();
  });

  test.beforeEach(async ({ productDetails, cartPage, checkoutPage }) => {
    await cartPage.removeAll();

    await productDetails.gotoProduct(checkoutProductSlug);

    await productDetails.addToCart();

    await productDetails.viewCart();

    await cartPage.verifyCartPage();

    await cartPage.proceedToCheckout();

    await checkoutPage.waitForCheckoutReady();
  });


  test.describe('Signed-in details', () => {

    test('Logged in user should be shown as signed in, without guest sign in or account creation', async ({
      checkoutPage,
    }) => {
      await checkoutPage.verifyCheckoutPage();

      await expect(checkoutPage.signedInAsText).toBeVisible();
      await expect(checkoutPage.signInButton).toHaveCount(0);
      await expect(checkoutPage.createAccountCheckbox).toHaveCount(0);
    });


    test('Account email should be pre-filled and locked', async ({
      checkoutPage,
    }) => {
      await expect(checkoutPage.emailInput).toHaveValue(process.env.TEST_USERNAME!);
      await expect(checkoutPage.emailInput).toBeDisabled();
      await expect(checkoutPage.accountEmailNote).toBeVisible();
    });

  });


  test.describe('Saved addresses', () => {

    test('Ship to should pre-select the default address and fill the form with it', async ({
      checkoutPage,
    }) => {
      expect(await checkoutPage.getSelectedShipTo()).toMatch(/\(Default\)$/);
      expect(await checkoutPage.getShipToOptions()).toContain('Enter a new address');

      await expect(checkoutPage.shippingStreet1Input).toHaveValue(existingAddresses.defaultShippingStreet);
      await expect(checkoutPage.shippingFirstNameInput).not.toHaveValue('');
    });


    test('Choosing another saved address should fill its details', async ({
      checkoutPage,
    }) => {
      await checkoutPage.selectSavedShippingAddress(existingAddresses.otherStreet);

      await expect(checkoutPage.shippingStreet1Input).toHaveValue(existingAddresses.otherStreet);
      await expect(checkoutPage.shippingCountrySelect).toHaveValue(existingAddresses.otherStreetCountry);
    });


    test('"Enter a new address" should clear the shipping form', async ({
      checkoutPage,
    }) => {
      await checkoutPage.useNewShippingAddress();

      for (const field of [
        checkoutPage.shippingFirstNameInput, checkoutPage.shippingLastNameInput,
        checkoutPage.shippingStreet1Input, checkoutPage.shippingCityInput, checkoutPage.shippingPostcodeInput,
      ]) {
        await expect(field).toHaveValue('');
      }

      await expect(checkoutPage.shippingCountrySelect).toHaveValue('US');
    });


    test('A different default billing address should be pre-selected under Bill to', async ({
      checkoutPage,
    }) => {
      // The account's default billing differs from its default shipping address
      await expect(checkoutPage.billingSameAsShippingCheckbox).not.toBeChecked();
      await expect(checkoutPage.billToSelect).toBeVisible();
      await expect(checkoutPage.billingStreet1Input).toHaveValue(existingAddresses.defaultBillingStreet);

      await checkoutPage.setBillingSameAsShipping(true);

      await expect(checkoutPage.billToSelect).not.toBeVisible();
    });

  });


  test.describe('Shipping methods and totals', () => {

    test('ShipperHQ should return shipping methods for a new address', async ({
      checkoutPage,
    }) => {
      await checkoutPage.fillShippingAddress(shippingAddresses.california);

      await checkoutPage.waitForShippingMethods();

      await checkoutPage.verifyShippingMethodsTableHeaders();

      const rates = await checkoutPage.getShippingRates();

      for (const carrier of expectedCarriers) {
        expect(rates.some((rate) => rate.carrier === carrier)).toBe(true);
      }
    });


    for (const [name, method] of Object.entries({
      fedexGround: shippingMethods.fedexGround,
      upsGround: shippingMethods.upsGround,
      freePickup: shippingMethods.freePickup,
    })) {

      test(`Logged in user selecting ${name} should get the correct order total`, async ({
        checkoutPage,
      }) => {
        await checkoutPage.fillShippingAddress(shippingAddresses.california);

        await checkoutPage.waitForShippingMethods();

        const methodPrice = await checkoutPage.selectShippingMethod(method);

        const totals = await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();

        expect(totals.shipping).toBe(methodPrice);

        expect(totals.total).toBeCloseTo(
          totals.subtotal + methodPrice + totals.tax,
          2,
        );
      });

    }


    test('Logged in user changing quantity should recalculate the order total', async ({
      checkoutPage,
    }) => {
      const unitPrice = await checkoutPage.getSubtotal();

      await checkoutPage.fillShippingAddress(shippingAddresses.california);

      await checkoutPage.waitForShippingMethods();

      await checkoutPage.selectShippingMethod(shippingMethods.upsGround);

      await checkoutPage.increaseQuantity();

      await expect
        .poll(() => checkoutPage.getSubtotal(), { timeout: 30_000 })
        .toBeCloseTo(unitPrice * 2, 2);

      await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();
    });

  });


  test.describe('Payment', () => {

    test('Place Order should be enabled with saved addresses, a valid card and the terms', async ({
      checkoutPage,
    }) => {
      // Saved default shipping and billing addresses, no typing needed. A rate is
      // pre-selected, but choose one explicitly so it is confirmed before paying.
      await checkoutPage.waitForShippingMethods();
      await checkoutPage.selectShippingMethod(shippingMethods.freePickup);

      await checkoutPage.payWithCard(testCards.visa);

      await expect(checkoutPage.placeOrderButton).toBeDisabled();

      await checkoutPage.acceptTerms();

      await expect(checkoutPage.placeOrderButton).toBeEnabled();

      await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();
    });


    test('CVV should be required for a logged in user too', async ({
      checkoutPage,
    }) => {
      await checkoutPage.waitForShippingMethods();

      await checkoutPage.payWithCard(testCards.visaWithoutCvv);
      await checkoutPage.acceptTerms();

      await expect(checkoutPage.placeOrderButton).toBeDisabled();

      await checkoutPage.cardCvvInput.fill(testCards.visa.cvv);

      await expect(checkoutPage.placeOrderButton).toBeEnabled();
    });


    test('PayPal should replace Place Order with the PayPal button', async ({
      checkoutPage,
    }) => {
      await checkoutPage.waitForShippingMethods();

      await checkoutPage.selectPayPal();

      await expect(checkoutPage.placeOrderButton).toHaveCount(0);
      await expect(checkoutPage.payPalButtonFrame).toBeVisible({ timeout: 30_000 });
    });

  });


  test.describe('Place order', () => {

    test.skip(
      process.env.PLACE_ORDER !== 'true',
      'Creates a real order and needs reCAPTCHA to accept automated traffic. Set PLACE_ORDER=true to run.',
    );

    test('Logged in user should be able to place an order', async ({
      checkoutPage,
    }) => {
      await checkoutPage.fillShippingAddress(shippingAddresses.california);

      await checkoutPage.waitForShippingMethods();

      await checkoutPage.selectShippingMethod(shippingMethods.upsGround);

      await checkoutPage.setBillingSameAsShipping(true);

      await checkoutPage.payWithCard(testCards.visa);

      await checkoutPage.acceptTerms();

      await checkoutPage.verifyOrderTotalIsCalculatedCorrectly();

      await checkoutPage.placeOrder();

      await checkoutPage.verifyOrderPlaced();
    });

  });

});
