/**
 * Configurable ("variant") products in the 3D Printing category.
 * Option ids are the values used in the product page URL hash,
 * e.g. /product/kimya-pla-r-3d-filament#color=5534&filament_diameter=5540&spool_weight=5541
 */

export type VariantSelection = {
  Color: string;
  Diameter: string;
  'Net Weight': string;
};

export type VariantProduct = {
  name: string;
  path: string;
  parentSku: string;
  colors: string[];
  diameters: string[];
  weights: string[];
  /** Variant price depends only on the net weight. */
  priceByWeight: Record<string, number>;
  /** Combinations that do not exist. */
  isUnavailable: (selection: VariantSelection) => boolean;
  /** Swatches shown on the listing card before the "+N" overflow. */
  visibleCardSwatches: number;
};

export const variantCategory = {
  name: '3D Printing',
  path: '/category/3d-printing',
};

export const optionGroups = ['Color', 'Diameter', 'Net Weight'] as const;

export type OptionGroup = (typeof optionGroups)[number];

/** URL hash keys for each option group. */
export const optionHashKeys: Record<OptionGroup, string> = {
  Color: 'color',
  Diameter: 'filament_diameter',
  'Net Weight': 'spool_weight',
};

export const optionIds = {
  Color: {
    White: 5533,
    Black: 5534,
    Red: 5535,
    'Neon Green': 5536,
    'Off white (natural)': 5537,
    'Azure blue': 5543,
    Blue: 5516,
    Green: 5519,
    Grey: 5538,
    Orange: 5520,
    Yellow: 5521,
  } as Record<string, number>,
  Diameter: { '1.75mm': 5539, '2.85mm': 5540 } as Record<string, number>,
  'Net Weight': { '750g': 5541, '2200g': 5542, '4500g': 5544 } as Record<string, number>,
};

export const variantProducts = {
  plaR: {
    name: 'Kimya PLA-R 3D Filament',
    path: '/product/kimya-pla-r-3d-filament',
    parentSku: 'KIMYA-PLA-R',
    colors: ['Off white (natural)', 'Black', 'Red', 'White', 'Blue', 'Grey'],
    diameters: ['1.75mm', '2.85mm'],
    weights: ['750g', '2200g', '4500g'],
    priceByWeight: { '750g': 23.04, '2200g': 64.20, '4500g': 123.01 },
    // 4500g spools exist only in Black and White
    isUnavailable: (s) => s['Net Weight'] === '4500g' && !['Black', 'White'].includes(s.Color),
    visibleCardSwatches: 6,
  },
  plaHi: {
    name: 'Kimya Tough PLA-HI 3D Filament',
    path: '/product/kimya-tough-pla-hi-3d-filament',
    parentSku: 'KIMYA-PLA-HI',
    colors: [
      'Azure blue', 'Off white (natural)', 'Black', 'Green', 'Neon Green', 'Orange',
      'Red', 'White', 'Yellow', 'Blue', 'Grey',
    ],
    diameters: ['1.75mm', '2.85mm'],
    weights: ['750g', '2200g'],
    priceByWeight: { '750g': 34.68, '2200g': 97.68 },
    // Azure blue exists only as 1.75mm / 2200g
    isUnavailable: (s) => s.Color === 'Azure blue' && !(s.Diameter === '1.75mm' && s['Net Weight'] === '2200g'),
    visibleCardSwatches: 6,
  },
} satisfies Record<string, VariantProduct>;

/** Every combination of a product's options that can actually be bought. */
export function availableVariants(product: VariantProduct): VariantSelection[] {
  const variants: VariantSelection[] = [];

  for (const Color of product.colors) {
    for (const Diameter of product.diameters) {
      for (const weight of product.weights) {
        const selection = { Color, Diameter, 'Net Weight': weight };

        if (!product.isUnavailable(selection)) {
          variants.push(selection);
        }
      }
    }
  }

  return variants;
}

export function priceRange(product: VariantProduct): { min: number; max: number } {
  const prices = Object.values(product.priceByWeight);

  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** Builds the URL hash that preselects options, e.g. "#color=5534&spool_weight=5541". */
export function variantHash(selection: Partial<VariantSelection>): string {
  const parts = (Object.keys(selection) as OptionGroup[])
    .map((group) => `${optionHashKeys[group]}=${optionIds[group][selection[group]!]}`);

  return `#${parts.join('&')}`;
}

/** A known variant with its child SKU, verified on the live site. */
export const knownVariant = {
  product: variantProducts.plaR,
  selection: { Color: 'Black', Diameter: '2.85mm', 'Net Weight': '750g' } as VariantSelection,
  sku: 'PL2066OW',
  price: 23.04,
};

export const secondVariant = {
  product: variantProducts.plaR,
  selection: { Color: 'White', Diameter: '1.75mm', 'Net Weight': '4500g' } as VariantSelection,
  sku: 'PL1137OW',
  price: 123.01,
};

export const unavailableVariant = {
  product: variantProducts.plaR,
  selection: { Color: 'Red', Diameter: '1.75mm', 'Net Weight': '4500g' } as VariantSelection,
};

/** Child SKU format per product line (e.g. PL1131TQ = Tough PLA-HI). */
export const childSkuPattern = {
  plaR: /^PL[12]\d{3}OW$/,
  plaHi: /^PL[12]\d{3}TQ$/,
};

export const variantPriceFilter = {
  // Range covered only by the 2200g / 4500g variants, not by any "From" price
  higherVariantsOnly: { min: 60, max: 130 },
  // Covers PLA-HI's "From" price only
  plaHiFromPrice: { min: 30, max: 40 },
};

export const optionsRequiredError = 'You need to choose options for your item.';
