import { AddressFormData } from '../pages/AddressBookPage';

/**
 * Addresses created by the tests. The street is unique so cleanup only ever
 * deletes addresses the tests created.
 */
export const testAddressStreet = 'QA Automation Street 5700';

export const newUsAddress: AddressFormData = {
  firstName: 'QA',
  lastName: 'Automation',
  company: 'Airtech QA',
  street1: testAddressStreet,
  street2: 'Suite 100',
  city: 'Huntington Beach',
  countryCode: 'US',
  region: 'California',
  postcode: '92647',
  // Airtech's own published number, a valid California number
  telephone: '7148998100',
};

export const validUsPhoneFormats = ['714-899-8100', '(714) 899-8100', '+17148998100'];

export const invalidPhone = 'not-a-phone';

export const invalidUsPostcode = 'ABCDE';

/** Countries and how their State/Province field behaves. */
export const regionFieldByCountry: Record<string, 'select' | 'text'> = {
  US: 'select',
  CA: 'select',
  IN: 'select',
  GB: 'text',
};

/**
 * Existing addresses on the test account (identified by their street line).
 * Tests only read these, or change a default and put it back.
 */
export const existingAddresses = {
  defaultShippingStreet: 'Fre',
  defaultBillingStreet: 'london',
  otherStreet: 'Mohali, Punjab',
  otherStreetCountry: 'IN',
};

/** "This field is required." count on an empty save: first/last name, street, city, postcode, phone. */
export const requiredFieldErrorCount = 6;
