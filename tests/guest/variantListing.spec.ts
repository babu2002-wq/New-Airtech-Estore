import { test, expect } from '../../src/fixtures/merge.fixture';
import { VariantListingPage } from '../../src/pages/VariantListingPage';
import {
  availableVariants,
  priceRange,
  variantCategory,
  variantHash,
  variantPriceFilter,
  variantProducts,
  VariantProduct,
} from '../../src/data/variantData';

const { cardName } = VariantListingPage;

const products: [string, VariantProduct][] = Object.entries(variantProducts);
const { plaR, plaHi } = variantProducts;

test.describe('Variant Product Listing (3D Printing)', () => {

  test.beforeEach(async ({ variantListingPage }) => {
    // The category now holds far more configurable products than just the two
    // documented fixtures (plaR, plaHi); page through all of them so these two
    // are always present regardless of their position in the default sort.
    await variantListingPage.gotoCategory(`${variantCategory.path}?pageSize=36`);
  });


  test.describe('Variant cards', () => {

    test('Every card in the category should offer Choose Options, and known products should have the full set of actions', async ({
      variantListingPage,
    }) => {
      await expect(variantListingPage.heading).toHaveText(variantCategory.name);

      // The category now holds more configurable products than the two documented
      // fixtures, so check internal consistency (every card is a variant card)
      // rather than an exact, stale total.
      const totalCount = await variantListingPage.variantCards.count();
      expect(totalCount).toBeGreaterThan(0);
      await expect(variantListingPage.productCards).toHaveCount(totalCount);
      await expect(variantListingPage.productCountText).toHaveText(new RegExp(`${totalCount} products?$`));

      for (const [, product] of products) {
        const card = variantListingPage.variantCard(product.name);

        await expect(variantListingPage.chooseOptionsButton(product.name)).toBeVisible();
        await expect(card.getByRole('button', { name: /^Add .+ to cart$/i })).toHaveCount(0);
        await expect(card.getByRole('button', { name: /^Quick view /i })).toBeVisible();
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

        // The live site now shows more swatches before overflowing than
        // `visibleCardSwatches` records, so check the swatches shown are a
        // genuine, in-order prefix of the product's colours and the count adds
        // up, rather than asserting that stale exact threshold.
        expect(swatches).toEqual(product.colors.slice(0, swatches.length));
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
            await variantListingPage.gotoCategory(`${variantCategory.path}?pageSize=36`);

            // Clicking a swatch no longer navigates by itself - it just swaps
            // which colour is previewed on the card and updates the card's
            // heading link href to include "#color=..." (asynchronously, a
            // render behind the click); the heading link is what actually
            // opens the product, so wait for its href to catch up first or
            // the click can race the old, stale href.
            await variantListingPage.clickSwatch(product.name, color);

            const headingLink = variantListingPage.cardHeadingLink(product.name);
            const colorHash = variantHash({ Color: color });

            await expect(headingLink).toHaveAttribute('href', new RegExp(`${product.path}${colorHash}$`));

            await headingLink.click();

            await expect(page).toHaveURL(new RegExp(`${product.path}${colorHash}$`));
            await variantProductPage.waitForOptions();

            // The product page always preselects a full combination (see
            // "Choose Options ... preselected" above): the requested Color,
            // plus the first available Diameter/Net Weight for that colour
            // (e.g. plaHi's Azure blue only exists as 1.75mm/2200g, not the
            // product's overall first weight of 750g).
            const expectedSelection = availableVariants(product).find((variant) => variant.Color === color);

            await expect.poll(() => variantProductPage.getSelection()).toEqual(expectedSelection);
          });
        }
      });

    }


    test('Choose Options should open the product page with the first option of each group preselected', async ({
      variantListingPage,
      variantProductPage,
      page,
    }) => {
      // Confirmed live (both via "Choose Options" and a direct visit): the
      // product page now defaults to the first Color/Diameter/Net Weight
      // option rather than opening with nothing selected.
      await variantListingPage.chooseOptions(plaR.name);

      await expect(page).toHaveURL(new RegExp(`${plaR.path}$`));
      await variantProductPage.waitForOptions();

      expect(await variantProductPage.getSelection()).toEqual({
        Color: plaR.colors[0],
        Diameter: plaR.diameters[0],
        'Net Weight': plaR.weights[0],
      });
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');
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

    test('Quick View should let you pick options and add a variant straight to cart', async ({
      variantListingPage,
      page,
    }) => {
      // Confirmed live: variant Quick View is no longer a read-only preview.
      // It now shows the same Color/Diameter/Net Weight radiogroups as the
      // product page (first option of each preselected), a real price for
      // that combination (not a "From $x" range), and a working Add to cart
      // button; "Go to product" (not "View full details") links out.
      await variantListingPage.openVariantQuickView(plaR.name);

      const quickView = variantListingPage.quickView;

      // QuickViewModal.verifyOpen() checks the model-number line under the heading,
      // which only simple products have (a variant product has no single SKU until
      // options are picked); check the heading and dialog directly instead.
      await expect(quickView.closeButton).toBeVisible();
      await expect(quickView.productName).toHaveText(cardName(plaR.name));

      await expect(variantListingPage.quickViewOptionGroup('Color').getByRole('radio', {
        name: plaR.colors[0],
      })).toBeChecked();
      await expect(variantListingPage.quickViewOptionGroup('Diameter').getByRole('radio', {
        name: plaR.diameters[0],
      })).toBeChecked();
      await expect(variantListingPage.quickViewOptionGroup('Net Weight').getByRole('radio', {
        name: plaR.weights[0],
      })).toBeChecked();

      await expect(quickView.price).toHaveText(`$${priceRange(plaR).min.toFixed(2)}`);
      await expect(quickView.addToCartButton).toBeEnabled();
      // Locale-prefixed now, e.g. "/en-us/product/...".
      await expect(variantListingPage.quickViewGoToProductLink).toHaveAttribute('href', new RegExp(`${plaR.path}$`));

      await variantListingPage.quickViewGoToProductLink.click();

      // Client-side navigation from the modal can take a while on a cold product page
      await expect(page).toHaveURL(new RegExp(`${plaR.path}$`), { timeout: 20_000 });
    });


    test('Quick View should not offer wish list or compare for variant products', async ({
      variantListingPage,
    }) => {
      // Confirmed live: unlike the simple-product Quick View, the variant
      // Quick View's footer only has "Add to cart" and "Go to product" -
      // there is no Add to Wish List / Add to Compare button in this dialog.
      await variantListingPage.openVariantQuickView(plaR.name);

      await expect(variantListingPage.quickView.addToWishListButton).toHaveCount(0);
      await expect(variantListingPage.quickView.addToCompareButton).toHaveCount(0);
    });

  });


  test.describe('Compare and wish list', () => {

    test('Variant product should be added to compare with its parent SKU', async ({
      variantListingPage,
      comparePage,
    }) => {
      await variantListingPage.variantCompareButton(plaR.name).click();

      await expect(variantListingPage.variantCompareButton(plaR.name)).toHaveAccessibleName('Added to Compare');
      // The toast, like every other product-name display on this listing, drops
      // the "Kimya" brand prefix. No trailing period any more - now
      // "... was added to Compare · N product(s)".
      await expect(variantListingPage.notification(new RegExp(`${cardName(plaR.name)} was added to Compare`))).toBeVisible();

      await comparePage.goto();
      await comparePage.verifyProductCount(1);

      // The compare table also shows the abbreviated name. getProductNames() now
      // also picks up the variant product's "Choose Options" link in the same row
      // (a ComparePage quirk from the new link replacing "Add to Cart"), so check
      // the name is present rather than the row containing only one link. The
      // displayed SKU also drops the "KIMYA-" prefix, same as the product name.
      expect(await comparePage.getProductNames()).toContain(cardName(plaR.name));
      expect(await comparePage.getAttributeValues('SKU')).toEqual([plaR.parentSku.replace(/^KIMYA-/i, '')]);
    });


    test('Choose Options on the compare page should send a variant product to the product page', async ({
      variantListingPage,
      comparePage,
      page,
    }) => {
      // The compare page no longer offers "Add to Cart" for a variant product (it
      // has no fixed price until options are picked); it links straight to the
      // product page instead, same as the listing card's "Choose Options" button.
      await variantListingPage.variantCompareButton(plaR.name).click();
      await expect(variantListingPage.variantCompareButton(plaR.name)).toHaveAccessibleName('Added to Compare');

      await comparePage.goto();
      await comparePage.verifyProductCount(1);

      await comparePage.productColumn(cardName(plaR.name)).getByRole('link', { name: 'Choose Options' }).click();

      await expect(page).toHaveURL(new RegExp(`${plaR.path}$`));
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
      // The category now holds products beyond the two documented fixtures, so
      // check their relative order instead of the full, exact listing order.
      const plaRCheaper = priceRange(plaR).min < priceRange(plaHi).min;

      await variantListingPage.sortBy('Price');
      await expect(page).toHaveURL(/sort=price_asc/);
      await expect.poll(() => variantListingPage.relativeOrder(plaR.name, plaHi.name))
        .toBe(plaRCheaper ? 'before' : 'after');

      await variantListingPage.toggleSortDirection();
      await expect(page).toHaveURL(/sort=price_desc/);
      await expect.poll(() => variantListingPage.relativeOrder(plaR.name, plaHi.name))
        .toBe(plaRCheaper ? 'after' : 'before');
    });


    test('Sort by name should order variant products A-Z and Z-A', async ({
      variantListingPage,
      page,
    }) => {
      const plaRFirst = cardName(plaR.name).localeCompare(cardName(plaHi.name)) < 0;

      await variantListingPage.sortBy('Name');
      await expect(page).toHaveURL(/sort=name_asc/);
      await expect.poll(() => variantListingPage.relativeOrder(plaR.name, plaHi.name))
        .toBe(plaRFirst ? 'before' : 'after');

      await variantListingPage.toggleSortDirection();
      await expect(page).toHaveURL(/sort=name_desc/);
      await expect.poll(() => variantListingPage.relativeOrder(plaR.name, plaHi.name))
        .toBe(plaRFirst ? 'after' : 'before');
    });


    test('Price filter should match products by their "From" price', async ({
      variantListingPage,
    }) => {
      const { min, max } = variantPriceFilter.plaHiFromPrice;

      await variantListingPage.filterByPrice(min, max);

      // Other (undocumented) products in the category can share this price band
      // too, so check plaHi is included rather than asserting an exact result set.
      await expect.poll(() => variantListingPage.getCardHeadings()).toContain(cardName(plaHi.name));
    });


    test('BUG: price filter should find products whose variants are in the range', async ({
      variantListingPage,
    }) => {
      test.fail(true, 'Only the "From" price is filtered: $60-$130 finds nothing although 2200g/4500g variants cost $64.20-$123.01');

      const { min, max } = variantPriceFilter.higherVariantsOnly;

      // The category now holds many more products, some of which have their own
      // "From" price in this range regardless of the bug; check specifically for
      // plaHi (whose "From" price of $23.04 is well below this range, but whose
      // higher-weight variants fall inside it) rather than any non-empty result.
      await variantListingPage.gotoCategory(`${variantCategory.path}?pageSize=36&priceFrom=${min}&priceTo=${max}`);

      await expect.poll(() => variantListingPage.getCardHeadings()).toContain(cardName(plaHi.name));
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
        // Locale-prefixed now, e.g. "/en-us/product/...".
        await expect(variantListingPage.featuredProduct(product.name)).toHaveAttribute('href', new RegExp(`${product.path}$`));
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

      // Suggestions are buttons with no href (client-side navigation), so check
      // visibility instead of an attribute; like the cards, they show the
      // abbreviated name without the "Kimya" brand prefix.
      for (const [, product] of products) {
        await expect(header.searchSuggestion(cardName(product.name))).toBeVisible();
      }

      await header.searchInput.press('Enter');

      // Enter no longer navigates straight to the results page - it switches
      // the dialog to a "Results for ..." view with a "See all N results" link.
      await header.searchViewAllResultsLink.click();

      await expect(page).toHaveURL(/\/search\?q=kimya/);

      // The search-results page uses its own card markup (a single wrapping <a>,
      // not an <article> with a "Choose options for ..." button), so
      // VariantListingPage's card locators don't apply here; check the result
      // headings directly instead. "kimya" matches every filament in the brand,
      // not just the two documented fixtures, so check they're included rather
      // than asserting an exact count.
      const resultHeadings = await page.getByRole('heading', { level: 3 }).allTextContents();
      expect(resultHeadings.length).toBeGreaterThan(0);
      expect(resultHeadings).toEqual(
        expect.arrayContaining([cardName(plaR.name), cardName(plaHi.name)]),
      );
    });

  });

  // This suite's former "compare page links to a failing Add to Cart" known
  // issue is now fixed on the live site: it links to "Choose Options" instead
  // (see "Choose Options on the compare page..." above). The remaining
  // `test.fail()`s, under "Sorting and filtering", still reproduce.

});
