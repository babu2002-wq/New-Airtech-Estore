import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './BasePage';

const PRICE = /^\$[\d,]+\.\d{2}$/;

export class ProductDetailsPage extends BasePage {

    protected url = '';

    readonly main: Locator;

    // Product information
    readonly breadcrumb: Locator;
    readonly productName: Locator;
    readonly familyName: Locator;
    readonly productPrice: Locator;
    readonly unitOfMeasure: Locator;
    readonly sku: Locator;
    readonly stockStatus: Locator;
    readonly reviewsLink: Locator;

    // Quantity and actions
    readonly quantityInput: Locator;
    readonly quantityTotal: Locator;
    readonly increaseQuantityButton: Locator;
    readonly decreaseQuantityButton: Locator;
    readonly addToCartButton: Locator;
    readonly addToWishListButton: Locator;
    readonly addToCompareButton: Locator;
    readonly compareButton: Locator;
    readonly expertSupportLink: Locator;
    readonly requestQuoteLink: Locator;

    // Gallery
    readonly mainImageButton: Locator;
    readonly previousImageButton: Locator;
    readonly nextImageButton: Locator;
    readonly galleryThumbnails: Locator;
    readonly playVideoButton: Locator;
    readonly videoPlayer: Locator;
    readonly closeZoomButton: Locator;

    // Specifications and documents
    readonly atAGlance: Locator;
    readonly documents: Locator;

    // Tabs and reviews
    readonly infoTabs: Locator;
    readonly reviewNicknameInput: Locator;
    readonly reviewSummaryInput: Locator;
    readonly reviewTextInput: Locator;
    readonly submitReviewButton: Locator;
    readonly reviewRatingError: Locator;
    readonly reviewRequiredErrors: Locator;

    // Header / mini cart
    readonly cartButton: Locator;
    readonly miniCart: Locator;
    readonly miniCartQuantity: Locator;
    readonly miniCartSubtotal: Locator;
    readonly closeCartButton: Locator;
    readonly viewCartLink: Locator;
    readonly miniCartEmptyMessage: Locator;


    constructor(page: Page) {
        super(page);

        this.main = page.getByRole('main');

        // Product information
        this.breadcrumb = this.main.getByRole('navigation').first();
        this.productName = this.main.getByRole('heading', { level: 1 });
        this.familyName = this.productName.locator('xpath=preceding-sibling::p[1]');
        this.productPrice = this.main.getByText(PRICE).first();
        this.unitOfMeasure = this.main.getByText(/^per /);
        this.sku = this.main.getByText(/^SKU:/);
        this.stockStatus = this.main.getByText(/^(In stock|Out of stock)$/i);
        this.reviewsLink = this.main.getByRole('link', { name: /No reviews yet|reviews?/i }).first();

        // Quantity and actions
        this.quantityInput = this.main.getByRole('spinbutton', { name: 'quantity' });
        this.quantityTotal = this.main.getByText(/^Total: \$/);

        this.increaseQuantityButton = this.main.getByRole('button', {
            name: 'Increase quantity',
        });

        this.decreaseQuantityButton = this.main.getByRole('button', {
            name: 'Decrease quantity',
        });

        this.addToCartButton = this.main.getByRole('button', {
            name: 'Add to cart',
            exact: true,
        });

        this.addToWishListButton = this.main.getByRole('button', {
            name: 'Add to Wish List',
        });

        this.addToCompareButton = this.main.getByRole('button', {
            name: 'Add to Compare',
        });

        // "Add to Compare" or "Added to Compare"
        this.compareButton = this.main.getByRole('button', { name: /^Add(ed)? to Compare$/ });

        this.expertSupportLink = this.main.getByRole('link', { name: 'Expert support' });
        this.requestQuoteLink = this.main.getByRole('link', { name: 'Request a quote' });

        // Gallery
        this.mainImageButton = this.main.getByRole('button', { name: /^Zoom in on/ });
        this.previousImageButton = this.main.getByRole('button', { name: 'Previous image' });
        this.nextImageButton = this.main.getByRole('button', { name: 'Next image' });
        this.galleryThumbnails = this.main.getByRole('button', { name: /^Show (image|video) \d+$/ });
        this.playVideoButton = this.main.getByRole('button', { name: /^Play video/ });
        this.videoPlayer = this.main.locator('iframe[src*="youtube"]');
        this.closeZoomButton = page.getByRole('button', { name: 'Close zoomed image' });

        // Specifications and documents
        this.atAGlance = this.main.getByRole('region', { name: 'Specifications at a glance' });
        this.documents = this.main.getByRole('region', { name: 'Downloads' });

        // Tabs and reviews
        this.infoTabs = this.main.getByRole('tablist', { name: 'Product information' }).getByRole('tab');

        const reviews = this.main.getByRole('tabpanel', { name: /^Reviews/ });

        this.reviewNicknameInput = reviews.getByRole('textbox', { name: 'Nickname' });
        this.reviewSummaryInput = reviews.getByRole('textbox', { name: 'Review Summary' });
        this.reviewTextInput = reviews.getByRole('textbox', { name: 'Your Review' });
        this.submitReviewButton = reviews.getByRole('button', { name: 'Submit Review' });
        this.reviewRatingError = reviews.getByText('Please select a rating for each field above.');
        this.reviewRequiredErrors = reviews.getByText('This field is required.');

        // Header / mini cart ("Cart" alone would also match "Close cart"). Most pages
        // show "Cart (N items)" but /login still uses the older "Cart, N items". Not
        // scoped to role=banner: the header's <header> tag is nested inside a <nav> on
        // most pages, which (per ARIA spec) strips its implicit banner landmark role.
        this.cartButton = page.getByRole('button', {
            name: /^Cart,? \(?\d+ items?\)?$/,
        });

        this.miniCart = page.getByRole('dialog').filter({
            has: page.getByRole('heading', { name: 'Shopping Cart' }),
        });

        this.miniCartQuantity = this.miniCart.getByRole('spinbutton');

        this.miniCartSubtotal = this.miniCart.getByText(PRICE, { exact: true }).last();

        this.closeCartButton = this.miniCart.getByRole('button', {
            name: 'Close cart',
        });

        this.viewCartLink = this.miniCart.getByRole('link', {
            name: 'View Cart',
            exact: true,
        });

        // Shown as "Ohhh… Your cart is empty" (same copy as the full cart page)
        this.miniCartEmptyMessage = this.miniCart.getByText('Your cart is empty');
    }

