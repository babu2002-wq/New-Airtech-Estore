import { test, expect } from '../../src/fixtures/merge.fixture';
import { variantLine } from '../../src/pages/components/variantLine';
import {
  knownVariant,
  optionsRequiredError,
  priceRange,
  secondVariant,
  variantCategory,
  variantHash,
  variantProducts,
  VariantSelection,
} from '../../src/data/variantData';

const { plaR, plaHi } = variantProducts;

// A PLA-HI variant that is never pre-saved, used for the cart → wish list move
const plaHiVariant: VariantSelection = { Color: 'Black', Diameter: '1.75mm', 'Net Weight': '750g' };

test.describe('Variant products in the wish list (logged in)', () => {

  // Wish list and cart are stored on the account, so leave them as we found them
  test.beforeEach(async ({ wishlistPage, cartPage }) => {
    for (const product of [plaR, plaHi]) {
      await wishlistPage.removeAllOf(product.name);
      await cartPage.removeAllLinesOf(product.name);
    }
  });

  test.afterEach(async ({ wishlistPage, cartPage }) => {
    for (const product of [plaR, plaHi]) {
      await wishlistPage.removeAllOf(product.name);
      await cartPage.removeAllLinesOf(product.name);
    }
  });


  test.describe('Saving', () => {

    test('Saving from a listing card should confirm and lock the button', async ({
      variantListingPage,
      wishlistPage,
    }) => {
      await wishlistPage.gotoWishlist();
      const savedBefore = await wishlistPage.getSavedCount();

      await variantListingPage.gotoCategory(variantCategory.path);

      const button = variantListingPage.variantWishListButton(plaR.name);

      await expect(button).toHaveAccessibleName('Add to Wish List');

      await button.click();

      await expect(variantListingPage.notification(`${plaR.name} was added to your Wish List.`)).toBeVisible();
      await expect(button).toHaveAccessibleName('Saved to Wish List');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(button).toBeDisabled();

      await wishlistPage.gotoWishlist();

      await expect(wishlistPage.itemLink(plaR.name)).toHaveCount(1);
      expect(await wishlistPage.getSavedCount()).toBe(savedBefore + 1);
      expect(await wishlistPage.getItemQuantity(plaR.name)).toBe(1);
    });


    test('Saving from the product page should add the product', async ({
      variantProductPage,
      wishlistPage,
      page,
    }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path, variantHash(knownVariant.selection));
      await expect.poll(() => variantProductPage.getSelection()).toEqual(knownVariant.selection);

      await variantProductPage.wishListButton.click();

      await expect(page.getByText('Added to your Wish List.')).toBeVisible();
      await expect(variantProductPage.wishListButton).toHaveAccessibleName('Saved to Wish List');

      await wishlistPage.gotoWishlist();

      await expect(wishlistPage.itemLink(plaR.name)).toHaveCount(1);
      expect(await wishlistPage.getItemPrice(plaR.name)).toBe(priceRange(plaR).min);
    });


    test('Saved state should show on the listing and on every variant of the product page', async ({
      variantListingPage,
      variantProductPage,
      page,
    }) => {
      await variantListingPage.gotoCategory(variantCategory.path);
      await variantListingPage.variantWishListButton(plaR.name).click();
      await expect(variantListingPage.variantWishListButton(plaR.name)).toHaveAccessibleName('Saved to Wish List');

      await page.reload();
      await variantListingPage.waitForListing();
      await expect(variantListingPage.variantWishListButton(plaR.name)).toHaveAccessibleName('Saved to Wish List');
      await expect(variantListingPage.variantWishListButton(plaHi.name)).toHaveAccessibleName('Add to Wish List');

      for (const selection of [knownVariant.selection, secondVariant.selection]) {
        await variantProductPage.gotoProduct(plaR.path, variantHash(selection));

        await expect(variantProductPage.wishListButton).toHaveAccessibleName('Saved to Wish List');
        await expect(variantProductPage.wishListButton).toBeDisabled();
      }
    });

  });


  test.describe('Managing the wish list', () => {

    test.beforeEach(async ({ variantListingPage }) => {
      await variantListingPage.gotoCategory(variantCategory.path);
      await variantListingPage.variantWishListButton(plaR.name).click();
      await expect(variantListingPage.variantWishListButton(plaR.name)).toHaveAccessibleName('Saved to Wish List');
    });


    test('Edit should save a new quantity and Cancel should discard it', async ({
      wishlistPage,
      page,
    }) => {
      await wishlistPage.gotoWishlist();

      await wishlistPage.editQuantity(plaR.name, 2, 'Save');
      await expect.poll(() => wishlistPage.getItemQuantity(plaR.name)).toBe(3);

      await page.reload();
      await expect(wishlistPage.heading).toBeVisible();
      expect(await wishlistPage.getItemQuantity(plaR.name)).toBe(3);

      await wishlistPage.editQuantity(plaR.name, 1, 'Cancel');
      expect(await wishlistPage.getItemQuantity(plaR.name)).toBe(3);
    });


    test('Remove should delete the item and allow saving it again', async ({
      wishlistPage,
      variantListingPage,
      page,
    }) => {
      await wishlistPage.gotoWishlist();
      const savedBefore = await wishlistPage.getSavedCount();

      await wishlistPage.removeItem(plaR.name);

      await page.reload();
      await expect(wishlistPage.heading).toBeVisible();
      await expect(wishlistPage.itemLink(plaR.name)).toHaveCount(0);
      expect(await wishlistPage.getSavedCount()).toBe(savedBefore - 1);

      await variantListingPage.gotoCategory(variantCategory.path);
      await expect(variantListingPage.variantWishListButton(plaR.name)).toHaveAccessibleName('Add to Wish List');
      await expect(variantListingPage.variantWishListButton(plaR.name)).toBeEnabled();
    });


    test('Opening a saved variant product should go to its product page', async ({
      wishlistPage,
      variantProductPage,
      page,
    }) => {
      await wishlistPage.gotoWishlist();

      await wishlistPage.openItem(plaR.name);

      await expect(page).toHaveURL(new RegExp(`${plaR.path}$`));
      await variantProductPage.waitForOptions();
      await expect(variantProductPage.productName).toHaveText(plaR.name);
    });


    test('Add to Cart from the wish list should not add a variant product without options', async ({
      wishlistPage,
    }) => {
      await wishlistPage.gotoWishlist();
      const cartBefore = await wishlistPage.header.getCartCount();

      await wishlistPage.addItemToCart(plaR.name);

      await expect(wishlistPage.miniCart.drawer.getByText(optionsRequiredError)).toBeVisible();
      await wishlistPage.header.verifyCartCount(cartBefore);
    });

  });


  test.describe('Moving from the cart', () => {

    test('Move to Wish List should take the variant out of the cart and save the product', async ({
      variantProductPage,
      wishlistPage,
      page,
    }) => {
      await variantProductPage.gotoProduct(plaHi.path);
      await variantProductPage.addVariantToCart(plaHiVariant);

      const cartBefore = await variantProductPage.header.getCartCount();
      const line = variantLine(page, variantProductPage.miniCart.drawer, plaHi.name, plaHiVariant);

      await line.getByRole('button', { name: 'Move to Wish List' }).click();

      await expect(page.getByText(`${plaHi.name} was moved to your Wish List.`)).toBeVisible();
      await expect(line).toHaveCount(0);
      await variantProductPage.header.verifyCartCount(cartBefore - 1);

      await wishlistPage.gotoWishlist();
      await expect(wishlistPage.itemLink(plaHi.name)).toHaveCount(1);
    });

  });


  test.describe('Known issues', () => {

    test('BUG: saving from the product page should keep the selected variant', async ({
      variantProductPage,
      wishlistPage,
    }) => {
      test.fail(true, 'Only the parent SKU is saved; colour / diameter / weight are dropped');

      await variantProductPage.gotoProduct(knownVariant.product.path, variantHash(knownVariant.selection));
      await expect.poll(() => variantProductPage.getSelection()).toEqual(knownVariant.selection);
      await variantProductPage.wishListButton.click();
      await expect(variantProductPage.wishListButton).toHaveAccessibleName('Saved to Wish List');

      await wishlistPage.gotoWishlist();

      await expect(wishlistPage.item(plaR.name)).toContainText(`Color: ${knownVariant.selection.Color}`, { timeout: 5_000 });
    });


    test('BUG: a different variant of a saved product should still be saveable', async ({
      variantListingPage,
      variantProductPage,
    }) => {
      test.fail(true, 'Saving is per product: every variant shows a disabled "Saved to Wish List"');

      await variantListingPage.gotoCategory(variantCategory.path);
      await variantListingPage.variantWishListButton(plaR.name).click();
      await expect(variantListingPage.variantWishListButton(plaR.name)).toHaveAccessibleName('Saved to Wish List');

      await variantProductPage.gotoProduct(plaR.path, variantHash(secondVariant.selection));
      await variantProductPage.waitForWishListState();

      await expect(variantProductPage.wishListButton).toBeEnabled({ timeout: 5_000 });
    });


    test('BUG: a failed Add to Cart should not remove the item from the wish list', async ({
      variantListingPage,
      wishlistPage,
      page,
    }) => {
      test.fail(true, 'Add to Cart fails ("choose options") but the item is deleted from the wish list anyway');

      await variantListingPage.gotoCategory(variantCategory.path);
      await variantListingPage.variantWishListButton(plaR.name).click();
      await expect(variantListingPage.variantWishListButton(plaR.name)).toHaveAccessibleName('Saved to Wish List');

      await wishlistPage.gotoWishlist();
      await wishlistPage.addItemToCart(plaR.name);
      await expect(wishlistPage.miniCart.drawer.getByText(optionsRequiredError)).toBeVisible();

      await page.reload();
      await expect(wishlistPage.heading).toBeVisible();

      await expect(wishlistPage.itemLink(plaR.name)).toHaveCount(1, { timeout: 5_000 });
    });


    test('BUG: Move to Wish List should keep the variant options', async ({
      variantProductPage,
      wishlistPage,
      page,
    }) => {
      test.fail(true, 'The moved item is saved as the parent product without colour / diameter / weight');

      await variantProductPage.gotoProduct(plaHi.path);
      await variantProductPage.addVariantToCart(plaHiVariant);

      await variantLine(page, variantProductPage.miniCart.drawer, plaHi.name, plaHiVariant)
        .getByRole('button', { name: 'Move to Wish List' })
        .click();
      await expect(page.getByText(`${plaHi.name} was moved to your Wish List.`)).toBeVisible();

      await wishlistPage.gotoWishlist();

      await expect(wishlistPage.item(plaHi.name)).toContainText(`Color: ${plaHiVariant.Color}`, { timeout: 5_000 });
    });

  });

});
