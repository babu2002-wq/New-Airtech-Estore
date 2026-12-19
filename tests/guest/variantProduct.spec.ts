import { test, expect } from '../../src/fixtures/merge.fixture';
import { variantLine } from '../../src/pages/components/variantLine';
import {
  availableVariants,
  childSkuPattern,
  knownVariant,
  secondVariant,
  unavailableVariant,
  variantHash,
  variantProducts,
  VariantProduct,
} from '../../src/data/variantData';

const formatPrice = (value: number) => `$${value.toFixed(2)}`;

// The product page's H1 drops the "Kimya" brand prefix shown in variantData.ts.
const displayName = (name: string) => name.replace(/^Kimya /, '');
// The parent SKU shown on the page also drops the "KIMYA-" prefix from variantData.ts.
const displaySku = (sku: string) => sku.replace(/^KIMYA-/, '');

const products: [string, VariantProduct][] = Object.entries(variantProducts);

test.describe('Variant Product Page', () => {

  test.describe('Initial state', () => {

    for (const [key, product] of products) {

      test(`${key}: should preselect the first available variant by default`, async ({
        variantProductPage,
      }) => {
        await variantProductPage.gotoProduct(product.path);

        await expect(variantProductPage.productName).toHaveText(displayName(product.name));

        expect(await variantProductPage.getOptionNames('Color')).toEqual(product.colors);
        expect(await variantProductPage.getOptionNames('Diameter')).toEqual(product.diameters);
        expect(await variantProductPage.getOptionNames('Net Weight')).toEqual(product.weights);

        // Every option now comes preselected (the first available
        // combination), not left blank, and the cart button is already
        // "Add to cart" - no option needs to be chosen first any more.
        const defaultSelection = availableVariants(product)[0];

        expect(await variantProductPage.getSelection()).toEqual(defaultSelection);
        await expect(variantProductPage.cartButton).toHaveText('Add to cart');
        await expect(variantProductPage.cartButton).toBeEnabled();

        await expect(variantProductPage.price).toHaveText(
          formatPrice(product.priceByWeight[defaultSelection['Net Weight']]),
        );

        // The SKU shown is the preselected variant's child SKU, not the parent.
        await expect(variantProductPage.sku).not.toHaveText(`SKU ${displaySku(product.parentSku)}`);
        expect(await variantProductPage.getSku()).toMatch(childSkuPattern[key as keyof typeof childSkuPattern]);
      });

    }

  });


  test.describe('Selecting options', () => {

    test.beforeEach(async ({ variantProductPage }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path);
    });


    test('Selecting compatible options should update the selection and keep Add to cart enabled throughout', async ({
      variantProductPage,
    }) => {
      const { selection } = knownVariant;

      // Every option is preselected by default, so "Add to cart" is already
      // enabled; picking a compatible value for another group just swaps
      // that one field in place - the button never reverts to an
      // incomplete "Select ..." state any more.
      await variantProductPage.selectOption('Color', selection.Color);
      await expect(variantProductPage.optionGroupLabel('Color')).toHaveAccessibleName(`Color: ${selection.Color}`);
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');

      await variantProductPage.selectOption('Diameter', selection.Diameter);
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');

      await variantProductPage.selectOption('Net Weight', selection['Net Weight']);
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');
      await expect(variantProductPage.cartButton).toBeEnabled();

      expect(await variantProductPage.getSelection()).toEqual(selection);
    });


    test('Each selection should be mirrored in the URL hash', async ({
      variantProductPage,
      page,
    }) => {
      const { selection } = knownVariant;

      await variantProductPage.selectOption('Color', selection.Color);
      await expect(page).toHaveURL(new RegExp(`${variantHash({ Color: selection.Color })}$`));

      await variantProductPage.selectOption('Diameter', selection.Diameter);
      await variantProductPage.selectOption('Net Weight', selection['Net Weight']);

      expect(new URL(page.url()).hash).toBe(variantHash(selection));
    });


    test('A full selection should show the variant price, SKU, stock and image', async ({
      variantProductPage,
    }) => {
      await variantProductPage.selectVariant(knownVariant.selection);

      await expect(variantProductPage.price).toHaveText(formatPrice(knownVariant.price));
      await expect(variantProductPage.sku).toHaveText(`SKU ${knownVariant.sku}`);
      await expect(variantProductPage.stockStatus).toHaveText('In stock');

      const { Color, Diameter } = knownVariant.selection;

      await expect(variantProductPage.mainImageButton).toHaveAccessibleName(
        `Zoom in on ${displayName(knownVariant.product.name)} - ${Diameter}, ${knownVariant.selection['Net Weight']}, ${Color}`,
      );
    });


    test('Choosing a colour should keep a single priced variant selected, not a price range', async ({
      variantProductPage,
    }) => {
      // Previously this showed a "from X - Y" range spanning Red's available
      // weights; now the existing Diameter/Net Weight (1.75mm/750g, both
      // valid for Red too) stay selected, so a single variant price shows.
      await variantProductPage.selectOption('Color', 'Red');

      expect(await variantProductPage.getSelection()).toEqual({
        Color: 'Red',
        Diameter: '1.75mm',
        'Net Weight': '750g',
      });
      await expect(variantProductPage.price).toHaveText(formatPrice(variantProducts.plaR.priceByWeight['750g']));
    });


    test('Selecting an option again should keep it selected', async ({
      variantProductPage,
    }) => {
      await variantProductPage.selectOption('Color', 'Black');
      await variantProductPage.option('Color', 'Black').click();

      expect(await variantProductPage.getSelectedOption('Color')).toBe('Black');
    });


    test('Choosing only a net weight should show that weight\'s price', async ({
      variantProductPage,
    }) => {
      const product = variantProducts.plaR;

      await variantProductPage.gotoProduct(product.path);
      await variantProductPage.selectOption('Net Weight', '2200g');

      await expect(variantProductPage.price).toHaveText(formatPrice(product.priceByWeight['2200g']));
    });


    test('A colour with a single variant should show that variant\'s price', async ({
      variantProductPage,
    }) => {
      const product = variantProducts.plaHi;

      await variantProductPage.gotoProduct(product.path);
      await variantProductPage.selectOption('Color', 'Azure blue');

      await expect(variantProductPage.price).toHaveText(formatPrice(product.priceByWeight['2200g']));
    });

  });


  test.describe('Unavailable combinations', () => {

    test('Options that do not exist with the current selection should be flagged', async ({
      variantProductPage,
    }) => {
      await variantProductPage.gotoProduct(variantProducts.plaR.path);

      await variantProductPage.selectOption('Color', 'Red');
      expect(await variantProductPage.getUnavailableOptions('Net Weight')).toEqual(['4500g']);

      await variantProductPage.selectOption('Color', 'Black');
      expect(await variantProductPage.getUnavailableOptions('Net Weight')).toEqual([]);
    });


    test('A colour with a single variant should flag every other option', async ({
      variantProductPage,
    }) => {
      await variantProductPage.gotoProduct(variantProducts.plaHi.path);

      await variantProductPage.selectOption('Color', 'Azure blue');

      expect(await variantProductPage.getUnavailableOptions('Diameter')).toEqual(['2.85mm']);
      expect(await variantProductPage.getUnavailableOptions('Net Weight')).toEqual(['750g']);
    });


    test('Choosing an option that conflicts with the current selection should auto-correct to the nearest available variant', async ({
      variantProductPage,
    }) => {
      const { selection } = unavailableVariant;

      await variantProductPage.gotoProduct(unavailableVariant.product.path);
      await variantProductPage.selectOption('Color', selection.Color);
      await variantProductPage.selectOption('Diameter', selection.Diameter);

      // Red + 4500g doesn't exist (only Black/White do at 4500g). Rather than
      // clearing Color to blank and blocking the button, the page now snaps
      // the whole selection to the first available variant that still has
      // the weight just picked.
      await variantProductPage.option('Net Weight', selection['Net Weight']).click();

      const expectedSelection = availableVariants(unavailableVariant.product)
        .find((variant) => variant['Net Weight'] === selection['Net Weight']);

      await expect.poll(() => variantProductPage.getSelection()).toEqual(expectedSelection);
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');
      await expect(variantProductPage.sku).not.toHaveText(`SKU ${displaySku(unavailableVariant.product.parentSku)}`);
    });


    test('A deep link to an impossible combination should resolve to the nearest available variant', async ({
      variantProductPage,
    }) => {
      await variantProductPage.gotoProduct(
        unavailableVariant.product.path,
        variantHash({ Color: 'Red', 'Net Weight': '4500g' }),
      );

      // Red + 4500g is impossible; the page honours Color (the earlier hash
      // param) and falls Net Weight back to the first value available for
      // Red, rather than leaving the selection incomplete and blocking the
      // button.
      const expectedSelection = availableVariants(unavailableVariant.product)
        .find((variant) => variant.Color === 'Red');

      await expect.poll(() => variantProductPage.getSelection()).toEqual(expectedSelection);
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');
      await expect(variantProductPage.sku).not.toHaveText(`SKU ${displaySku(unavailableVariant.product.parentSku)}`);
    });

  });


  test.describe('Every variant', () => {

    for (const [key, product] of products) {

      test(`${key}: every available variant should have its own SKU, correct price and be purchasable`, async ({
        variantProductPage,
      }) => {
        test.setTimeout(240_000);

        await variantProductPage.gotoProduct(product.path);

        const skus = new Set<string>();

        for (const selection of availableVariants(product)) {
          await test.step(`${selection.Color} / ${selection.Diameter} / ${selection['Net Weight']}`, async () => {
            await variantProductPage.selectVariant(selection);

            await expect(variantProductPage.price).toHaveText(formatPrice(product.priceByWeight[selection['Net Weight']]));
            await expect(variantProductPage.stockStatus).toHaveText('In stock');
            await expect(variantProductPage.cartButton).toBeEnabled();

            const sku = await variantProductPage.getSku();

            expect(sku).not.toBe(product.parentSku);
            expect(skus.has(sku), `duplicate SKU ${sku}`).toBe(false);
            skus.add(sku);
          });
        }
      });

    }

  });


  test.describe('Deep links', () => {

    test('A colour link should preselect that colour plus the first available Diameter/Net Weight', async ({
      variantProductPage,
    }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path, variantHash({ Color: 'Black' }));

      // The hash is applied after the page hydrates. Diameter/Net Weight are
      // no longer left blank - they default to the first available values
      // for the requested colour.
      const expectedSelection = availableVariants(knownVariant.product).find((variant) => variant.Color === 'Black');

      await expect.poll(() => variantProductPage.getSelection()).toEqual(expectedSelection);
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');
    });


    test('A full variant link should preselect every option and allow Add to Cart', async ({
      variantProductPage,
    }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path, variantHash(knownVariant.selection));

      await expect.poll(() => variantProductPage.getSelection()).toEqual(knownVariant.selection);
      await expect(variantProductPage.sku).toHaveText(`SKU ${knownVariant.sku}`);
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');
    });


    test('Reloading the page should keep the selected variant', async ({
      variantProductPage,
      page,
    }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path);
      await variantProductPage.selectVariant(knownVariant.selection);

      await page.reload();
      await variantProductPage.waitForOptions();

      await expect.poll(() => variantProductPage.getSelection()).toEqual(knownVariant.selection);
      await expect(variantProductPage.sku).toHaveText(`SKU ${knownVariant.sku}`);
    });


    test('An invalid colour in the URL should be ignored and fall back to the default variant', async ({
      variantProductPage,
    }) => {
      const product: VariantProduct = variantProducts.plaR;
      const defaultSelection = availableVariants(product)[0];

      await variantProductPage.gotoProduct(product.path, '#color=999999');

      await expect.poll(() => variantProductPage.getSelection()).toEqual(defaultSelection);
      await expect(variantProductPage.cartButton).toHaveText('Add to cart');
      await expect(variantProductPage.price).toHaveText(
        formatPrice(product.priceByWeight[defaultSelection['Net Weight']]),
      );
    });

  });


  test.describe('Gallery, quantity and tabs', () => {

    test.beforeEach(async ({ variantProductPage }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path);
    });


    test('Thumbnails should be visible from the start and switch the main image', async ({
      variantProductPage,
    }) => {
      // A full variant is always preselected now, so thumbnails show
      // immediately rather than appearing only once every option is chosen.
      await expect(variantProductPage.imageThumbnails).not.toHaveCount(0);

      const image = variantProductPage.mainImageButton.getByRole('img');
      const firstSrc = await image.getAttribute('src');

      await variantProductPage.imageThumbnails.nth(1).click();

      await expect(image).not.toHaveAttribute('src', firstSrc ?? '');
    });


    test('Main image should zoom and close with Escape', async ({
      variantProductPage,
      page,
    }) => {
      await variantProductPage.selectOption('Color', 'Black');

      await variantProductPage.openZoom();

      await page.keyboard.press('Escape');

      await expect(variantProductPage.closeZoomButton).not.toBeVisible();
    });


    test('Quantity should be limited to 1-10000', async ({
      variantProductPage,
    }) => {
      await variantProductPage.selectVariant(knownVariant.selection);

      await variantProductPage.setQuantity(0);
      await expect(variantProductPage.quantityInput).toHaveValue('1');

      await variantProductPage.setQuantity(20000);
      await expect(variantProductPage.quantityInput).toHaveValue('10000');
    });


    test('Quantity above 1 should show the line total', async ({
      variantProductPage,
    }) => {
      await variantProductPage.selectVariant(knownVariant.selection);

      await expect(variantProductPage.quantityTotal).not.toBeVisible();

      await variantProductPage.setQuantity(3);

      await expect(variantProductPage.quantityTotal).toHaveText(
        `Total ${formatPrice(knownVariant.price * 3)}3 × ${formatPrice(knownVariant.price)}`,
      );
    });


    test('Every product information tab should open', async ({
      variantProductPage,
    }) => {
      for (const tab of await variantProductPage.infoTabs.all()) {
        await tab.click();

        await expect(tab).toHaveAttribute('aria-selected', 'true');
      }
    });

  });


  test.describe('Cart', () => {

    test('Adding a variant should show its options in the mini cart', async ({
      variantProductPage,
      page,
    }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path);

      await variantProductPage.addVariantToCart(knownVariant.selection);

      await variantProductPage.header.verifyCartCount(1);

      const line = variantLine(page, variantProductPage.miniCart.drawer, displayName(knownVariant.product.name), knownVariant.selection);

      await expect(line).toBeVisible();
      await expect(line.getByRole('spinbutton')).toHaveValue('1');
      await expect(line).toContainText(formatPrice(knownVariant.price));
    });


    test('Selection and quantity should stay in place after adding to cart', async ({
      variantProductPage,
    }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path);

      await variantProductPage.addVariantToCart(knownVariant.selection, 3);

      await variantProductPage.header.verifyCartCount(3);

      expect(await variantProductPage.getSelection()).toEqual(knownVariant.selection);
      await expect(variantProductPage.quantityInput).toHaveValue('3');
    });


    test('Two different variants should be separate cart lines with the right totals', async ({
      variantProductPage,
      cartPage,
      page,
    }) => {
      const name = displayName(knownVariant.product.name);

      await variantProductPage.gotoProduct(knownVariant.product.path);
      await variantProductPage.addVariantToCart(knownVariant.selection);
      await variantProductPage.miniCart.close();

      await variantProductPage.gotoProduct(secondVariant.product.path);
      await variantProductPage.addVariantToCart(secondVariant.selection, 2);

      await variantProductPage.header.verifyCartCount(3);

      const drawer = variantProductPage.miniCart.drawer;

      await expect(variantLine(page, drawer, name, knownVariant.selection).getByRole('spinbutton')).toHaveValue('1');
      await expect(variantLine(page, drawer, name, secondVariant.selection).getByRole('spinbutton')).toHaveValue('2');
      await expect(variantLine(page, drawer, name, secondVariant.selection)).toContainText(formatPrice(secondVariant.price * 2));

      await cartPage.gotoCart();

      const expectedSubtotal = knownVariant.price + secondVariant.price * 2;

      await expect(variantLine(page, cartPage.mainContent, name, knownVariant.selection)).toBeVisible();
      await expect(variantLine(page, cartPage.mainContent, name, secondVariant.selection)).toBeVisible();
      await expect.poll(() => cartPage.getSubtotal()).toBeCloseTo(expectedSubtotal, 2);
    });


    test('Adding the same variant twice should increase its quantity, not add a line', async ({
      variantProductPage,
      page,
    }) => {
      const name = displayName(knownVariant.product.name);

      await variantProductPage.gotoProduct(knownVariant.product.path, variantHash(knownVariant.selection));
      await variantProductPage.addToCart();
      await variantProductPage.header.verifyCartCount(1);
      await variantProductPage.miniCart.close();

      await variantProductPage.addToCart();
      await variantProductPage.header.verifyCartCount(2);

      const line = variantLine(page, variantProductPage.miniCart.drawer, name, knownVariant.selection);

      await expect(line.getByRole('spinbutton')).toHaveValue('2');
      await expect(variantProductPage.miniCart.drawer.getByRole('spinbutton', { name: `quantity of ${name}` })).toHaveCount(1);
    });

  });


  test.describe('Wish list and compare', () => {

    test('Guest adding a variant product to the wish list should be sent to login', async ({
      variantProductPage,
      page,
    }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path, variantHash(knownVariant.selection));

      await variantProductPage.addToWishListButton.click();

      await expect(page).toHaveURL(/\/login/);
    });


    test('Add to Compare should work from the product page', async ({
      variantProductPage,
    }) => {
      await variantProductPage.gotoProduct(knownVariant.product.path);

      await expect(variantProductPage.compareButton).toHaveAccessibleName('Add to Compare');

      await variantProductPage.compareButton.click();

      await expect(variantProductPage.compareButton).toHaveAccessibleName('Added to Compare');
    });

  });


  test.describe('Known issues', () => {

    test('BUG: every Tough PLA-HI child SKU should follow the PL####TQ format', async ({
      variantProductPage,
    }) => {
      test.fail(true, 'Blue / 1.75mm / 2200g has SKU "PL11147TQ" (extra digit)');

      const product = variantProducts.plaHi;

      await variantProductPage.gotoProduct(product.path);
      await variantProductPage.selectVariant({ Color: 'Blue', Diameter: '1.75mm', 'Net Weight': '2200g' });

      expect(await variantProductPage.getSku()).toMatch(childSkuPattern.plaHi);
    });

  });

});
