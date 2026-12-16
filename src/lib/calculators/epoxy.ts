/**
 * Epoxy grout is a joint filler whose pack is a complete mixed kit. The kit weight is the
 * total of the resin and the hardener supplied together, and the requirement is a whole
 * number of complete kits: the two parts are never counted as separate kits.
 *
 * Coverage follows the MYK Laticrete Grout Spread Calculator (Latapoxy SP 100, row 9):
 *   coverage (sq ft per pack) = P·(W+J)·(L+J)·1000·10.764 / (D·T·J·(W+L))
 * calculateJointFill is the single source of truth for that formula. Tile grout uses it
 * with its own density and pack weight.
 */
export { jointFiller as epoxyGrout } from "./jointFiller.ts";

export const EPOXY_CONFIG = {
  id: "kamdhenu-infinia",
  name: "Kamdhenu INFINIA Epoxy Grout",
  densityKgPerM3: 1710,
  packWeightKg: 5,
  squareFeetPerSquareMeter: 10.764,
  feetPerMeter: 3.28,
};

export const EPOXY_DEFAULTS = { tileWidthMm: 600, tileLengthMm: 300, tileThicknessMm: 8, jointWidthMm: 2, areaSqFt: 1000 };
export const COVERAGE_REDUCTIONS = [
  { id: "none", percent: 0, label: "None" },
  { id: "standard", percent: 10, label: "Standard" },
  { id: "additional", percent: 15, label: "Additional" },
] as const;

export interface EpoxyCalculatorInput {
  area: number;
  areaUnit: "sqft" | "sqm";
  tileWidthMm: number;
  tileLengthMm: number;
  tileThicknessMm: number;
  jointWidthMm: number;
  packWeightKg: number;
  densityKgPerM3: number;
  coverageReductionPercent: number;
}

export type EpoxyCalculatorResult = ReturnType<typeof calculateEpoxy>;

export function calculateEpoxy(input: EpoxyCalculatorInput) {
  const { area, areaUnit, tileWidthMm: W, tileLengthMm: L, tileThicknessMm: T, jointWidthMm: J, packWeightKg: P, densityKgPerM3: D, coverageReductionPercent: R } = input;
  const { squareFeetPerSquareMeter: SQFT, feetPerMeter } = EPOXY_CONFIG;

  if ([area, W, L, T, J, P, D].some((value) => typeof value !== "number" || !Number.isFinite(value) || value <= 0)) {
    throw new Error("Enter valid positive measurements.");
  }
  if (!Number.isFinite(R) || R < 0 || R >= 100) throw new Error("Invalid coverage reduction.");
  if (areaUnit !== "sqft" && areaUnit !== "sqm") throw new Error("Invalid area unit.");

  const areaSqFt = areaUnit === "sqm" ? area * SQFT : area;

  const theoreticalCoverageSqFt = (P * (W + J) * (L + J) * 1000 * SQFT) / (D * T * J * (W + L));
  const effectiveCoverageSqFt = theoreticalCoverageSqFt * (1 - R / 100);

  const consumptionKgPerSqFt = P / effectiveCoverageSqFt;
  const requiredEpoxyKg = areaSqFt * consumptionKgPerSqFt;

  // Whole-number results that arrive as 3.0000000000000004 must not cost an extra pack.
  const exactPacks = requiredEpoxyKg / P;
  const nearest = Math.round(exactPacks);
  const noise = Math.abs(exactPacks - nearest) <= Number.EPSILON * 4 * Math.max(1, exactPacks);
  const requiredPacks = Math.ceil(noise ? nearest : exactPacks);
  const purchaseQuantityKg = requiredPacks * P;

  const coverageRunningMeter = P / D / ((T / 1000) * (J / 1000));

  const result = {
    areaSqFt,
    theoreticalCoverageSqFt,
    theoreticalCoverageSqM: theoreticalCoverageSqFt / SQFT,
    effectiveCoverageSqFt,
    effectiveCoverageSqM: effectiveCoverageSqFt / SQFT,
    consumptionKgPerSqFt,
    consumptionKgPerSqM: consumptionKgPerSqFt * SQFT,
    requiredEpoxyKg,
    requiredPacks,
    purchaseQuantityKg,
    remainingMaterialKg: Math.max(0, purchaseQuantityKg - requiredEpoxyKg),
    coverageRunningMeter,
    coverageRunningFeet: coverageRunningMeter * feetPerMeter,
  };
  if (Object.values(result).some((v) => !Number.isFinite(v))) throw new Error("Unable to calculate using these values.");
  return result;
}
