import { test, expect } from '../../src/fixtures/merge.fixture';
import { listingCategory, listingProducts } from '../../src/data/listingData';

const { hose, wrightlonFilm } = listingProducts;

test.describe('Compare Page', () => {

  test('Compare page should be empty when nothing has been compared', async ({
    comparePage,
  }) => {
    await comparePage.goto();

    await comparePage.verifyComparePage();
    await expect(comparePage.emptyMessage).toBeVisible();
    await expect(comparePage.discoverProductsLink).toBeVisible();
  });


  test.describe('With two products', () => {

    test.beforeEach(async ({ listingPage, comparePage }) => {
      await listingPage.gotoCategory(listingCategory.path);

      for (const product of [hose, wrightlonFilm]) {
        await listingPage.toggleCompare(product.name);
        await expect(listingPage.compareButton(product.name)).toHaveAccessibleName('Added to Compare');
      }

      await comparePage.goto();
      await comparePage.verifyProductCount(2);
    });


    test('Compare table should list both products with their attributes', async ({
      comparePage,
    }) => {
      expect(await comparePage.getProductNames()).toEqual([hose.name, wrightlonFilm.name]);

      for (const attribute of ['Price', 'Availability', 'SKU', 'Net Weight', 'Description']) {
        const values = await comparePage.getAttributeValues(attribute);

        expect(values, `${attribute} row`).toHaveLength(2);
        values.forEach((value) => expect(value, `${attribute} row`).not.toBe(''));
      }
    });


    test('Compare prices should match the listing prices', async ({
      listingPage,
      comparePage,
    }) => {
      const comparePrices = await comparePage.getAttributeValues('Price');

      await listingPage.gotoCategory(listingCategory.path);

      for (const [index, product] of [hose, wrightlonFilm].entries()) {
        await expect(listingPage.productCard(product.name)).toContainText(comparePrices[index]);
      }
    });


    test('Removing a product should leave the other one', async ({
      comparePage,
    }) => {
      await comparePage.removeProduct(wrightlonFilm.name);

      await comparePage.verifyProductCount(1);
      expect(await comparePage.getProductNames()).toEqual([hose.name]);
    });


    test('Clear All should empty the compare list', async ({
      comparePage,
    }) => {
      await comparePage.clearAll();

      await expect(comparePage.compareTable).not.toBeVisible();
      await expect(comparePage.discoverProductsLink).toBeVisible();
    });


    test('Add to Cart from compare should add the product to the cart', async ({
      comparePage,
    }) => {
      await comparePage.header.verifyCartCount(0);

      await comparePage.addToCart(wrightlonFilm.name);

      await comparePage.header.verifyCartCount(1);
      await comparePage.miniCart.verifyOpen();
      await comparePage.miniCart.verifyItemQuantity(wrightlonFilm.name, 1);
    });


    test('Product link should open the product page', async ({
      comparePage,
      page,
    }) => {
      await comparePage.productLink(hose.name).click();

      await expect(page).toHaveURL(new RegExp(`${hose.path}$`));
    });

  });

});
