import { test as base, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { ProductDetailsPage } from '../pages/ProductDetailsPage';
import { CartPage } from '../pages/CartPage';
import { CheckoutPage } from '../pages/CheckoutPage';
import { ProductListingPage } from '../pages/ProductListingPage';
import { ComparePage } from '../pages/ComparePage';
import { VariantListingPage } from '../pages/VariantListingPage';
import { VariantProductPage } from '../pages/VariantProductPage';
import { WishlistPage } from '../pages/WishlistPage';
import { AddressBookPage } from '../pages/AddressBookPage';

type Pages = {
  loginPage: LoginPage;
  productDetails: ProductDetailsPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  listingPage: ProductListingPage;
  comparePage: ComparePage;
  variantListingPage: VariantListingPage;
  variantProductPage: VariantProductPage;
  wishlistPage: WishlistPage;
  addressBookPage: AddressBookPage;
};

export const test = base.extend<Pages>({

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  productDetails: async ({ page }, use) => {
    await use(new ProductDetailsPage(page));
  },

  cartPage: async ({ page }, use) => {
    await use(new CartPage(page));
  },

  checkoutPage: async ({ page }, use, testInfo) => {
    const checkoutPage = new CheckoutPage(page);

    await use(checkoutPage);

    // Surface backend failures (e.g. Cloudflare 520) in the report
    if (testInfo.status !== testInfo.expectedStatus && checkoutPage.serverErrors.length > 0) {
      testInfo.annotations.push({
        type: 'checkout server errors',
        description: checkoutPage.serverErrors.join('\n'),
      });
    }
  },

  listingPage: async ({ page }, use) => {
    await use(new ProductListingPage(page));
  },

  comparePage: async ({ page }, use) => {
    await use(new ComparePage(page));
  },

  variantListingPage: async ({ page }, use) => {
    await use(new VariantListingPage(page));
  },

  variantProductPage: async ({ page }, use) => {
    await use(new VariantProductPage(page));
  },

  wishlistPage: async ({ page }, use) => {
    await use(new WishlistPage(page));
  },

  addressBookPage: async ({ page }, use) => {
    await use(new AddressBookPage(page));
  },

});

export { expect };