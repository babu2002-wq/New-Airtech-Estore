import { Locator, Page } from '@playwright/test';
import { VariantSelection } from '../../data/variantData';

/**
 * A cart line for a specific variant inside `container` (mini cart, cart page, order summary).
 *
 * Every line of the same product shares the product name and generic control
 * labels ("Remove", "quantity of <product>"), so a line can only be told apart
 * by its option text — shown unlabelled as "Black · 2.85mm · 750g" (no
 * "Color:"/"Diameter:"/"Net Weight:" prefixes).
 */
export function variantLine(
    page: Page,
    container: Locator,
    productName: string,
    selection: VariantSelection,
): Locator {
    // Scoped via the quantity spinbutton's aria-label (shared by every variant line
    // of this product), since the line's own wrapper is a CSS grid with sibling
    // (not nested) name/options/price blocks.
    let line = container.getByRole('listitem').filter({
        has: page.getByRole('spinbutton', { name: `quantity of ${productName}` }),
    });

    for (const value of Object.values(selection)) {
        line = line.filter({ hasText: value });
    }

    return line;
}
