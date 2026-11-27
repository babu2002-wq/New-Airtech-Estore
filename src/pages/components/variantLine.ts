import { Locator, Page } from '@playwright/test';
import { VariantSelection } from '../../data/variantData';

/**
 * A cart line for a specific variant inside `container` (mini cart, cart page, order summary).
 *
 * Every line of the same product shares the product name and generic control
 * labels ("Remove", "quantity of <product>"), so a line can only be told apart
 * by its option text ("Color: Black", "Diameter: 2.85mm", …).
 */
export function variantLine(
    page: Page,
    container: Locator,
    productName: string,
    selection: VariantSelection,
): Locator {
    let line = container
        .locator('div')
        .filter({ has: page.getByText(productName, { exact: true }) })
        .filter({ has: page.getByRole('spinbutton') });

    for (const [group, value] of Object.entries(selection)) {
        line = line.filter({ hasText: `${group}: ${value}` });
    }

    // Ancestors also match, so the last match in document order is the line's text
    // column; its parent row also holds the line price
    return line.last().locator('..');
}
