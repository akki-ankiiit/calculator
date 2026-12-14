import { formatDate } from "./format.js";
import { tr } from "./i18n.js";
import { dimensionText } from "./calculators/unitConversions.js";

/**
 * Saved grout estimates, kept on the device. Each record stores the exact
 * parameters used (including the density factor and formula version), so an
 * estimate stays reproducible even if the product's data changes later.
 */
const KEY = "adhikar.v2.groutEstimates";
const MAX = 20;

export function loadEstimates() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    return true;
  } catch {
    /* storage full or unavailable: keep working without saving */
  }
}

export function saveEstimate(est) {
  const record = { ...est, id: `est-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` };
  return write([record, ...loadEstimates()]) ? record : null;
}

export function deleteEstimate(id) {
  write(loadEstimates().filter((e) => e.id !== id));
}

const num = (n, dp = 2) =>
  new Intl.NumberFormat("en-IN", { minimumFractionDigits: dp, maximumFractionDigits: dp }).format(n);
const int = (n) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);

export const formatLitres = (litres) => `${litres < 0.01 ? "<0.01" : int(litres)} L`;

/** Plain-text summary for copy and share */
export function estimateText(e, noun) {
  const unit = e.dimensionUnit ?? "mm";
  return [
    tr("Grout estimate (Adhikar)"),
    ...(e.isReferenceProduct ? [tr("Workbook example only")] : []),
    tr("Grout: {name}", { name: [e.productName, e.colour].filter(Boolean).join(" · ") }),
    ...(e.manualDensity ? [`${tr("Entered density")}: ${e.manualDensity} kg/L`] : []),
    ...(e.litres && e.packWeightKg ? [`${tr("Pack size")}: ${e.packWeightKg} kg`] : []),
    `${tr("Allow for wastage")}: ${e.wastagePercent}%`,
    tr("Area: {area} {unit}", { area: int(e.area), unit: e.areaUnit === "sqft" ? tr("sq ft") : tr("sq m") }),
    tr("Tile: {length} × {width} × {thickness} {unit}, joint {joint} {unit}", {
      unit,
      length: dimensionText(e.tileLengthMm, unit),
      width: dimensionText(e.tileWidthMm, unit),
      thickness: dimensionText(e.tileThicknessMm, unit),
      joint: dimensionText(e.jointWidthMm, unit),
    }),
    ...(e.litres
      ? [formatLitres(e.litres)]
      : [
          tr("You need: {packs} {noun}, {weight} kg each ({total} kg in total)", {
            packs: e.packsRequired,
            noun: tr(noun),
            weight: int(e.packWeightKg),
            total: int(e.purchaseQuantityKg),
          }),
          tr("Material required: {kg} kg", { kg: num(e.requiredKg) }),
        ]),
    tr("Estimate only. Actual use varies with tile size, joint depth, site conditions and application."),
  ].join("\n");
}

export const savedDateLabel = (e) => formatDate(e.calculatedAt, { short: true });
