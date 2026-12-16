/**
 * Conversion factors used by the grout calculator.
 * These match the reference workbook exactly (10.764 and 3.28), so results can
 * be checked cell by cell. They are intentionally NOT the exact factors
 * (10.7639 / 3.28084) used elsewhere in the app.
 */
export const SQFT_PER_SQM = 10.764;
export const FEET_PER_METRE = 3.28;

// Tile dimensions use exact lengths, independent of the workbook's area factors.
const mmPerUnit = { mm: 1, cm: 10, m: 1000, in: 25.4, ft: 304.8 };

export function toMm(value, unit) {
  return value * mmPerUnit[unit];
}

export function dimensionText(mm, unit, decimals = 5) {
  const value = mm / mmPerUnit[unit];
  return String(Number(value.toFixed(decimals)) || value);
}

/** @typedef {"sqft" | "sqm"} AreaUnit */

/** Convert an area between units. Returns the value unchanged for the same unit. */
export function convertArea(value, from, to) {
  if (from === to) return value;
  return from === "sqft" ? value / SQFT_PER_SQM : value * SQFT_PER_SQM;
}
