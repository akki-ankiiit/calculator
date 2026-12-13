/**
 * Reference products and expected results from the MYKL workbook.
 * TEST AND DEVELOPMENT ONLY. These are Laticrete products with their own
 * density factors. They must never be applied to Kamdhenu products.
 */
export const REFERENCE_PRODUCTS = [
  { id: "ref-latapoxy-sp100", name: "Latapoxy SP 100 Stainfree Epoxy Grout", category: "epoxy", densityKgPerM3: 1710, packWeightKg: 5, packagingLabel: "kit" },
  { id: "ref-spectralock", name: "SpectraLOCK Pro Premium Grout", category: "epoxy", densityKgPerM3: 1550, packWeightKg: 5, packagingLabel: "kit" },
  { id: "ref-500-series", name: "Laticrete 500 Series Sanded Grout", category: "cementitious", densityKgPerM3: 1740, packWeightKg: 10, packagingLabel: "bag" },
  { id: "ref-600-series", name: "Laticrete 600 Series Unsanded Grout", category: "cementitious", densityKgPerM3: 1730, packWeightKg: 10, packagingLabel: "bag" },
  { id: "ref-aquashield", name: "Laticrete Aquashield Hydrophobic Grout", category: "cementitious", densityKgPerM3: 1730, packWeightKg: 10, packagingLabel: "bag" },
];

/** Workbook inputs: A7 width, B7 length, C7 thickness, D7 joint width */
export const WORKBOOK_INPUT = { tileWidthMm: 600, tileLengthMm: 300, tileThicknessMm: 8, jointWidthMm: 2 };

/** Values read from the workbook's cached cell results (F, I, L columns) */
export const WORKBOOK_EXPECTED = {
  "ref-latapoxy-sp100": { sqft: 397.36400584795319, rmt: 182.7485380116959, rft: 599.41520467836256 },
  "ref-spectralock": { sqft: 438.38222580645163, rmt: 201.61290322580646, rft: 661.29032258064512 },
  "ref-500-series": { sqft: 781.02580459770115, rmt: 359.19540229885058, rft: 1178.1609195402298 },
  "ref-600-series": { sqft: 785.54040462427747, rmt: 361.27167630057801, rft: 1184.9710982658958 },
  "ref-aquashield": { sqft: 785.54040462427747, rmt: 361.27167630057801, rft: 1184.9710982658958 },
};
