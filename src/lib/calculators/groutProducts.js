import { REFERENCE_PRODUCTS } from "./groutFixtures.js";

/**
 * Grout product configuration.
 *
 * Production (Kamdhenu) products take their name and image from the Adhikar
 * catalogue. Their calculation inputs come from PRODUCTION_CONFIG below. A
 * product with no density or pack size cannot produce a result.
 *
 * @typedef {Object} GroutProductConfig
 * @property {string} id
 * @property {string} name
 * @property {string} brand
 * @property {"cementitious"|"epoxy"|"other"} category
 * @property {number|null} densityKgPerM3
 * @property {"mykl-reference"|"approved-product-formula"} calculationMethod
 * @property {number[]} packSizesKg
 * @property {"bag"|"pack"|"kit"} packagingLabel
 * @property {number} [minJointWidthMm]
 * @property {number} [maxJointWidthMm]
 * @property {string[]} [colours]
 * @property {string} [technicalDataSource]
 * @property {string} formulaVersion
 * @property {"verified"|"pending"|"reference"} verificationStatus
 * @property {boolean} isReferenceProduct
 * @property {string} [image]       catalogue image key
 * @property {string} [catalogueId] id in the Adhikar catalogue
 */

/**
 * Typical density (kg/L) used until a product has approved data-sheet values, so
 * the result can always be given in kg. These are placeholders, not Kamdhenu data:
 * the estimate is labelled provisional and the user can replace the value.
 */
export const PROVISIONAL_DENSITY = { cementitious: 1.7, epoxy: 1.7, other: 1.7 };

export const GROUT_FORMULA_VERSION = "MYKL-June16-v1";

export const CATEGORY_LABEL = {
  cementitious: "Cementitious grout",
  epoxy: "Epoxy grout",
  other: "Grout",
};

/**
 * Calculation data per catalogue product.
 *
 * The catalogue can supply a verified groutConfig for any brand. Its packSizesKg
 * must be approved usable weights (whole mixed kits for epoxy). Catalogue display
 * sizes alone are not approval to calculate.
 */
const PRODUCTION_CONFIG = {
  grout: { category: "cementitious", packagingLabel: "pack", densityKgPerM3: null, packSizesKg: [1] },
  infinity: { category: "epoxy", packagingLabel: "kit", densityKgPerM3: null, packSizesKg: [] },
};

/** @returns {GroutProductConfig[]} */
export function buildGroutProducts(catalogue = [], { includeReference = false } = {}) {
  const production = catalogue
    .filter((p) => Object.hasOwn(PRODUCTION_CONFIG, p.id) || p.groutConfig)
    .map((p) => {
      const config = { ...PRODUCTION_CONFIG[p.id], ...p.groutConfig };
      const brand = p.brand || (PRODUCTION_CONFIG[p.id] ? "Kamdhenu" : "");
      const packs = config.packSizesKg;
      const approved =
        config.verificationStatus === "verified" &&
        config.calculationMethod === "mykl-reference" &&
        Number.isFinite(config.densityKgPerM3) &&
        config.densityKgPerM3 > 0 &&
        Array.isArray(p.groutConfig?.packSizesKg) &&
        packs.some((k) => Number.isFinite(k) && k > 0) &&
        Object.hasOwn(CATEGORY_LABEL, config.category) &&
        ["bag", "pack", "kit"].includes(config.packagingLabel) &&
        (config.category !== "epoxy" || config.packagingLabel === "kit");
      return {
        ...config,
        id: p.id,
        catalogueId: p.id,
        name: p.name.startsWith(brand) ? p.name : `${brand} ${p.name}`,
        brand,
        image: p.image,
        packSizesKg: Array.isArray(packs) ? packs.filter((k) => Number.isFinite(k) && k > 0) : [],
        colours: Array.isArray(config.colours) ? config.colours : [],
        calculationMethod: "mykl-reference",
        formulaVersion: GROUT_FORMULA_VERSION,
        verificationStatus: approved ? "verified" : "pending",
        isReferenceProduct: false,
      };
    });
  if (!import.meta.env.DEV || !includeReference) return production;
  const refs = REFERENCE_PRODUCTS.map((r) => ({
    id: r.id,
    name: r.name,
    brand: "Reference",
    category: r.category,
    densityKgPerM3: r.densityKgPerM3,
    calculationMethod: "mykl-reference",
    packSizesKg: [r.packWeightKg],
    packagingLabel: r.packagingLabel,
    technicalDataSource: "MYKL grout spread calculator, June 16",
    formulaVersion: GROUT_FORMULA_VERSION,
    verificationStatus: "reference",
    isReferenceProduct: true,
  }));
  return [...production, ...refs];
}

export const isCalculable = (p) =>
  !!p &&
  (p.verificationStatus === "verified" ||
    (import.meta.env.DEV && p.isReferenceProduct === true && p.verificationStatus === "reference")) &&
  Number.isFinite(p.densityKgPerM3) &&
  p.densityKgPerM3 > 0 &&
  Array.isArray(p.packSizesKg) &&
  p.packSizesKg.some((k) => Number.isFinite(k) && k > 0);

/** "bag" → "bags", epoxy kits read as "epoxy kit(s)" */
export function packNoun(product, count) {
  const base = product.category === "epoxy" && product.packagingLabel === "kit" ? "epoxy kit" : product.packagingLabel;
  return count === 1 ? base : `${base}s`;
}
