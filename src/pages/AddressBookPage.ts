import { expect, Locator, Page } from '@playwright/test';
import { BasePage } from './BasePage';

export type AddressFormData = {
    firstName: string;
    lastName: string;
    company?: string;
    street1: string;
    street2?: string;
    city: string;
    countryCode: string;
    /** Dropdown label for countries with a region list, free text otherwise. */
    region: string;
    postcode: string;
    telephone: string;
};

/**
 * "New Address" / "Edit Address" dialog.
 * Field ids are address-new-* for a new address and address-<id>-* when editing.
 */
export class AddressFormDialog {

    readonly dialog: Locator;
    readonly heading: Locator;
    readonly firstNameInput: Locator;
    readonly lastNameInput: Locator;
    readonly companyInput: Locator;
    readonly street1Input: Locator;
    readonly street2Input: Locator;
    readonly cityInput: Locator;
    readonly countrySelect: Locator;
    /** A <select> for countries with a region list, an optional text box otherwise. */
    readonly regionField: Locator;
    readonly postcodeInput: Locator;
    readonly telephoneInput: Locator;
    readonly saveButton: Locator;
    readonly cancelButton: Locator;

    readonly requiredErrors: Locator;
    readonly stateRequiredError: Locator;
    readonly phoneError: Locator;
    readonly postcodeNotice: Locator;

    constructor(page: Page, name: 'New Address' | 'Edit Address') {
        this.dialog = page.getByRole('dialog', { name });
        this.heading = this.dialog.getByRole('heading', { name });

        this.firstNameInput = this.dialog.getByRole('textbox', { name: 'First name' });
        this.lastNameInput = this.dialog.getByRole('textbox', { name: 'Last name' });
        this.companyInput = this.dialog.getByRole('textbox', { name: 'Company (optional)' });
        this.street1Input = this.dialog.getByRole('textbox', { name: 'Street address', exact: true });
        this.street2Input = this.dialog.getByRole('textbox', { name: 'Street address 2 (optional)' });
        this.cityInput = this.dialog.getByRole('textbox', { name: 'City' });
        // The country and region selects have no accessible name
        this.countrySelect = this.dialog.locator('select[id$="-country"]');
        this.regionField = this.dialog.locator('[id$="-region"]');
        this.postcodeInput = this.dialog.getByRole('textbox', { name: 'Zip/Postal code' });
        this.telephoneInput = this.dialog.getByRole('textbox', { name: 'Phone number' });

        this.saveButton = this.dialog.getByRole('button', { name: /^Save/ });
        this.cancelButton = this.dialog.getByRole('button', { name: 'Cancel' });

        this.requiredErrors = this.dialog.getByText('This field is required.', { exact: true });
        this.stateRequiredError = this.dialog.getByText('State field is required', { exact: true });
        this.phoneError = this.dialog.getByText('Please enter a valid phone number for the selected country.');
        this.postcodeNotice = this.dialog.getByText(/Provided Zip\/Postal Code seems to be invalid/);
    }

    async verifyOpen(): Promise<void> {
        await expect(this.dialog).toBeVisible();
        await expect(this.dialog).toHaveAttribute('aria-modal', 'true');
    }

    /** Whether the region is a dropdown (required) or a free-text box (optional). */
    async getRegionFieldType(): Promise<'select' | 'text'> {
        const tag = await this.regionField.evaluate((element) => element.tagName);

        return tag === 'SELECT' ? 'select' : 'text';
    }

    async selectCountry(countryCode: string): Promise<void> {
        await this.countrySelect.selectOption(countryCode);
    }

    async fill(address: AddressFormData): Promise<void> {
        await this.firstNameInput.fill(address.firstName);
        await this.lastNameInput.fill(address.lastName);
        await this.companyInput.fill(address.company ?? '');
        await this.street1Input.fill(address.street1);
        await this.street2Input.fill(address.street2 ?? '');
        await this.cityInput.fill(address.city);

        // The region turns into a dropdown once a country with regions is chosen
        await this.selectCountry(address.countryCode);
        await expect(this.regionField).toBeVisible();

        if (await this.getRegionFieldType() === 'select') {
            await this.regionField.selectOption({ label: address.region });
        } else {
            await this.regionField.fill(address.region);
        }

        await this.postcodeInput.fill(address.postcode);
        await this.telephoneInput.fill(address.telephone);
    }

    async save(): Promise<void> {
        await this.saveButton.click();
    }

    async cancel(): Promise<void> {
        await this.cancelButton.click();

        await expect(this.dialog).not.toBeVisible();
    }
}

export class AddressBookPage extends BasePage {

    protected url = '/account/addresses';

