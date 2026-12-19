import { test, expect } from '../../src/fixtures/merge.fixture';

const productSlug = '65r-3-8-hose-1-4-mnpt-10';
const secondProductSlug = 'airtac-2-12-cans-per-case';

const estimateDestination = {
  countryCode: 'US',
  region: 'California',
  postcode: '92647',
  city: 'Huntington Beach',
};

test.describe('Cart Page', () => {

  /** Adds products from their pages and opens the cart; returns name and price of each. */
  const addToCartAndOpenCart = async (
    { productDetails, cartPage }: {
      productDetails: import('../../src/pages/ProductDetailsPage').ProductDetailsPage;
      cartPage: import('../../src/pages/CartPage').CartPage;
    },
    slugs: string[],
  ) => {
    const products: { name: string; price: number }[] = [];

    for (const slug of slugs) {
      await productDetails.gotoProduct(slug);

      products.push({
        name: await productDetails.getProductName(),
        price: await productDetails.getProductPrice(),
      });

      await productDetails.addToCart();
      await productDetails.closeMiniCart();
    }

    await cartPage.gotoCart();
    await cartPage.verifyCartPage();

    return products;
  };


  test.describe('Empty cart', () => {

    test('User should be able to view the empty cart page', async ({
      cartPage,
    }) => {
      await cartPage.gotoCart();

      await cartPage.verifyCartIsEmpty();
      await expect(cartPage.emptyCartHeading).toBeVisible();
      await expect(cartPage.proceedToCheckoutButton).toHaveCount(0);
    });


    test('Continue shopping should go back to the home page', async ({
      cartPage,
      page,
    }) => {
      await cartPage.gotoCart();
      await expect(cartPage.emptyCartHeading).toBeVisible();
      await page.waitForLoadState('networkidle');

      await cartPage.continueShoppingLink.click();

      // The home page now resolves at a locale-prefixed URL ("/en-us") instead
      // of the bare root; the link briefly passes through "/en-us/cart" before
      // the client-side router settles there.
      await expect(page).toHaveURL(/\/en-us$/, { timeout: 15_000 });
    });

  });


  test.describe('Cart lines', () => {

    test('Added product should be displayed in cart', async ({
      productDetails,
      cartPage,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.verifyProductInCart(product.name);

      expect(await cartPage.getLinePrice(product.name)).toBe(product.price);
      expect(await cartPage.getSubtotal()).toBe(product.price);
      expect(await cartPage.getHeaderCartCount()).toBe(1);
    });


    test('Two products should each have a line and add up to the subtotal', async ({
      productDetails,
      cartPage,
    }) => {
      const products = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug, secondProductSlug]);

      for (const product of products) {
        await cartPage.verifyProductInCart(product.name);
        expect(await cartPage.getLinePrice(product.name)).toBe(product.price);
      }

      const sum = products.reduce((total, product) => total + product.price, 0);

      expect(await cartPage.getSubtotal()).toBeCloseTo(sum, 2);
      expect(await cartPage.getHeaderCartCount()).toBe(2);
    });

  });


  test.describe('Quantity', () => {

    test('Cart should calculate correct subtotal when quantity is changed', async ({
      productDetails,
      cartPage,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.setProductQuantity(product.name, 2);

      expect(await cartPage.getProductQuantity(product.name)).toBe(2);

      await expect.poll(() => cartPage.getSubtotal()).toBe(product.price * 2);
    });


    test('Plus and minus should update the line price, subtotal and header count', async ({
      productDetails,
      cartPage,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await expect(cartPage.decreaseQuantityButton(product.name)).toBeDisabled();

      await cartPage.increaseQuantityButton(product.name).click();

      await expect(cartPage.lineQuantity(product.name)).toHaveValue('2');
      await expect(cartPage.decreaseQuantityButton(product.name)).toBeEnabled();
      await expect.poll(() => cartPage.getLinePrice(product.name)).toBe(product.price * 2);
      await expect.poll(() => cartPage.getHeaderCartCount()).toBe(2);
      await cartPage.verifyTotalIsSumOfParts();

      await cartPage.decreaseQuantityButton(product.name).click();

      await expect(cartPage.lineQuantity(product.name)).toHaveValue('1');
      await expect(cartPage.decreaseQuantityButton(product.name)).toBeDisabled();
      await expect.poll(() => cartPage.getSubtotal()).toBe(product.price);
      await expect.poll(() => cartPage.getHeaderCartCount()).toBe(1);
      await cartPage.verifyTotalIsSumOfParts();
    });


    test('Typed quantities should be kept between 1 and 10000', async ({
      productDetails,
      cartPage,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);
      const quantity = cartPage.lineQuantity(product.name);

      for (const [typed, expected] of [['0', '1'], ['20000', '10000'], ['3', '3']]) {
        await quantity.fill(typed);
        await quantity.press('Enter');

        await expect(quantity, `typed ${typed}`).toHaveValue(expected);
        await expect.poll(() => cartPage.getSubtotal(), { message: `subtotal for ${typed}` })
          .toBeCloseTo(product.price * Number(expected), 2);
      }
    });

  });


  test.describe('Removing items', () => {

    test('User should be able to remove product from cart', async ({
      productDetails,
      cartPage,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.removeProduct(product.name);

      await cartPage.verifyCartIsEmpty();
      await expect.poll(() => cartPage.getHeaderCartCount()).toBe(0);
    });


    test('Removing one of two products should keep the other and update the subtotal', async ({
      productDetails,
      cartPage,
    }) => {
      const [first, second] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug, secondProductSlug]);

      await cartPage.removeProduct(second.name);

      await cartPage.verifyProductInCart(first.name);
      await expect.poll(() => cartPage.getSubtotal()).toBe(first.price);
      await expect.poll(() => cartPage.getHeaderCartCount()).toBe(1);
    });


    test('Guest moving an item to the wish list should be sent to login and keep the cart', async ({
      productDetails,
      cartPage,
      page,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.moveToWishList(product.name);

      await expect(page).toHaveURL(/\/login/);
      expect(await cartPage.getHeaderCartCount()).toBe(1);
    });

  });


  test.describe('Edit from cart', () => {

    test('Edit should open the product page with Update cart and the existing quantity copied', async ({
      productDetails,
      cartPage,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.setProductQuantity(product.name, 2);

      const editedProduct = await cartPage.editProduct(product.name);

      await expect(editedProduct.addToCartButton).toHaveCount(0);
      await expect(editedProduct.updateCartButton).toBeVisible();
      await expect(editedProduct.quantityInput).toHaveValue('2');
      expect(await editedProduct.getProductName()).toBe(product.name);
    });


    test('Update cart should apply the new quantity to the existing line without duplicating it', async ({
      productDetails,
      cartPage,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      const editedProduct = await cartPage.editProduct(product.name);

      await editedProduct.setQuantity(3);
      await editedProduct.updateCart();

      await cartPage.verifyCartPage();
      await expect(cartPage.cartLine(product.name)).toHaveCount(1);
      expect(await cartPage.getProductQuantity(product.name)).toBe(3);
      expect(await cartPage.getLinePrice(product.name)).toBe(product.price * 3);
      expect(await cartPage.getSubtotal()).toBe(product.price * 3);
      expect(await cartPage.getHeaderCartCount()).toBe(3);
    });


    test('Leaving the quantity unchanged and updating cart should keep the same line and total', async ({
      productDetails,
      cartPage,
    }) => {
      const [product] = await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      const editedProduct = await cartPage.editProduct(product.name);

      await editedProduct.updateCart();

      await cartPage.verifyCartPage();
      await expect(cartPage.cartLine(product.name)).toHaveCount(1);
      expect(await cartPage.getProductQuantity(product.name)).toBe(1);
      expect(await cartPage.getSubtotal()).toBe(product.price);
    });

  });


  test.describe('Totals and shipping estimate', () => {

    test('Cart total should match subtotal when no shipping or tax is applied', async ({
      productDetails,
      cartPage,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await expect(cartPage.shippingLabel).toHaveCount(0);
      await expect(cartPage.taxLabel).toHaveCount(0);

      expect(await cartPage.getTotal()).toBe(await cartPage.getSubtotal());
    });


    test('Estimator should ask for the full destination before showing rates', async ({
      productDetails,
      cartPage,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.openEstimateShipping();

      await expect(cartPage.estimateCountrySelect).toHaveValue('US');
      await expect(cartPage.estimateHint).toBeVisible();

      // Country, state and ZIP are not enough: the city is needed too
      await cartPage.estimateShipping({ ...estimateDestination, city: undefined });

      await expect(cartPage.estimateHint).toBeVisible();
      await expect(cartPage.estimateRate('Ground')).toHaveCount(0);
    });


    test('A full destination should show rates, tax and a correct total', async ({
      productDetails,
      cartPage,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.estimateShipping(estimateDestination);

      await expect(cartPage.estimateRate('Free')).toBeChecked({ timeout: 30_000 });
      await expect(cartPage.estimateRate('Ground')).toBeVisible();
      await expect(cartPage.estimateRate('UPS® Ground')).toBeVisible();

      await expect(cartPage.taxLabel).toHaveText(`Tax (US-CA-${estimateDestination.postcode})`);
      expect(await cartPage.getTax()).toBeGreaterThan(0);
      expect(await cartPage.getShipping()).toBe(0);

      await cartPage.verifyTotalIsSumOfParts();
    });


    test('Choosing an estimated rate should update shipping and the total', async ({
      productDetails,
      cartPage,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.estimateShipping(estimateDestination);
      await expect(cartPage.estimateRate('Free')).toBeChecked({ timeout: 30_000 });

      for (const method of ['Ground', 'UPS® Ground']) {
        const price = await cartPage.selectEstimateRate(method);

        await expect(cartPage.estimateRate(method)).toBeChecked();
        await expect(cartPage.estimatedShippingText).toContainText(`$${price.toFixed(2)}`);
        await cartPage.verifyTotalIsSumOfParts();
      }
    });


    test('The chosen estimated rate should be kept after a reload', async ({
      productDetails,
      cartPage,
      page,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.estimateShipping(estimateDestination);
      await expect(cartPage.estimateRate('Free')).toBeChecked({ timeout: 30_000 });

      // selectEstimateRate waits for the server; reloading earlier loses the choice
      const price = await cartPage.selectEstimateRate('UPS® Ground');

      await page.reload();
      await cartPage.verifyCartPage();

      await expect.poll(() => cartPage.getShipping(), { timeout: 8_000 }).toBe(price);
      await cartPage.verifyTotalIsSumOfParts();
    });


    test('After a reload, the previously chosen rate should still be selected in the list', async ({
      productDetails,
      cartPage,
      page,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.estimateShipping(estimateDestination);
      await expect(cartPage.estimateRate('Free')).toBeChecked({ timeout: 30_000 });

      const price = await cartPage.selectEstimateRate('UPS® Ground');

      await page.reload();
      await cartPage.verifyCartPage();
      await expect.poll(() => cartPage.getShipping(), { timeout: 8_000 }).toBe(price);

      await expect(cartPage.estimateRate('UPS® Ground')).toBeChecked({ timeout: 5_000 });
    });

  });


  test.describe('Discount code', () => {

    test('Apply Discount should be enabled only after a code is entered', async ({
      productDetails,
      cartPage,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.discountToggle.click();

      await expect(cartPage.applyDiscountButton).toBeDisabled();

      await cartPage.discountCodeInput.fill('INVALID-CODE-123');

      await expect(cartPage.applyDiscountButton).toBeEnabled();
    });


    test('An invalid discount code should not change the total', async ({
      productDetails,
      cartPage,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);
      const totalBefore = await cartPage.getTotal();

      await cartPage.applyDiscountCode('INVALID-CODE-123');

      await expect(cartPage.applyDiscountButton).toBeEnabled({ timeout: 15_000 });
      expect(await cartPage.getTotal()).toBe(totalBefore);
    });

  });


  test.describe('Checkout', () => {

    test('User should be able to proceed to checkout', async ({
      productDetails,
      cartPage,
    }) => {
      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.proceedToCheckout();

      await cartPage.verifyCheckoutPage();
    });

  });


  test.describe('Known issues', () => {

    test('BUG: an invalid discount code should show an error message', async ({
      productDetails,
      cartPage,
    }) => {
      test.fail(true, 'Nothing tells the shopper the code was rejected');

      await addToCartAndOpenCart({ productDetails, cartPage }, [productSlug]);

      await cartPage.applyDiscountCode('INVALID-CODE-123');

      await expect(cartPage.summary.getByText(/not valid|invalid|isn't valid|could not|unable/i))
        .toBeVisible({ timeout: 8_000 });
    });


  });

});