    async gotoProduct(productSlug: string): Promise<void> {
        await this.page.goto(`/product/${productSlug}`);

        await expect(this.productName).toBeVisible();
    }

    private parsePrice(text: string | null): number {
        return Number(text?.replace(/[$,]/g, '').trim());
    }

    async getProductName(): Promise<string> {
        return (await this.productName.textContent())?.trim() ?? '';
    }

    async getProductPrice(): Promise<number> {
        return this.parsePrice(await this.productPrice.textContent());
    }

    // ---------- Quantity ----------

    async increaseQuantity(): Promise<void> {
        await this.increaseQuantityButton.click();
    }

    async decreaseQuantity(): Promise<void> {
        await this.decreaseQuantityButton.click();
    }

    /** Types a quantity and leaves the field so the page normalises it. */
    async setQuantity(quantity: number | string): Promise<void> {
        await this.quantityInput.fill(String(quantity));
        await this.quantityInput.blur();
    }

    // ---------- Actions ----------

    async addToCart(): Promise<void> {
        // A fresh page may not show a count badge at all yet (e.g. a genuinely empty
        // cart), so this must fail fast rather than hang on the usual default timeout.
        const cartCountBefore = await this.getCartCount(3_000).catch(() => 0);

        await this.addToCartButton.click();

        // The drawer is only slid off-screen when closed, so check the viewport
        await expect(this.viewCartLink).toBeInViewport({ timeout: 15_000 });

        // The header badge confirms via a separate, slightly slower request than the drawer.
        await expect.poll(() => this.getCartCount(), { timeout: 20_000 }).not.toBe(cartCountBefore);
    }

    async addToWishList(): Promise<void> {
        await this.addToWishListButton.click();
    }

    async addToCompare(): Promise<void> {
        await this.addToCompareButton.click();
    }

    notification(text: string | RegExp): Locator {
        return this.page.getByText(text).last();
    }

    async getCartCount(timeout = 30_000): Promise<number> {
        const label = await this.cartButton.getAttribute('aria-label', { timeout });

        return Number(label?.match(/\d+/)?.[0]);
    }

    async verifyCartCount(count: number): Promise<void> {
        await expect(this.cartButton).toHaveAccessibleName(
            new RegExp(`^Cart,? \\(?${count} items?\\)?$`),
            { timeout: 15_000 },
        );
    }

    // ---------- Gallery ----------

    /** Label of the image on the main stage, e.g. "Zoom in on 65R120_02". */
    async getMainImageLabel(): Promise<string> {
        return (await this.mainImageButton.getAttribute('aria-label')) ?? '';
    }

    thumbnail(name: string): Locator {
        return this.main.getByRole('button', { name, exact: true });
    }

    async openZoom(): Promise<void> {
        await this.mainImageButton.click();

        await expect(this.closeZoomButton).toBeVisible();
    }

    // ---------- Tabs ----------

    infoTab(name: string | RegExp): Locator {
        return this.main.getByRole('tablist', { name: 'Product information' }).getByRole('tab', { name });
    }

    infoTabPanel(name: string | RegExp): Locator {
        return this.main.getByRole('tabpanel', { name });
    }

    async openInfoTab(name: string | RegExp): Promise<void> {
        await this.infoTab(name).click();

        await expect(this.infoTab(name)).toHaveAttribute('aria-selected', 'true');
    }

    /** Value shown for a term in a definition list (e.g. "Sold by" → "Each"). */
    definition(container: Locator, term: string): Locator {
        return container
            .getByRole('term')
            .filter({ hasText: new RegExp(`^${term}$`) })
            .locator('xpath=following-sibling::*[1]');
    }

    reviewRating(aspect: 'Quality' | 'Price' | 'Value', stars: number): Locator {
        return this.infoTabPanel(/^Reviews/).getByRole('button', { name: `${aspect}: ${stars} star` });
    }

    // ---------- Mini cart ----------

    async getMiniCartSubtotal(): Promise<number> {
        return this.parsePrice(await this.miniCartSubtotal.textContent());
    }

    async setMiniCartQuantity(quantity: number): Promise<void> {
        await this.miniCartQuantity.fill(quantity.toString());
        await this.miniCartQuantity.press('Enter');
    }

    async openMiniCart(): Promise<void> {
        await this.cartButton.click();

        await expect(this.closeCartButton).toBeInViewport();
    }

    async closeMiniCart(): Promise<void> {
        await this.closeCartButton.click();

        await expect(this.miniCart).not.toBeInViewport();
    }

    async clearCart(): Promise<void> {
        await this.openMiniCart();

        const removeButtons = this.miniCart.getByRole('button', {
            name: 'Remove',
            exact: true,
        });

        while (await removeButtons.count() > 0) {
            const before = await removeButtons.count();

            await removeButtons.first().click();

            await expect(removeButtons).toHaveCount(before - 1);
        }
    }

    async viewCart(): Promise<void> {
        await this.viewCartLink.click();
    }
}
