import { test, expect } from '../../src/fixtures/merge.fixture';

const productSlug = '65r-3-8-hose-1-4-mnpt-10';

test.describe('Wishlist', () => {

  test('Logged in user should be able to add product to wishlist', async ({
    productDetails,
  }) => {

    await productDetails.gotoProduct(productSlug);

    await productDetails.addToWishList();

    await productDetails.verifyCurrentUrlContains('wishlist');
  });

});