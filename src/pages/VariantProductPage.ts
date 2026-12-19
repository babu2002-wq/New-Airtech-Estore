import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';
import { escapeRegExp, HeaderComponent } from './components/HeaderComponent';
import { MiniCartComponent } from './components/MiniCartComponent';
import { OptionGroup, optionGroups, VariantSelection } from '../data/variantData';

const UNAVAILABLE_SUFFIX = ' — not available in this combination';

/**
 * Product page for a configurable product (options such as Color / Diameter / Net Weight).
 * Selections are mirrored in the URL hash, which also deep-links them.
 */
export class VariantProductPage extends BasePage {

    readonly header: HeaderComponent;
    readonly miniCart: MiniCartComponent;

    readonly main: Locator;
    readonly productName: Locator;
    readonly price: Locator;
    readonly quantityTotal: Locator;
    readonly sku: Locator;
    readonly stockStatus: Locator;

    /** Disabled "Select <option>" until every option is chosen, then "Add to Cart". */
    readonly cartButton: Locator;
    readonly quantityInput: Locator;
    readonly increaseQuantityButton: Locator;
    readonly decreaseQuantityButton: Locator;
    readonly addToWishListButton: Locator;
    readonly wishListButton: Locator;
    readonly compareButton: Locator;

    readonly mainImageButton: Locator;
    readonly imageThumbnails: Locator;
    readonly closeZoomButton: Locator;

    readonly infoTabs: Locator;

    constructor(page: Page) {
        super(page);

        this.header = new HeaderComponent(page);
        this.miniCart = new MiniCartComponent(page);

        this.main = page.getByRole('main');
        this.productName = this.main.getByRole('heading', { level: 1 });

        // Single price ("$64.20") or a range ("from$23.04– $123.01")
        this.price = this.main.getByText(/^(from)?\$[\d,]+\.\d{2}(–\s?\$[\d,]+\.\d{2})?$/).first();
        this.quantityTotal = this.main.getByText(/^Total /);
        // Now "SKU <value>" (no colon) with the value in a nested <b>
        this.sku = this.main.getByText(/^SKU\s/);
        this.stockStatus = this.main.getByText(/^(In stock|Out of stock)$/i);

        // "Select color" / "Select diameter" / "Select net weight" (lower case), then "Add to cart"
        this.cartButton = this.main.getByRole('button', { name: /^(Select .+|Add to cart)$/ });
        // Plain text input (type="text"), not a native number spinbutton
        this.quantityInput = this.main.getByRole('textbox', { name: 'Quantity', exact: true });
        this.increaseQuantityButton = this.main.getByRole('button', { name: 'Increase quantity' });
        this.decreaseQuantityButton = this.main.getByRole('button', { name: 'Decrease quantity' });
        this.addToWishListButton = this.main.getByRole('button', { name: 'Add to Wish List' });
        // "Add to Wish List", or "Saved to Wish List" (disabled) once the product is saved
        this.wishListButton = this.main.getByRole('button', { name: /^(Add to|Saved to) Wish List$/ });
        this.compareButton = this.main.getByRole('button', { name: /^Add(ed)? to Compare$/ });

        this.mainImageButton = this.main.getByRole('button', { name: /^Zoom in on/ });
        // <button role="listitem">, not an implicit "button" role.
        this.imageThumbnails = this.main.getByRole('listitem', { name: /^Show image \d+$/ });
        this.closeZoomButton = page.getByRole('button', { name: 'Close zoomed image' });

        this.infoTabs = this.main.getByRole('tablist', { name: 'Product information' }).getByRole('tab');
    }

    async gotoProduct(path: string, hash = ''): Promise<void> {
        // A hash-only change does not reload the page, so always start clean
        await this.page.goto('about:blank');
        await this.page.goto(path + hash);

        await this.waitForOptions();
    }

    async waitForOptions(): Promise<void> {
        await expect(this.optionGroup('Color')).toBeVisible();
        await expect(this.cartButton).toBeVisible();
    }

    /**
     * For a logged-in customer the wish-list button first renders as "Add to Wish List"
     * and switches to "Saved to Wish List" about 2s later, once the wish list has loaded.
     */
    async waitForWishListState(): Promise<void> {
        await this.page.waitForLoadState('networkidle');
    }

    // ---------- Options ----------

    optionGroup(group: OptionGroup): Locator {
        return this.main.getByRole('radiogroup', { name: group });
    }

