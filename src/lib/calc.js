/**
 * Adhesive estimate: area × bed thickness × consumption × wastage, in bags.
 * Consumption rates come from the product data and are placeholders until
 * approved data-sheet values are connected.
 */
export const SQFT_TO_SQM = 0.09290304; // exact: 0.3048 m × 0.3048 m
export const MAX_AREA = 1000000;

export const TILE_SIZES = [
  { value: "300x300", label: "300 × 300", bed: 3 },
  { value: "600x600", label: "600 × 600", bed: 4 },
  { value: "600x1200", label: "600 × 1200", bed: 6 },
  { value: "800x1600", label: "800 × 1600", bed: 6 },
  { value: "1200x1200", label: "1200 × 1200", bed: 8 },
];
export const BED_OPTIONS = [3, 4, 6, 8, 10];
export const WASTAGE_OPTIONS = [0, 5, 10, 15];

export function estimateBags({ area, unit, bedMm, wastagePct, kgPerSqmPerMm, bagKg }) {
  const a = Number(area) || 0;
  const areaM2 = unit === "sqft" ? a * SQFT_TO_SQM : a;
  const kg = areaM2 * bedMm * kgPerSqmPerMm * (1 + wastagePct / 100);
  // Round off floating-point dust first, so an exact multiple of the bag size
  // (for example 6,300 kg in 20 kg bags) is not pushed up by a bag
  const bags = bagKg > 0 ? Math.ceil(Number((kg / bagKg).toFixed(6))) : 0;
  return { areaM2, kg, bags };
}

export function isValidArea(area) {
  const a = Number(area);
  return Number.isFinite(a) && a > 0 && a <= MAX_AREA;
}
