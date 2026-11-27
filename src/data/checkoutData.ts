export type Address = {
  firstName: string;
  lastName: string;
  company?: string;
  street1: string;
  street2?: string;
  city: string;
  countryCode: string;
  region: string;
  postcode: string;
  industryType: string;
  telephone: string;
};

export type ShippingMethod = {
  title: string;
  carrier: string;
};

export type CardDetails = {
  number: string;
  expiry: string;
  /** Required by the new build; leave out to test the missing-CVV case. */
  cvv?: string;
};

export const checkoutProductSlug = '65r-3-8-hose-1-4-mnpt-10';

export const guestEmail = 'qa.automation@example.com';

export const shippingAddresses = {
  california: {
    firstName: 'QA',
    lastName: 'Automation',
    company: 'Airtech QA',
    street1: '5700 Skylab Road',
    city: 'Huntington Beach',
    countryCode: 'US',
    region: 'California',
    postcode: '92647',
    industryType: 'Aerospace / Aircraft',
    telephone: '7148998100',
  },
  canada: {
    firstName: 'QA',
    lastName: 'Automation',
    street1: '290 Bremner Blvd',
    city: 'Toronto',
    countryCode: 'CA',
    region: 'Ontario',
    postcode: 'M5V 3L9',
    industryType: 'Marine',
    telephone: '4165550100',
  },
} satisfies Record<string, Address>;

export const billingAddress: Address = {
  firstName: 'Billing',
  lastName: 'Automation',
  street1: '6377 Kimball Ave',
  city: 'Chino',
  countryCode: 'US',
  region: 'California',
  postcode: '91708',
  industryType: 'Other',
  telephone: '9095550100',
};

// Tax line label shown in the order summary for the California address
export const californiaTaxLabel = 'Tax (US-CA-92647)';

// ShipperHQ methods returned for a US address. Prices are read from the
// page at runtime because carrier rates change.
export const shippingMethods = {
  freePickup: { title: 'Free', carrier: 'Pickup - 6377 Kimball Ave, Chino, CA 91708' },
  fedexGround: { title: 'Ground', carrier: 'FedEx' },
  fedexSecondDay: { title: '2nd Day', carrier: 'FedEx' },
  fedexStandardOvernight: { title: 'Standard Overnight', carrier: 'FedEx' },
  upsGround: { title: 'UPS® Ground', carrier: 'UPS' },
  upsThreeDaySelect: { title: 'UPS 3 Day Select®', carrier: 'UPS' },
} satisfies Record<string, ShippingMethod>;

export const expectedCarriers = ['FedEx', 'UPS'];

// Braintree sandbox test cards
export const testCards = {
  visa: { number: '4111111111111111', expiry: '12/30', cvv: '123' },
  visaWithoutCvv: { number: '4111111111111111', expiry: '12/30' },
  invalidNumber: { number: '4111111111111112', expiry: '12/30', cvv: '123' },
  shortCvv: { number: '4111111111111111', expiry: '12/30', cvv: '1' },
  expired: { number: '4111111111111111', expiry: '01/20', cvv: '123' },
} satisfies Record<string, CardDetails>;

export const invalidDiscountCode = 'INVALID-CODE-123';
