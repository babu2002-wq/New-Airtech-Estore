import { test, expect } from '../../src/fixtures/merge.fixture';

const productSlug = '65r-3-8-hose-1-4-mnpt-10';

const product = {
    name: '65R-3/8"-HOSE-1/4"-MNPT-10\'',
    family: 'Airflow 65R',
    price: 67.50,
    unit: 'Each',
    sku: '65R120',
    images: ['65R120_01', '65R120_02', '65R120_03'],
    maxQuantity: 10000,
};

const formatPrice = (value: number) =>
    `$${value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

test.describe('Product Details Page', () => {

    test.beforeEach(async ({ productDetails }) => {
        await productDetails.gotoProduct(productSlug);
    });


    test.describe('Product information', () => {

        test('User should be able to view product details', async ({
            productDetails,
        }) => {
            await expect(productDetails.productName).toHaveText(product.name);
            await expect(productDetails.familyName).toHaveText(product.family);
            await expect(productDetails.productPrice).toHaveText(formatPrice(product.price));
            await expect(productDetails.unitOfMeasure).toHaveText(`per ${product.unit}`);
            await expect(productDetails.sku).toHaveText(`SKU: ${product.sku}`);
            await expect(productDetails.stockStatus).toHaveText('In stock');
        });


        test('Breadcrumb should show the product and link back home', async ({
            productDetails,
            page,
        }) => {
            await expect(productDetails.breadcrumb).toContainText(product.name);

            await productDetails.breadcrumb.getByRole('link', { name: 'Home' }).click();

            await expect(page).toHaveURL(/\/$/);
        });


        test('At a glance should summarise unit, minimum order and weight', async ({
            productDetails,
        }) => {
            const glance = productDetails.atAGlance;

            await expect(productDetails.definition(glance, 'Sold by')).toHaveText(product.unit);
            await expect(productDetails.definition(glance, 'Min. order')).toHaveText('1 EA');
            await expect(productDetails.definition(glance, 'Net weight')).toHaveText('2.5 lb · 1.14 kg');
        });


        test('Data sheets should open securely in a new tab', async ({
            productDetails,
        }) => {
            for (const name of [/^Technical Data Sheet/, /^Safety Data Sheet/]) {
                const link = productDetails.documents.getByRole('link', { name });

                await expect(link).toHaveAttribute('href', /^https:\/\/catalog\.airtechintl\.com\//);
                await expect(link).toHaveAttribute('target', '_blank');
                await expect(link).toHaveAttribute('rel', /noopener/);
            }
        });


        test('Expert support and Request a quote should lead to the contact page', async ({
            productDetails,
            page,
        }) => {
            await expect(productDetails.requestQuoteLink).toHaveAttribute('href', '/contact');

            await productDetails.expertSupportLink.click();

            await expect(page).toHaveURL(/\/contact$/);
        });

    });


    test.describe('Image gallery', () => {

        test('Next and previous should move through the images and wrap to the video', async ({
            productDetails,
        }) => {
            await expect(productDetails.mainImageButton).toHaveAccessibleName(`Zoom in on ${product.images[0]}`);

            await productDetails.nextImageButton.click();
            await expect(productDetails.mainImageButton).toHaveAccessibleName(`Zoom in on ${product.images[1]}`);

            await productDetails.previousImageButton.click();
            await expect(productDetails.mainImageButton).toHaveAccessibleName(`Zoom in on ${product.images[0]}`);

            // Going back from the first item wraps to the video at the end
            await productDetails.previousImageButton.click();
            await expect(productDetails.playVideoButton).toBeVisible();

            await productDetails.nextImageButton.click();
            await expect(productDetails.mainImageButton).toHaveAccessibleName(`Zoom in on ${product.images[0]}`);
        });


        test('Thumbnails should switch the main image and mark the current one', async ({
            productDetails,
        }) => {
            await expect(productDetails.galleryThumbnails).toHaveCount(product.images.length + 1);

            const third = productDetails.thumbnail('Show image 3');

            await third.click();

            await expect(productDetails.mainImageButton).toHaveAccessibleName(`Zoom in on ${product.images[2]}`);
            await expect(third).toHaveAttribute('aria-current', 'true');
            await expect(productDetails.thumbnail('Show image 1')).toHaveAttribute('aria-current', 'false');
        });


        test('Main image should zoom and close with the close button or Escape', async ({
            productDetails,
            page,
        }) => {
            await productDetails.openZoom();
            await productDetails.closeZoomButton.click();
            await expect(productDetails.closeZoomButton).not.toBeVisible();

            await productDetails.openZoom();
            await page.keyboard.press('Escape');
            await expect(productDetails.closeZoomButton).not.toBeVisible();
        });


        test('Product video should load only when played', async ({
            productDetails,
        }) => {
            await productDetails.thumbnail('Show video 4').click();

            await expect(productDetails.playVideoButton).toBeVisible();
            await expect(productDetails.videoPlayer).toHaveCount(0);

            await productDetails.playVideoButton.click();

            await expect(productDetails.videoPlayer).toHaveAttribute('src', /youtube-nocookie\.com\/embed\//);
        });

    });


    test.describe('Information tabs', () => {

        test('Each tab should open its own panel', async ({
            productDetails,
        }) => {
            const panels: [string | RegExp, string][] = [
                ['Description', 'Description'],
                ['Specifications', 'Specifications'],
                [/^Reviews/, 'Customer reviews'],
            ];

            await expect(productDetails.infoTab('Description')).toHaveAttribute('aria-selected', 'true');

            for (const [tab, heading] of panels) {
                await productDetails.openInfoTab(tab);

                await expect(productDetails.infoTabPanel(tab).getByRole('heading', { level: 2 })).toHaveText(heading);
            }
        });


        test('Specifications should match the at-a-glance summary', async ({
            productDetails,
        }) => {
            await productDetails.openInfoTab('Specifications');

            const specs = productDetails.infoTabPanel('Specifications');

            await expect(productDetails.definition(specs, 'Display Name')).toHaveText(product.family);
            await expect(productDetails.definition(specs, 'Base Unit of Measure')).toHaveText(product.unit);
            await expect(productDetails.definition(specs, 'Net Weight')).toHaveText('2.50 LBS / 1.14 KG');
            await expect(productDetails.definition(specs, 'Minimum Sell Quantity')).toHaveText('1 EA');
        });

    });


    test.describe('Reviews', () => {

        test('Reviews link should open the review form', async ({
            productDetails,
            page,
        }) => {
            await productDetails.reviewsLink.click();

            await expect(page).toHaveURL(/#write-review$/);
            await expect(productDetails.infoTab(/^Reviews/)).toHaveAttribute('aria-selected', 'true');
            await expect(productDetails.submitReviewButton).toBeVisible();
        });


        test('Submitting an empty review should show every validation message', async ({
            productDetails,
        }) => {
            // Via the reviews link; the tab route has a known issue (see Known issues)
            await productDetails.reviewsLink.click();

            await productDetails.submitReviewButton.click();

            await expect(productDetails.reviewRatingError).toBeVisible();
            await expect(productDetails.reviewRequiredErrors).toHaveCount(3);
        });


        test('A review without every rating should not be submitted', async ({
            productDetails,
        }) => {
            await productDetails.openInfoTab(/^Reviews/);

            await productDetails.reviewRating('Quality', 4).click();
            await productDetails.reviewNicknameInput.fill('QA');
            await productDetails.reviewSummaryInput.fill('Validation check');
            await productDetails.reviewTextInput.fill('Validation check only');

            await productDetails.submitReviewButton.click();

            await expect(productDetails.reviewRatingError).toBeVisible();
            await expect(productDetails.reviewRequiredErrors).toHaveCount(0);
        });

    });


    test.describe('Quantity', () => {

        test('User should be able to increase and decrease product quantity', async ({
            productDetails,
        }) => {
            await expect(productDetails.quantityInput).toHaveValue('1');
            await expect(productDetails.decreaseQuantityButton).toBeDisabled();

            await productDetails.increaseQuantity();

            await expect(productDetails.quantityInput).toHaveValue('2');
            await expect(productDetails.decreaseQuantityButton).toBeEnabled();

            await productDetails.decreaseQuantity();

            await expect(productDetails.quantityInput).toHaveValue('1');
            await expect(productDetails.decreaseQuantityButton).toBeDisabled();
        });


        test('Quantity above 1 should show the line total', async ({
            productDetails,
        }) => {
            await expect(productDetails.quantityTotal).not.toBeVisible();

            await productDetails.setQuantity(4);

            await expect(productDetails.quantityTotal).toHaveText(
                `Total: ${formatPrice(product.price * 4)} (4 × ${formatPrice(product.price)})`,
            );
        });


        test('Typed quantities should be kept within 1 and the maximum', async ({
            productDetails,
        }) => {
            const cases: [string, string][] = [
                ['0', '1'],
                ['-3', '1'],
                ['2.5', '2'],
                [String(product.maxQuantity * 2), String(product.maxQuantity)],
            ];

            for (const [typed, expected] of cases) {
                await productDetails.setQuantity(typed);

                await expect(productDetails.quantityInput, `typed ${typed}`).toHaveValue(expected);
            }

            await expect(productDetails.increaseQuantityButton).toBeDisabled();
        });

    });


    test.describe('Add to cart', () => {

        test('User should be able to add product to cart', async ({
            productDetails,
        }) => {
            const productPrice = await productDetails.getProductPrice();

            await productDetails.addToCart();

            await productDetails.verifyCartCount(1);

            expect(await productDetails.getMiniCartSubtotal()).toBe(productPrice);
        });


        test('Adding a quantity should add that many items', async ({
            productDetails,
        }) => {
            await productDetails.setQuantity(3);

            await productDetails.addToCart();

            await productDetails.verifyCartCount(3);
            await expect(productDetails.miniCartQuantity).toHaveValue('3');

            await expect
                .poll(() => productDetails.getMiniCartSubtotal())
                .toBe(product.price * 3);

            // The chosen quantity stays on the page after adding
            await expect(productDetails.quantityInput).toHaveValue('3');
        });


        test('Adding the same product twice should merge into one cart line', async ({
            productDetails,
        }) => {
            await productDetails.addToCart();
            await productDetails.verifyCartCount(1);
            await productDetails.closeMiniCart();

            await productDetails.addToCart();

            await productDetails.verifyCartCount(2);
            await expect(productDetails.miniCartQuantity).toHaveCount(1);
            await expect(productDetails.miniCartQuantity).toHaveValue('2');
        });


        test('Mini cart should calculate correct subtotal when quantity is changed', async ({
            productDetails,
        }) => {
            const productPrice = await productDetails.getProductPrice();

            await productDetails.addToCart();

            await expect(productDetails.miniCartQuantity).toBeEnabled();

            await productDetails.setMiniCartQuantity(2);

            await expect(productDetails.miniCartQuantity).toHaveValue('2');

            await expect
                .poll(() => productDetails.getMiniCartSubtotal())
                .toBe(productPrice * 2);
        });


        test('Header cart button should reopen the mini cart and Remove should empty it', async ({
            productDetails,
        }) => {
            await productDetails.addToCart();
            await productDetails.closeMiniCart();

            await productDetails.openMiniCart();

            await productDetails.miniCart.getByRole('button', { name: 'Remove', exact: true }).click();

            await expect(productDetails.miniCartEmptyMessage).toBeVisible();
            await productDetails.verifyCartCount(0);
        });

    });


    test.describe('Compare and wish list', () => {

        test('Add to Compare should toggle with a notification each way', async ({
            productDetails,
        }) => {
            await expect(productDetails.compareButton).toHaveAccessibleName('Add to Compare');

            await productDetails.compareButton.click();

            await expect(productDetails.compareButton).toHaveAccessibleName('Added to Compare');
            await expect(productDetails.compareButton).toHaveAttribute('aria-pressed', 'true');
            await expect(productDetails.notification('Added to Compare.')).toBeVisible();
            await expect(
                productDetails.notification('Added to Compare.').locator('..').getByRole('link', { name: 'View Compare' }),
            ).toHaveAttribute('href', '/compare');

            await productDetails.compareButton.click();

            await expect(productDetails.compareButton).toHaveAccessibleName('Add to Compare');
            await expect(productDetails.notification('Removed from Compare.')).toBeVisible();
        });


        test('Guest user should be redirected to login when adding product to wishlist', async ({
            productDetails,
            page,
        }) => {
            await productDetails.addToWishList();

            await expect(page).toHaveURL(/login/);
        });


        test('Guest moving a cart item to the wish list should be redirected to login', async ({
            productDetails,
            page,
        }) => {
            await productDetails.addToCart();

            await productDetails.miniCart.getByRole('button', { name: 'Move to Wish List' }).click();

            await expect(page).toHaveURL(/login/);
        });

    });


    test.describe('Known issues', () => {

        test('BUG: review star ratings should expose which rating is selected', async ({
            productDetails,
        }) => {
            test.fail(true, 'Star buttons have no aria-pressed / aria-checked, so screen readers cannot tell the rating');

            await productDetails.openInfoTab(/^Reviews/);

            const fourStars = productDetails.reviewRating('Quality', 4);

            await fourStars.click();

            await expect(fourStars).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 });
        });


        test('BUG: first empty review submit from the Reviews tab should show the rating message', async ({
            productDetails,
        }) => {
            test.fail(true, 'Opened via the tab, the rating message only appears on the second submit');

            await productDetails.openInfoTab(/^Reviews/);

            await productDetails.submitReviewButton.click();

            await expect(productDetails.reviewRequiredErrors).toHaveCount(3);
            await expect(productDetails.reviewRatingError).toBeVisible({ timeout: 3_000 });
        });


        test('BUG: data sheet links in the Description tab should use https', async ({
            productDetails,
        }) => {
            test.fail(true, 'The Description tab links to the data sheets over http:// (the Documents section uses https://)');

            const description = productDetails.infoTabPanel('Description');

            for (const name of ['Technical Data Sheet', 'Safety Data Sheet']) {
                await expect(description.getByRole('link', { name })).toHaveAttribute('href', /^https:/, { timeout: 3_000 });
            }
        });

    });

});
