import { test, expect } from '../../src/fixtures/merge.fixture';
import {
  existingAddresses,
  invalidPhone,
  invalidUsPostcode,
  newUsAddress,
  regionFieldByCountry,
  requiredFieldErrorCount,
  testAddressStreet,
  validUsPhoneFormats,
} from '../../src/data/addressData';

test.describe('Address Book (logged in)', () => {

  test.beforeEach(async ({ addressBookPage }) => {
    await addressBookPage.gotoAddressBook();
  });

  // Only addresses with the test street are ever deleted
  test.afterEach(async ({ addressBookPage }) => {
    await addressBookPage.deleteAllWith(testAddressStreet);
  });


  test.describe('Address list', () => {

    test('Saved addresses should be listed with their actions and one default of each kind', async ({
      addressBookPage,
      page,
    }) => {
      const count = await addressBookPage.getSavedCount();

      const editButtons = addressBookPage.main.getByRole('button', { name: 'Edit', exact: true });
      const deleteButtons = addressBookPage.main.getByRole('button', { name: 'Delete', exact: true });

      await expect(editButtons).toHaveCount(count);
      await expect(deleteButtons).toHaveCount(count);
      await expect(addressBookPage.addNewAddressButton).toBeVisible();

      for (const name of ['Default Shipping Address', 'Default Billing Address']) {
        const checked = addressBookPage.main.getByRole('checkbox', { name, checked: true });

        await expect(checked, name).toHaveCount(1);
        // The current default cannot be un-ticked
        await expect(checked, name).toBeDisabled();
        await expect(page.getByRole('checkbox', { name })).toHaveCount(count);
      }
    });


    test('Account dashboard should link to the address book with the same count', async ({
      addressBookPage,
      page,
    }) => {
      const count = await addressBookPage.getSavedCount();

      await page.goto('/account');

      const dashboardLink = page.getByRole('main').getByRole('link', { name: `${count} Saved Addresses` });

      await expect(dashboardLink).toBeVisible();

      await dashboardLink.click();
      await expect(page).toHaveURL(/\/account\/addresses$/);

      await addressBookPage.backToAccountLink.click();
      await expect(page).toHaveURL(/\/account$/);
    });

  });


  test.describe('New address form', () => {

    test.beforeEach(async ({ addressBookPage }) => {
      await addressBookPage.openNewAddressForm();
    });


    test('Form should open empty with every field and US as the default country', async ({
      addressBookPage,
    }) => {
      const form = addressBookPage.newAddressForm;

      for (const field of [
        form.firstNameInput, form.lastNameInput, form.companyInput, form.street1Input,
        form.street2Input, form.cityInput, form.postcodeInput, form.telephoneInput,
      ]) {
        await expect(field).toBeVisible();
        await expect(field).toHaveValue('');
      }

      await expect(form.countrySelect).toHaveValue('US');
      expect(await form.getRegionFieldType()).toBe('select');
      await expect(form.saveButton).toBeEnabled();
    });


    test('Cancel and Escape should close the form without saving', async ({
      addressBookPage,
      page,
    }) => {
      const form = addressBookPage.newAddressForm;
      const countBefore = await addressBookPage.getSavedCount();

      await form.firstNameInput.fill('Not saved');
      await form.cancel();

      await addressBookPage.openNewAddressForm();
      await expect(form.firstNameInput).toHaveValue('');

      await page.keyboard.press('Escape');
      await expect(form.dialog).not.toBeVisible();

      expect(await addressBookPage.getSavedCount()).toBe(countBefore);
    });


    test('Saving an empty form should flag every required field', async ({
      addressBookPage,
    }) => {
      const form = addressBookPage.newAddressForm;
      const countBefore = await addressBookPage.getSavedCount();

      await form.save();

      await expect(form.requiredErrors).toHaveCount(requiredFieldErrorCount);
      await expect(form.stateRequiredError).toBeVisible();
      await expect(form.dialog).toBeVisible();

      expect(await addressBookPage.getSavedCount()).toBe(countBefore);
    });


    for (const [country, fieldType] of Object.entries(regionFieldByCountry)) {

      test(`State/Province should be a ${fieldType === 'select' ? 'required dropdown' : 'free-text field'} for ${country}`, async ({
        addressBookPage,
      }) => {
        const form = addressBookPage.newAddressForm;

        await form.selectCountry(country);

        await expect.poll(() => form.getRegionFieldType()).toBe(fieldType);

        if (fieldType === 'select') {
          await expect(form.regionField).toHaveAttribute('aria-required', 'true');
        } else {
          await expect(form.regionField).toHaveAttribute('placeholder', 'State/Province (optional)');
        }
      });

    }


    test('An invalid phone number should be rejected', async ({
      addressBookPage,
    }) => {
      const form = addressBookPage.newAddressForm;

      await form.fill({ ...newUsAddress, telephone: invalidPhone });
      await form.save();

      await expect(form.phoneError).toBeVisible();
      await expect(form.dialog).toBeVisible();
    });


    test('An invalid postcode should show the postcode notice', async ({
      addressBookPage,
    }) => {
      const form = addressBookPage.newAddressForm;

      await form.fill({ ...newUsAddress, postcode: invalidUsPostcode });
      await form.save();

      await expect(form.postcodeNotice).toBeVisible();
      await expect(form.postcodeNotice).toContainText('Example: 12345-6789; 12345');
    });

  });


  test.describe('Edit address form', () => {

    test('Edit should open pre-filled with the address and Cancel should change nothing', async ({
      addressBookPage,
    }) => {
      const street = existingAddresses.defaultShippingStreet;
      const cardBefore = await addressBookPage.addressCard(street).innerText();

      await addressBookPage.openEditAddressForm(street);

      const form = addressBookPage.editAddressForm;

      await expect(form.heading).toBeVisible();
      await expect(form.street1Input).toHaveValue(street);

      for (const field of [form.firstNameInput, form.lastNameInput, form.cityInput, form.postcodeInput]) {
        const value = await field.inputValue();

        expect(value).not.toBe('');
        expect(cardBefore).toContain(value);
      }

      await form.firstNameInput.fill('Changed but cancelled');
      await form.cancel();

      await expect.poll(() => addressBookPage.addressCard(street).innerText()).toBe(cardBefore);
    });


    test('Edit should pre-fill the country of a non-US address', async ({
      addressBookPage,
    }) => {
      // openEditAddressForm waits for the country, which loads 0.5-2s after the dialog opens
      await addressBookPage.openEditAddressForm(existingAddresses.otherStreet);

      await expect(addressBookPage.editAddressForm.countrySelect).toHaveValue(existingAddresses.otherStreetCountry);
      expect(await addressBookPage.editAddressForm.getRegionFieldType()).toBe('select');

      await addressBookPage.editAddressForm.cancel();
    });

  });


  test.describe('Delete and defaults', () => {

    test('Delete should ask for confirmation and Cancel should keep the address', async ({
      addressBookPage,
      page,
    }) => {
      const street = existingAddresses.defaultShippingStreet;
      const countBefore = await addressBookPage.getSavedCount();

      await addressBookPage.startDelete(street);

      await expect(addressBookPage.main.getByRole('button', { name: 'Yes, delete' })).toBeVisible();

      await addressBookPage.cancelDelete();

      await page.reload();
      await expect(addressBookPage.heading).toBeVisible();
      await expect(addressBookPage.addressCard(street)).toBeVisible();
      expect(await addressBookPage.getSavedCount()).toBe(countBefore);
    });


    test('Changing the default shipping address should persist', async ({
      addressBookPage,
      page,
    }) => {
      const original = existingAddresses.defaultShippingStreet;
      const other = existingAddresses.otherStreet;

      await expect(addressBookPage.defaultShippingCheckbox(original)).toBeChecked();

      try {
        await addressBookPage.setDefaultShipping(other);

        await expect(addressBookPage.defaultShippingCheckbox(original)).not.toBeChecked();

        await page.reload();
        await expect(addressBookPage.heading).toBeVisible();

        await expect(addressBookPage.defaultShippingCheckbox(other)).toBeChecked();
        await expect(addressBookPage.defaultShippingCheckbox(original)).not.toBeChecked();
      } finally {
        // Put the account back as it was
        await addressBookPage.gotoAddressBook();

        if (!(await addressBookPage.defaultShippingCheckbox(original).isChecked())) {
          await addressBookPage.setDefaultShipping(original);
        }
      }

      // The billing default is untouched
      await expect(addressBookPage.defaultBillingCheckbox(existingAddresses.defaultBillingStreet)).toBeChecked();
    });

  });


  test.describe('Known issues', () => {

    test('BUG: a valid new address should be saved', async ({
      addressBookPage,
    }) => {
      test.fail(true, 'Save Address does nothing with valid data: no request, no message, the dialog stays open');

      const countBefore = await addressBookPage.getSavedCount();

      await addressBookPage.openNewAddressForm();
      await addressBookPage.newAddressForm.fill(newUsAddress);
      await addressBookPage.newAddressForm.save();

      await expect(addressBookPage.newAddressForm.dialog).not.toBeVisible({ timeout: 10_000 });
      await expect(addressBookPage.addressCard(testAddressStreet)).toBeVisible();
      expect(await addressBookPage.getSavedCount()).toBe(countBefore + 1);
    });


    test('BUG: standard US phone formats should be accepted', async ({
      addressBookPage,
    }) => {
      test.fail(true, '714-899-8100, (714) 899-8100 and +17148998100 are all rejected as invalid');

      await addressBookPage.openNewAddressForm();

      const form = addressBookPage.newAddressForm;

      for (const telephone of validUsPhoneFormats) {
        await form.fill({ ...newUsAddress, telephone });
        await form.save();

        await expect(form.phoneError, telephone).not.toBeVisible({ timeout: 3_000 });
      }
    });


    test('BUG: the postcode notice says it can be ignored, so saving should still work', async ({
      addressBookPage,
    }) => {
      test.fail(true, '"If you believe it is the right one you can ignore this notice" but Save stays blocked');

      await addressBookPage.openNewAddressForm();

      const form = addressBookPage.newAddressForm;

      await form.fill({ ...newUsAddress, postcode: invalidUsPostcode });
      await form.save();
      await expect(form.postcodeNotice).toBeVisible();

      await form.save();

      await expect(form.dialog).not.toBeVisible({ timeout: 10_000 });
    });

  });

});
