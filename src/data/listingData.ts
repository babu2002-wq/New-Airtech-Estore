export const listingCategory = {
  name: 'Infusion & Low Temp Curing',
  path: '/category/infusion-low-temp-curing',
};

// Simple products (no options) that can be added straight from a card
export const listingProducts = {
  hose: {
    name: '65R-3/8"-HOSE-1/4"-MNPT-10\'',
    // The card's clickable heading (and the compare page's product link) show
    // this friendly name, not the SKU-style "name" above.
    heading: 'Airflow 65R',
    path: '/product/65r-3-8-hose-1-4-mnpt-10',
  },
  wrightlonFilm: {
    name: 'WL7400-.002"-60"-1000\'-CF',
    heading: 'Wrightlon® 7400',
    path: '/product/wl7400-002-60-1000-cf',
  },
  autoCouple: {
    name: 'AUTOCOUPLE-#24JJ-15\'-LENGTH',
    heading: 'Auto-Couple 20, 24, 28, EXT',
    path: '/product/autocouple-24jj-15-length',
  },
};

// "Release fabrics / Peel plies" and "Rubber" are no longer among this
// category's sub-types in the header's "Shop by type" dropdown (confirmed via
// the live site: it now lists exactly 10 types).
export const subcategories = [
  'Bagging film',
  'Release film',
  'Pressure sensitive tapes',
  'Mold Releases (Non-Liquid)',
  'Breathers & Bleeders',
  'Vacuum bag sealant tapes',
  'Vacuum valves and hoses',
  'Toolmaster® Tooling materials',
  'Resin infusion products',
  'Miscellaneous',
];

export const defaultPageSize = 12;

export const pageSizes = [24, 36];

export const priceFilterRange = { min: 20, max: 100 };

export const search = {
  term: 'vac valve',
  expectedSuggestion: 'Vac Valve 399',
};
