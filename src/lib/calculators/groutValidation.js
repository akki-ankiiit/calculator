import { isCalculable } from './groutProducts.js';
import { dimensionText } from './unitConversions.js';

/**
 * Form validation for the grout calculator. Returns one message per field,
 * written for the person filling it in. Empty fields are never treated as 0.
 *
 * The upper limits are sanity checks against typos (an extra zero), not
 * product limits. Product limits come from the product configuration.
 */
export const LIMITS = {
  maxArea: 1000000,
  maxTileMm: 5000,
  maxThicknessMm: 100,
  maxJointMm: 100,
  maxWastagePercent: 50,
};

/** Parse a typed decimal. Returns NaN for empty or malformed text. */
export function parseDecimal(text) {
  if (text == null) return NaN;
  const s = String(text).trim();
  if (!/^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
  return Number(s);
}

const positive = (n) => Number.isFinite(n) && n > 0;

/**
 * @param {{area:string, tileLength:string, tileWidth:string, tileThickness:string, jointWidth:string,
 *          wastage:number, packKg:number|null}} form
 * @param {{minJointWidthMm?:number, maxJointWidthMm?:number, packSizesKg:number[], densityKgPerM3:number|null}|null} product
 * @returns {Record<string,string>} errors keyed by field; empty when the form is valid
 */
export function validateGroutForm(form, product, volumeOnly = false) {
  const e = {};
  if (!product && !volumeOnly) {
    e.product = "Choose a grout.";
    return e;
  }

  const area = parseDecimal(form.area);
  if (!positive(area)) e.area = "Enter the total area.";
  else if (area > LIMITS.maxArea) e.area = "That area looks too large. Check the number.";

  const L = parseDecimal(form.tileLength);
  const W = parseDecimal(form.tileWidth);
  const T = parseDecimal(form.tileThickness);
  const J = parseDecimal(form.jointWidth);
  const unit = form.dimensionUnit ?? 'mm';
  const limit = mm => `${dimensionText(mm, unit)} ${unit}`;

  if (!positive(L)) e.length = "Enter the tile length.";
  else if (L > LIMITS.maxTileMm) e.length = `Maximum length: ${limit(LIMITS.maxTileMm)}.`;
  if (!positive(W)) e.width = "Enter the tile width.";
  else if (W > LIMITS.maxTileMm) e.width = `Maximum width: ${limit(LIMITS.maxTileMm)}.`;
  if (!positive(T)) e.thickness = "Enter the tile thickness.";
  else if (T > LIMITS.maxThicknessMm) e.thickness = `Maximum thickness: ${limit(LIMITS.maxThicknessMm)}.`;

  const { minJointWidthMm: min, maxJointWidthMm: max } = product ?? {};
  if (!positive(J)) e.joint = "Enter the joint width.";
  else if (J > LIMITS.maxJointMm) e.joint = `Maximum joint width: ${limit(LIMITS.maxJointMm)}.`;
  else if (positive(L) && positive(W) && J >= Math.min(L, W)) e.joint = "The joint can't be as wide as the tile.";
  else if ((min != null && J < min) || (max != null && J > max)) {
    const range = min != null && max != null ? ` (${dimensionText(min, unit)}–${limit(max)})` : min != null ? ` (at least ${limit(min)})` : ` (up to ${limit(max)})`;
    e.joint = `Enter a joint width supported by this grout${range}.`;
  }

  if (!volumeOnly) {
    if (!positive(form.packKg) || !(product.packSizesKg || []).includes(form.packKg)) e.pack = "Choose a pack size.";
    if (!isCalculable(product)) e.product = "This grout isn't available in the calculator yet.";
    if (product.colours?.length && !product.colours.includes(form.colour)) e.colour = 'Choose a colour.';
  }

  const w = form.wastage;
  if (!Number.isFinite(w) || w < 0) e.wastage = "Enter a wastage of 0% or more.";
  else if (w > LIMITS.maxWastagePercent) e.wastage = `Enter a wastage of ${LIMITS.maxWastagePercent}% or less.`;

  return e;
}
