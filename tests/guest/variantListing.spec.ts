import { test, expect } from '../../src/fixtures/merge.fixture';
import {
  optionsRequiredError,
  priceRange,
  variantCategory,
  variantHash,
  variantPriceFilter,
  variantProducts,
  VariantProduct,
} from '../../src/data/variantData';

const products: [string, VariantProduct][] = Object.entries(variantProducts);
const { plaR, plaHi } = variantProducts;

test.describe('Variant Product Listing (3D Printing)', () => {

  test.beforeEach(async ({ variantListingPage }) => {
    await variantListingPage.gotoCategory(variantCategory.path);
  });


  test.describe('Variant cards', () => {

    test('Category should list only variant products with Choose Options', async ({
      variantListingPage,
    }) => {
      await expect(variantListingPage.heading).toHaveText(variantCategory.name);
      await expect(variantListingPage.productCountText).toHaveText(`${products.length} products`);

      await expect(variantListingPage.variantCards).toHaveCount(products.length);
      await expect(variantListingPage.productCards).toHaveCount(products.length);

      for (const [, product] of products) {
        const card = variantListingPage.variantCard(product.name);

        await expect(card.getByRole('button', { name: 'Choose Options' })).toBeVisible();
        await expect(card.getByRole('button', { name: 'Add to Cart', exact: true })).toHaveCount(0);
        await expect(card.getByRole('button', { name: 'Quick View' })).toBeVisible();
        await expect(card.getByRole('button', { name: 'Add to Wish List' })).toBeVisible();
        await expect(card.getByRole('button', { name: 'Add to Compare' })).toBeVisible();
      }
    });


    for (const [key, product] of products) {

      test(`${key}: card should show "From" the cheapest variant price`, async ({
        variantListingPage,
      }) => {
        expect(await variantListingPage.getCardFromPrice(product.name)).toBe(priceRange(product).min);
      });


      test(`${key}: swatches plus "+N" overflow should account for every colour`, async ({
        variantListingPage,
      }) => {
        const swatches = await variantListingPage.getCardSwatchColors(product.name);
        const overflow = await variantListingPage.getCardSwatchOverflow(product.name);

        expect(swatches).toEqual(product.colors.slice(0, product.visibleCardSwatches));
        expect(swatches.length + overflow).toBe(product.colors.length);
      });


      test(`${key}: each card swatch should open the product with that colour selected`, async ({
        variantListingPage,
        variantProductPage,
        page,
      }) => {
        const swatches = await variantListingPage.getCardSwatchColors(product.name);

        for (const color of swatches) {
          await test.step(color, async () => {
            await variantListingPage.gotoCategory(variantCategory.path);

            await variantListingPage.clickSwatch(product.name, color);

            await expect(page).toHaveURL(new RegExp(`${product.path}${variantHash({ Color: color })}$`));
            await variantProductPage.waitForOptions();

            await expect.poll(() => variantProductPage.getSelection()).toEqual({ Color: color });
          });
        }
      });

    }


    test('Choose Options should open the product page with nothing selected', async ({
      variantListingPage,
      variantProductPage,
      page,
    }) => {
      await variantListingPage.chooseOptions(plaR.name);

      await expect(page).toHaveURL(new RegExp(`${plaR.path}$`));
      await variantProductPage.waitForOptions();

      expect(await variantProductPage.getSelection()).toEqual({});
      await expect(variantProductPage.cartButton).toHaveText('Select Color');
    });


    test('Clicking the card should open the product page', async ({
      variantListingPage,
      page,
    }) => {
      await variantListingPage.variantCard(plaHi.name).getByRole('heading').click();

      await expect(page).toHaveURL(new RegExp(`${plaHi.path}$`));
    });

  });


  test.describe('Quick view', () => {

    test('Quick View should send the shopper to choose options instead of adding to cart', async ({
      variantListingPage,
      page,
    }) => {
      await variantListingPage.openVariantQuickView(plaR.name);

      const quickView = variantListingPage.quickView;

      await quickView.verifyOpen(plaR.name);
      await expect(quickView.container.getByText(/^From\s*\$/)).toHaveText(`From$${priceRange(plaR).min.toFixed(2)}`);
      await expect(quickView.sku).toHaveText(`SKU: ${plaR.parentSku}`);

      await expect(quickView.addToCartButton).toHaveCount(0);
      await expect(quickView.quantityInput).toHaveCount(0);
      await expect(variantListingPage.quickViewDetailsLink).toHaveAttribute('href', plaR.path);

      await variantListingPage.quickViewChooseOptionsLink.click();

      // Client-side navigation from the modal can take a while on a cold product page
      await expect(page).toHaveURL(new RegExp(`${plaR.path}$`), { timeout: 20_000 });
    });

  });


  test.describe('Compare and wish list', () => {

    test('Variant product should be added to compare with its parent SKU', async ({
      variantListingPage,
      comparePage,
    }) => {
      await variantListingPage.variantCompareButton(plaR.name).click();

      await expect(variantListingPage.variantCompareButton(plaR.name)).toHaveAccessibleName('Added to Compare');
      await expect(variantListingPage.notification(`${plaR.name} was added to Compare.`)).toBeVisible();

      await comparePage.goto();
      await comparePage.verifyProductCount(1);

      expect(await comparePage.getProductNames()).toEqual([plaR.name]);
      expect(await comparePage.getAttributeValues('SKU')).toEqual([plaR.parentSku]);
    });


    test('Add to Cart on the compare page should not add a variant product without options', async ({
      variantListingPage,
      comparePage,
    }) => {
      await variantListingPage.variantCompareButton(plaR.name).click();
      await expect(variantListingPage.variantCompareButton(plaR.name)).toHaveAccessibleName('Added to Compare');

      await comparePage.goto();
      await comparePage.verifyProductCount(1);

      await comparePage.addToCart(plaR.name);

      await expect(comparePage.miniCart.drawer.getByText(optionsRequiredError)).toBeVisible();
      await comparePage.header.verifyCartCount(0);
    });


    test('Guest adding a variant product to the wish list should be sent to login', async ({
      variantListingPage,
      page,
    }) => {
      await variantListingPage.variantCard(plaR.name).getByRole('button', { name: 'Add to Wish List' }).click();

      await expect(page).toHaveURL(/\/login/);
    });

  });


  test.describe('Sorting and filtering', () => {

    test('Sort by price should use each product\'s "From" price', async ({
      variantListingPage,
      page,
    }) => {
      const cheapestFirst = [...products]
        .sort(([, a], [, b]) => priceRange(a).min - priceRange(b).min)
        .map(([, product]) => product.name);

      await variantListingPage.sortBy('Price');
      await expect(page).toHaveURL(/sort=price_asc/);
      await expect.poll(() => variantListingPage.getCardHeadings()).toEqual(cheapestFirst);

      await variantListingPage.toggleSortDirection();
      await expect(page).toHaveURL(/sort=price_desc/);
      await expect.poll(() => variantListingPage.getCardHeadings()).toEqual([...cheapestFirst].reverse());
    });


    test('Sort by name should order variant products A-Z and Z-A', async ({
      variantListingPage,
      page,
    }) => {
      const alphabetical = products.map(([, product]) => product.name).sort();

      await variantListingPage.sortBy('Name');
      await expect(page).toHaveURL(/sort=name_asc/);
      await expect.poll(() => variantListingPage.getCardHeadings()).toEqual(alphabetical);

      await variantListingPage.toggleSortDirection();
      await expect(page).toHaveURL(/sort=name_desc/);
      await expect.poll(() => variantListingPage.getCardHeadings()).toEqual([...alphabetical].reverse());
    });


    test('Price filter should match products by their "From" price', async ({
      variantListingPage,
    }) => {
      const { min, max } = variantPriceFilter.plaHiFromPrice;

      await variantListingPage.filterByPrice(min, max);

      await expect.poll(() => variantListingPage.getCardHeadings()).toEqual([plaHi.name]);
      await expect(variantListingPage.productCountText).toHaveText('1 product');
    });


    test('BUG: price filter should find products whose variants are in the range', async ({
      variantListingPage,
    }) => {
      test.fail(true, 'Only the "From" price is filtered: $60-$130 finds nothing although 2200g/4500g variants cost $64.20-$123.01');

      const { min, max } = variantPriceFilter.higherVariantsOnly;

      await variantListingPage.gotoCategory(`${variantCategory.path}?priceFrom=${min}&priceTo=${max}`);

      await expect(variantListingPage.variantCards).not.toHaveCount(0);
    });


    test('BUG: an empty filter result should still offer a way to change the filter', async ({
      variantListingPage,
    }) => {
      test.fail(true, 'The price filter disappears on the empty result, with no clear-filters link');

      const { min, max } = variantPriceFilter.higherVariantsOnly;

      await variantListingPage.gotoCategory(`${variantCategory.path}?priceFrom=${min}&priceTo=${max}`);

      await expect(variantListingPage.emptyCategoryMessage).toBeVisible();
      await expect(variantListingPage.priceFilterGoButton).toBeVisible();
    });

  });


  test.describe('Featured products and search', () => {

    test('Featured products should link to each variant product', async ({
      variantListingPage,
      page,
    }) => {
      for (const [, product] of products) {
        await expect(variantListingPage.featuredProduct(product.name)).toHaveAttribute('href', product.path);
      }

      await variantListingPage.featuredProduct(plaHi.name).click();

      await expect(page).toHaveURL(new RegExp(`${plaHi.path}$`));
    });


    test('Search should suggest and list variant products', async ({
      variantListingPage,
      page,
    }) => {
      const header = variantListingPage.header;

      await header.openSearch();
      await header.searchInput.fill('kimya');

      for (const [, product] of products) {
        await expect(header.searchSuggestion(product.name)).toHaveAttribute('href', product.path);
      }

      await header.searchInput.press('Enter');

      await expect(page).toHaveURL(/\/search\?q=kimya/);
      await expect(variantListingPage.variantCards).toHaveCount(products.length);
    });

  });


  test.describe('Known issues', () => {

    test('BUG: compare page should offer Choose Options for a variant product', async ({
      variantListingPage,
      comparePage,
    }) => {
      test.fail(true, 'Compare shows "Add to Cart", which fails with "You need to choose options for your item."');

      await variantListingPage.variantCompareButton(plaR.name).click();
      await expect(variantListingPage.variantCompareButton(plaR.name)).toHaveAccessibleName('Added to Compare');

      await comparePage.goto();
      await comparePage.verifyProductCount(1);

      await expect(comparePage.productColumn(plaR.name).getByRole('link', { name: 'Choose Options' })).toBeVisible({ timeout: 5_000 });
    });


    test('BUG: Quick View should offer wish list and compare for variant products too', async ({
      variantListingPage,
    }) => {
      test.fail(true, 'Simple products\' Quick View has these buttons; variant Quick View does not');

      await variantListingPage.openVariantQuickView(plaR.name);

      await expect(variantListingPage.quickView.addToWishListButton).toBeVisible({ timeout: 5_000 });
      await expect(variantListingPage.quickView.addToCompareButton).toBeVisible({ timeout: 5_000 });
    });

  });

});
