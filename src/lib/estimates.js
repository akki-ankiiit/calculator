import { formatDate } from "./format.js";
import { tr } from "./i18n.js";

/**
 * Saved estimates, kept on the device. A record stores the exact form state and the
 * result of the central engine, so an estimate reopens exactly as it was calculated and
 * the same figures feed the share and copy text.
 */
const KEY = "adhikar.v3.estimates";
const LEGACY_KEY = "adhikar.v2.groutEstimates";
const MAX = 20;
export const SCHEMA = 3;

function legacyRecords() {
  try {
    const list = JSON.parse(localStorage.getItem(LEGACY_KEY));
    if (!Array.isArray(list)) return [];
    // Grout estimates saved before the engine rebuild stay visible, as a summary only
    return list
      .filter((e) => e && e.productName && Number.isFinite(e.packsRequired))
      .map((e) => ({
        id: e.id,
        legacy: true,
        schema: 2,
        calculatedAt: e.calculatedAt,
        productId: e.productId,
        productName: e.productName,
        summary: { packs: e.packsRequired, material: e.requiredKg, unit: "kg", area: e.area, areaUnit: e.areaUnit },
      }));
  } catch {
    return [];
  }
}

export function loadEstimates() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return [...(Array.isArray(list) ? list : []), ...legacyRecords()].sort((a, b) => String(b.calculatedAt).localeCompare(String(a.calculatedAt)));
  } catch {
    return legacyRecords();
  }
}

function current() {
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
    return false;
  }
}

export function saveEstimate(record) {
  const saved = { ...record, schema: SCHEMA, id: `est-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` };
  return write([saved, ...current()]) ? saved : null;
}

export function deleteEstimate(id) {
  if (!write(current().filter((e) => e.id !== id))) return;
  try {
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY));
    if (Array.isArray(legacy)) localStorage.setItem(LEGACY_KEY, JSON.stringify(legacy.filter((e) => e.id !== id)));
  } catch {
    /* nothing to remove */
  }
}

export const savedDateLabel = (e) => formatDate(e.calculatedAt, { short: true });

const num = (n, dp = 2) => new Intl.NumberFormat("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: dp }).format(n);
const NOUN = { Bag: ["bag", "bags"], Bucket: ["bucket", "buckets"], Kit: ["kit", "kits"], Pack: ["pack", "packs"], Bottle: ["bottle", "bottles"] };
export const packNoun = (type, count) => tr((NOUN[type] ?? NOUN.Pack)[count === 1 ? 0 : 1]);
export const packNounCap = (type, count) => {
  const s = packNoun(type, count);
  return s.charAt(0).toUpperCase() + s.slice(1);
};
export const formatQuantity = (n) => num(n, 2);

/** Plain-text summary for copy and share, built from the same result the screen shows */
export function estimateText(record) {
  const r = record.result;
  const area = (m2, sqft) => `${num(record.state?.areaUnit === "sqm" ? m2 : sqft)} ${tr(record.state?.areaUnit === "sqm" ? "sq m" : "sq ft")}`;
  if (record.mode === "cover") {
    return [
      tr("Coverage estimate (Adhikar)"),
      `${tr("Product")}: ${record.productName}`,
      `${tr("Packs")}: ${r.packages} × ${num(r.packageSize)} ${r.materialUnit}`,
      `${tr("Area you can cover")}: ${area(r.coverableAreaM2, r.coverableAreaSqFt)}`,
      `${tr("Additional material")}: ${num(r.wastagePercent)}%`,
      tr("Estimate only. Actual use varies with site conditions and application."),
    ].join("\n");
  }
  return [
    tr("Material estimate (Adhikar)"),
    `${tr("Product")}: ${record.productName}`,
    `${tr("Material required")}: ${r.packagesRequired} ${packNoun(r.packageType, r.packagesRequired)} × ${num(r.packageSize)} ${r.materialUnit}`,
    `${tr("Total purchased quantity")}: ${num(r.purchasedMaterial)} ${r.materialUnit}`,
    `${tr("Application area")}: ${area(r.netAreaM2, r.netAreaSqFt)}`,
    `${tr("Additional material")}: ${num(r.wastagePercent)}%`,
    `${tr("Material needed")}: ${num(r.totalMaterial)} ${r.materialUnit}`,
    `${tr("Remaining material")}: ${num(r.remainingMaterial)} ${r.materialUnit}`,
    tr("Estimate only. Actual use varies with site conditions and application."),
  ].join("\n");
}