    /** Matches the option whether or not it is flagged as unavailable. */
    option(group: OptionGroup, value: string): Locator {
        return this.optionGroup(group).getByRole('radio', {
            name: new RegExp(`^${escapeRegExp(value)}(${escapeRegExp(UNAVAILABLE_SUFFIX)})?$`),
        });
    }

    /** Group label such as "Color: Black" or "Diameter: Choose a diameter". */
    optionGroupLabel(group: OptionGroup): Locator {
        return this.main.getByRole('group', { name: new RegExp(`^${escapeRegExp(group)}:`) });
    }

    async getOptionNames(group: OptionGroup): Promise<string[]> {
        const snapshot = await this.optionGroup(group).ariaSnapshot();

        return [...snapshot.matchAll(/- radio "(.+?)"/g)].map((match) => match[1]);
    }

    async getAvailableOptions(group: OptionGroup): Promise<string[]> {
        return (await this.getOptionNames(group)).filter((name) => !name.endsWith(UNAVAILABLE_SUFFIX));
    }

    async getUnavailableOptions(group: OptionGroup): Promise<string[]> {
        return (await this.getOptionNames(group))
            .filter((name) => name.endsWith(UNAVAILABLE_SUFFIX))
            .map((name) => name.replace(UNAVAILABLE_SUFFIX, ''));
    }

    async getSelectedOption(group: OptionGroup): Promise<string | null> {
        const checked = this.optionGroup(group).getByRole('radio', { checked: true });

        if (await checked.count() === 0) {
            return null;
        }

        return (await checked.getAttribute('aria-label'))?.replace(UNAVAILABLE_SUFFIX, '') ?? null;
    }

    async getSelection(): Promise<Partial<VariantSelection>> {
        const selection: Partial<VariantSelection> = {};

        for (const group of optionGroups) {
            const value = await this.getSelectedOption(group);

            if (value) {
                selection[group] = value;
            }
        }

        return selection;
    }

    async selectOption(group: OptionGroup, value: string): Promise<void> {
        await this.option(group, value).click();

        await expect(this.option(group, value)).toHaveAttribute('aria-checked', 'true');
    }

    /**
     * Selects a full variant. Picking an option that conflicts with the current
     * selection clears the other options, so re-apply until all are selected.
     */
    async selectVariant(selection: VariantSelection): Promise<void> {
        await expect(async () => {
            for (const group of optionGroups) {
                if (await this.getSelectedOption(group) !== selection[group]) {
                    await this.option(group, selection[group]).click();
                }
            }

            expect(await this.getSelection()).toEqual(selection);
        }).toPass({ timeout: 15_000 });

        await expect(this.cartButton).toHaveText('Add to cart');
    }

    // ---------- Price / SKU ----------

    async getPriceRange(): Promise<{ min: number; max: number }> {
        const text = (await this.price.textContent()) ?? '';
        const amounts = [...text.matchAll(/[\d,]+\.\d{2}/g)].map((m) => Number(m[0].replace(/,/g, '')));
        const [min, max = min] = amounts;

        return { min, max };
    }

    async getPrice(): Promise<number> {
        const { min, max } = await this.getPriceRange();

        if (min !== max) {
            throw new Error(`Expected a single price but found a range: ${min}–${max}`);
        }

        return min;
    }

    async getSku(): Promise<string> {
        return (await this.sku.textContent())?.replace(/^SKU\s*/, '').trim() ?? '';
    }

    /** The main image's label ends with the chosen options, e.g. "… - 2.85mm, 750g, Black". */
    async getMainImageLabel(): Promise<string> {
        return (await this.mainImageButton.getAttribute('aria-label')) ?? '';
    }

    // ---------- Quantity / cart ----------

    async setQuantity(quantity: number): Promise<void> {
        await this.quantityInput.fill(String(quantity));
        await this.quantityInput.blur();
    }

    async addToCart(): Promise<void> {
        await expect(this.cartButton).toHaveText('Add to cart');

        await this.cartButton.click();

        await this.miniCart.verifyOpen();
    }

    async addVariantToCart(selection: VariantSelection, quantity = 1): Promise<void> {
        await this.selectVariant(selection);

        if (quantity > 1) {
            await this.setQuantity(quantity);
            await expect(this.quantityInput).toHaveValue(String(quantity));
        }

        await this.addToCart();
    }

    // ---------- Gallery / tabs ----------

    async openZoom(): Promise<void> {
        await this.mainImageButton.click();

        await expect(this.closeZoomButton).toBeVisible();
    }

    infoTab(name: string | RegExp): Locator {
        return this.main.getByRole('tablist', { name: 'Product information' }).getByRole('tab', { name });
    }
}