    readonly main: Locator;
    readonly heading: Locator;
    readonly savedCountText: Locator;
    readonly addNewAddressButton: Locator;
    readonly backToAccountLink: Locator;

    readonly newAddressForm: AddressFormDialog;
    readonly editAddressForm: AddressFormDialog;

    constructor(page: Page) {
        super(page);

        this.main = page.getByRole('main');
        this.heading = this.main.getByRole('heading', { name: 'Address Book', level: 1 });
        this.savedCountText = this.main.getByText(/^\d+ saved address(es)?$/);
        this.addNewAddressButton = this.main.getByRole('button', { name: 'Add New Address' });
        this.backToAccountLink = this.main.getByRole('link', { name: 'Back to Account' });

        this.newAddressForm = new AddressFormDialog(page, 'New Address');
        this.editAddressForm = new AddressFormDialog(page, 'Edit Address');
    }

    async gotoAddressBook(): Promise<void> {
        await this.page.goto(this.url);

        await expect(this.heading).toBeVisible();
        await expect(this.savedCountText).toBeVisible();
    }

    async getSavedCount(): Promise<number> {
        return Number((await this.savedCountText.textContent())?.match(/\d+/)?.[0]);
    }

    // ---------- Address cards ----------

    /** Address card identified by any exact line on it, e.g. the street or the name. */
    addressCard(text: string): Locator {
        return this.main
            .locator('div')
            .filter({ has: this.page.getByText(text, { exact: true }) })
            .filter({ has: this.page.getByRole('button', { name: 'Edit', exact: true }) })
            .last();
    }

    defaultShippingCheckbox(cardText: string): Locator {
        return this.addressCard(cardText).getByRole('checkbox', { name: 'Default Shipping Address' });
    }

    defaultBillingCheckbox(cardText: string): Locator {
        return this.addressCard(cardText).getByRole('checkbox', { name: 'Default Billing Address' });
    }

    /** Text of the card whose default-shipping box is ticked. */
    async getDefaultShippingCardText(): Promise<string> {
        const card = this.main
            .locator('div')
            .filter({ has: this.page.getByRole('checkbox', { name: 'Default Shipping Address', checked: true }) })
            .filter({ has: this.page.getByRole('button', { name: 'Edit', exact: true }) })
            .last();

        return (await card.innerText()).trim();
    }

    /**
     * The checkbox input is visually hidden behind a styled box, so click its label
     * like a user would. The new default becomes checked and locked.
     */
    async setDefaultShipping(cardText: string): Promise<void> {
        await this.addressCard(cardText).getByText('Default Shipping Address', { exact: true }).click();

        await expect(this.defaultShippingCheckbox(cardText)).toBeChecked({ timeout: 15_000 });
        await expect(this.defaultShippingCheckbox(cardText)).toBeDisabled();
    }

    // ---------- Add / edit / delete ----------

    async openNewAddressForm(): Promise<void> {
        await this.addNewAddressButton.click();

        await this.newAddressForm.verifyOpen();
    }

    /**
     * The country is filled in 0.5-2s after the dialog opens (the region before it),
     * so wait for it; saving earlier would send the address without a country.
     */
    async openEditAddressForm(cardText: string): Promise<void> {
        await this.addressCard(cardText).getByRole('button', { name: 'Edit', exact: true }).click();

        await this.editAddressForm.verifyOpen();
        await expect(this.editAddressForm.countrySelect).not.toHaveValue('', { timeout: 10_000 });
    }

    deleteConfirmation(cardText: string): Locator {
        return this.addressCard(cardText).getByText('Delete this address?');
    }

    async startDelete(cardText: string): Promise<void> {
        await this.addressCard(cardText).getByRole('button', { name: 'Delete', exact: true }).click();

        await expect(this.main.getByText('Delete this address?')).toBeVisible();
    }

    async cancelDelete(): Promise<void> {
        await this.main.getByRole('button', { name: 'Cancel', exact: true }).click();

        await expect(this.main.getByText('Delete this address?')).toHaveCount(0);
    }

    async deleteAddress(cardText: string): Promise<void> {
        const lines = this.main.getByText(cardText, { exact: true });
        const before = await lines.count();

        await this.startDelete(cardText);

        await this.main.getByRole('button', { name: 'Yes, delete' }).click();

        await expect(lines).toHaveCount(before - 1, { timeout: 15_000 });
    }

    /** Test cleanup: deletes every card containing the text, leaving other addresses alone. */
    async deleteAllWith(cardText: string): Promise<void> {
        await this.gotoAddressBook();

        while (await this.main.getByText(cardText, { exact: true }).count() > 0) {
            await this.deleteAddress(cardText);
        }
    }
}
