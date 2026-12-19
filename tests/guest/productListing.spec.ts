import { test, expect } from '../../src/fixtures/merge.fixture';
import {
  defaultPageSize,
  listingCategory,
  listingProducts,
  pageSizes,
  priceFilterRange,
  search,
  subcategories,
} from '../../src/data/listingData';

const isAscending = (values: (number | string)[]) =>
  values.every((value, i) => i === 0 || values[i - 1] <= value);

const isDescending = (values: (number | string)[]) =>
  values.every((value, i) => i === 0 || values[i - 1] >= value);

test.describe('Product Listing Page', () => {

  test.beforeEach(async ({ listingPage }) => {
    await listingPage.gotoCategory(listingCategory.path);
  });


  test.describe('Page load', () => {

    test('Category page should show heading, breadcrumb, toolbar and products', async ({
      listingPage,
    }) => {
      await expect(listingPage.heading).toHaveText(listingCategory.name);
      await expect(listingPage.breadcrumb).toContainText(listingCategory.name);
      await expect(listingPage.breadcrumb.getByRole('link', { name: 'Home' })).toBeVisible();

      await expect(listingPage.sortSelect).toHaveValue('position');
      await expect(listingPage.pageSizeSelect).toHaveValue(String(defaultPageSize));

      await expect(listingPage.productCards).toHaveCount(defaultPageSize);
      await expect(listingPage.pagination).toBeVisible();
    });


    test('Every product card should have quick view, wish list, compare and cart actions', async ({
      listingPage,
    }) => {
      for (const card of await listingPage.productCards.all()) {
        await expect(card.getByRole('button', { name: 'Quick View' })).toBeVisible();
        await expect(card.getByRole('button', { name: 'Add to Wish List' })).toBeVisible();
        await expect(card.getByRole('button', { name: 'Add to Compare' })).toBeVisible();
        await expect(card.getByRole('button', { name: /^Add .+ to cart$/i })).toBeVisible();
        await expect(card.getByRole('heading', { level: 3 })).not.toBeEmpty();
      }

      const prices = await listingPage.getCardPrices();

      expect(prices).toHaveLength(defaultPageSize);
      prices.forEach((price) => expect(price).toBeGreaterThan(0));
    });


    test('Clicking a product card should open the product page', async ({
      listingPage,
      page,
    }) => {
      await listingPage.openProduct(listingProducts.autoCouple.name);

      await expect(page).toHaveURL(new RegExp(`${listingProducts.autoCouple.path}$`));
      // The product page's h1 shows the friendly family name, not the SKU.
      await expect(page.locator('h1')).toHaveText(listingProducts.autoCouple.heading);

      await page.goBack();

      await expect(listingPage.heading).toHaveText(listingCategory.name);
    });

  });


  test.describe('Add to cart', () => {

    test('Add to Cart on a card should update the cart and open the mini cart', async ({
      listingPage,
    }) => {
      await listingPage.header.verifyCartCount(0);

      await listingPage.addToCart(listingProducts.hose.name);

      await listingPage.header.verifyCartCount(1);
      await listingPage.miniCart.verifyOpen();
      await listingPage.miniCart.verifyItemQuantity(listingProducts.hose.name, 1);
    });


    test('Adding two different products should count both in the cart', async ({
      listingPage,
    }) => {
      await listingPage.addToCart(listingProducts.hose.name);
      await listingPage.header.verifyCartCount(1);
      await listingPage.miniCart.close();

      await listingPage.addToCart(listingProducts.wrightlonFilm.name);
      await listingPage.header.verifyCartCount(2);

      await listingPage.miniCart.verifyItemQuantity(listingProducts.hose.name, 1);
      await listingPage.miniCart.verifyItemQuantity(listingProducts.wrightlonFilm.name, 1);
    });

  });


  test.describe('Wish list', () => {

    test('Guest adding to wish list should be redirected to login', async ({
      listingPage,
      page,
    }) => {
      await listingPage.addToWishList(listingProducts.hose.name);

      await expect(page).toHaveURL(/\/login/);
    });

  });


  test.describe('Compare', () => {

    test('Add to Compare should mark the product and show a notification', async ({
      listingPage,
    }) => {
      const button = listingPage.compareButton(listingProducts.hose.name);

      await expect(button).toHaveAccessibleName('Add to Compare');

      await listingPage.toggleCompare(listingProducts.hose.name);

      // The toast auto-dismisses after a few seconds, so check it (and its
      // "View Compare" action) before the button's own (durable) state.
      // No trailing period any more - now "... was added to Compare · N product(s)".
      const notification = listingPage.notification(/was added to Compare/);
      await expect(notification).toBeVisible();
      await expect(notification.locator('xpath=../..').getByRole('button', { name: 'View Compare' })).toBeVisible();

      await expect(button).toHaveAccessibleName('Added to Compare');
      await expect(button).toHaveAttribute('aria-pressed', 'true');
    });


    test('Clicking Added to Compare again should remove the product', async ({
      listingPage,
    }) => {
      const button = listingPage.compareButton(listingProducts.hose.name);

      await listingPage.toggleCompare(listingProducts.hose.name);
      await expect(button).toHaveAccessibleName('Added to Compare');

      await listingPage.toggleCompare(listingProducts.hose.name);

      await expect(button).toHaveAccessibleName('Add to Compare');
      await expect(listingPage.notification(/was removed from Compare\./)).toBeVisible();
    });


    test('Compared products should appear on the compare page', async ({
      listingPage,
      comparePage,
    }) => {
      await listingPage.toggleCompare(listingProducts.hose.name);
      await expect(listingPage.compareButton(listingProducts.hose.name)).toHaveAccessibleName('Added to Compare');

      // Open from the notification right away — it auto-dismisses after a few
      // seconds, and navigates away, so don't check the button's state first.
      await listingPage.toggleCompare(listingProducts.wrightlonFilm.name);
      await listingPage.openCompareFromNotification();

      await comparePage.verifyComparePage();
      await comparePage.verifyProductCount(2);

      // The compare page shows the friendly display name, not the SKU.
      expect(await comparePage.getProductNames()).toEqual([
        listingProducts.hose.heading,
        listingProducts.wrightlonFilm.heading,
      ]);
    });

  });


  test.describe('Quick view', () => {

    test('Quick View should show the product with matching price and details', async ({
      listingPage,
    }) => {
      const cardPrice = await listingPage.getCardPrice(listingProducts.wrightlonFilm.name);

      await listingPage.openQuickView(listingProducts.wrightlonFilm.name);

      const quickView = listingPage.quickView;

      await quickView.verifyOpen(listingProducts.wrightlonFilm.name);

      expect(await quickView.getPrice()).toBe(cardPrice);

      await expect(quickView.availability).toHaveText('In stock');
      await expect(quickView.quantityInput).toHaveValue('1');
      await expect(quickView.decreaseQuantityButton).toBeDisabled();
    });


    test('Quick View image carousel should move to the next image', async ({
      listingPage,
    }) => {
      await listingPage.openQuickView(listingProducts.wrightlonFilm.name);

      const quickView = listingPage.quickView;

      // The alt briefly holds the product name until the gallery loads,
      // so compare images only after navigating
      await quickView.nextImageButton.click();
      await expect(quickView.image).not.toHaveAttribute('alt', listingProducts.wrightlonFilm.name);
      const secondImage = await quickView.image.getAttribute('alt');

      await quickView.previousImageButton.click();
      await expect(quickView.image).not.toHaveAttribute('alt', secondImage ?? '');

      await quickView.nextImageButton.click();
      await expect(quickView.image).toHaveAttribute('alt', secondImage ?? '');
    });


    test('Quick View should add the selected quantity to the cart', async ({
      listingPage,
    }) => {
      await listingPage.openQuickView(listingProducts.wrightlonFilm.name);

      await listingPage.quickView.setQuantity(2);
      await expect(listingPage.quickView.decreaseQuantityButton).toBeEnabled();

      await listingPage.quickView.addToCart();

      await listingPage.header.verifyCartCount(2);
      await expect(listingPage.quickView.closeButton).not.toBeVisible();
      await listingPage.miniCart.verifyItemQuantity(listingProducts.wrightlonFilm.name, 2);
    });


    test('Close button should close Quick View', async ({
      listingPage,
    }) => {
      await listingPage.openQuickView(listingProducts.hose.name);

      await listingPage.quickView.close();
    });

  });


  test.describe('Sorting', () => {

    test('Sort by price should order products low to high, then high to low', async ({
      listingPage,
      page,
    }) => {
      await listingPage.sortBy('Price');

      await expect(page).toHaveURL(/sort=price_asc/);
      await expect.poll(async () => isAscending(await listingPage.getCardPrices())).toBe(true);

      await listingPage.toggleSortDirection();

      await expect(page).toHaveURL(/sort=price_desc/);
      await expect(listingPage.sortDirectionButton).toHaveAccessibleName(/High to Low/);
      // The card order re-renders a little after the button/URL update.
      await expect.poll(async () => isDescending(await listingPage.getCardPrices()), { timeout: 15_000 }).toBe(true);
    });


    test('Sort by name should order product names A-Z and Z-A', async ({
      listingPage,
      page,
    }) => {
      const namedProducts = async () =>
        (await listingPage.getCardProductNames()).map((name) => name.toUpperCase());

      await listingPage.sortBy('Name');

      await expect(page).toHaveURL(/sort=name_asc/);
      await expect.poll(async () => isAscending(await namedProducts())).toBe(true);

      await listingPage.toggleSortDirection();

      await expect(page).toHaveURL(/sort=name_desc/);
      // The card order re-renders a little after the button/URL update.
      await expect.poll(async () => isDescending(await namedProducts()), { timeout: 15_000 }).toBe(true);
    });


    test('Sort by SKU should reorder the products', async ({
      listingPage,
      page,
    }) => {
      const positionOrder = await listingPage.getCardHrefs();

      await listingPage.sortBy('SKU');

      await expect(page).toHaveURL(/sort=sku_asc/);
      await expect.poll(() => listingPage.getCardHrefs()).not.toEqual(positionOrder);
    });

  });


  test.describe('Page size and pagination', () => {

    for (const size of pageSizes) {

      test(`Show ${size} per page should show ${size} products and fewer pages`, async ({
        listingPage,
      }) => {
        const total = await listingPage.getProductCount();

        await listingPage.setPageSize(size);

        await expect(listingPage.productCards).toHaveCount(Math.min(size, total));

        const expectedPages = Math.ceil(total / size);

        await expect.poll(() => listingPage.getPageNumbers()).toEqual(
          Array.from({ length: expectedPages }, (_, i) => String(i + 1)),
        );
      });

    }


    test('Pagination should show different products on each page', async ({
      listingPage,
    }) => {
      const total = await listingPage.getProductCount();
      const lastPage = Math.ceil(total / defaultPageSize);

      expect(await listingPage.getPageNumbers()).toHaveLength(lastPage);

      const firstPage = await listingPage.getCardHrefs();

      await listingPage.goToPage(2);

      await expect.poll(() => listingPage.getCardHrefs()).not.toEqual(firstPage);
      await expect(listingPage.productCards).toHaveCount(defaultPageSize);

      await listingPage.goToPage(lastPage);

      await expect(listingPage.productCards).toHaveCount(total - (lastPage - 1) * defaultPageSize);
    });

  });


  test.describe('Sidebar filters', () => {

    test('Price filter toggle should flip its expanded state', async ({
      listingPage,
    }) => {
      // The section's content no longer actually hides when collapsed; only the
      // toggle's aria-expanded state flips now.
      await expect(listingPage.priceFilterToggle).toHaveAttribute('aria-expanded', 'true');

      await listingPage.priceFilterToggle.click();
      await expect(listingPage.priceFilterToggle).toHaveAttribute('aria-expanded', 'false');

      await listingPage.priceFilterToggle.click();
      await expect(listingPage.priceFilterToggle).toHaveAttribute('aria-expanded', 'true');
    });


    test('Price filter should only show products within the range', async ({
      listingPage,
    }) => {
      const totalBefore = await listingPage.getProductCount();

      await listingPage.filterByPrice(priceFilterRange.min, priceFilterRange.max);

      await expect.poll(() => listingPage.getProductCount()).toBeLessThan(totalBefore);

      const prices = await listingPage.getCardPrices();

      expect(prices.length).toBeGreaterThan(0);

      for (const price of prices) {
        expect(price).toBeGreaterThanOrEqual(priceFilterRange.min);
        expect(price).toBeLessThanOrEqual(priceFilterRange.max);
      }
    });


    // The sidebar no longer lists sub-categories with their own product counts;
    // sub-category navigation moved to the header's hover dropdown (see the
    // "Category menu should show a sub-category dropdown on hover" test below).

    test('Featured product link should open the product page', async ({
      listingPage,
      page,
    }) => {
      await expect(listingPage.featuredProductLinks).not.toHaveCount(0);

      const href = await listingPage.featuredProductLinks.first().getAttribute('href');

      await listingPage.featuredProductLinks.first().click();

      await expect(page).toHaveURL(new RegExp(`${href}$`));
    });

  });


  test.describe('Header', () => {

    test('Category menu should show a sub-category dropdown on hover', async ({
      listingPage,
      page,
    }) => {
      const header = listingPage.header;
      const subcategoryLink = header.dropdownLink(subcategories[0]);

      await expect(subcategoryLink).not.toBeVisible();

      await header.openNavDropdown(listingCategory.name);

      for (const subcategory of subcategories) {
        await expect(header.dropdownLink(subcategory)).toBeVisible();
      }

      await subcategoryLink.click();

      await expect(page).toHaveURL(new RegExp(`${listingCategory.path}/.+`));
      await expect(listingPage.heading).toHaveText(subcategories[0]);
    });


    test('Search should suggest products and open the results page', async ({
      listingPage,
      page,
    }) => {
      const header = listingPage.header;

      await header.openSearch();
      await header.searchInput.fill(search.term);

      await expect(header.searchSuggestion(search.expectedSuggestion)).toBeVisible();

      await header.searchInput.press('Enter');

      // Enter no longer navigates straight to the results page - it switches
      // the dialog to a "Results for ..." view with a "See all N results" link.
      await header.searchViewAllResultsLink.click();

      await expect(page).toHaveURL(/\/search\?q=vac(%20|\+)valve/);
      await expect(listingPage.heading).toContainText(search.term);
      // The search results page reuses an older, non-<article> card layout
      // (a single <a> per result), unlike the category listing pages.
      await expect(page.getByRole('main').getByRole('heading', { level: 3 }).first()).toBeVisible();
    });

  });

});
