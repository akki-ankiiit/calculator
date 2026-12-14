/**
 * Grout consumption and pack estimate.
 *
 * Reference: MYKL-GROUTS-SPREAD-CALCULATOR-June16.xlsx, Sheet1, cells F9:L17.
 * The formulas below keep that workbook's structure, including the (W + J) and
 * (L + J) terms and the use of tile thickness as joint depth.
 *
 * Variables
 *   L, W  tile length and width (mm)       T  tile thickness = joint depth (mm)
 *   J     joint width (mm)                 D  product density factor (kg/m³)
 *   P     pack weight (kg)                 A  installation area
 *
 * Pure functions only: no React, no I/O, no rounding of intermediate values.
 */
import { SQFT_PER_SQM, FEET_PER_METRE } from "./unitConversions.js";

export { SQFT_PER_SQM, FEET_PER_METRE };

export type AreaUnit = 'sqft' | 'sqm';
export interface GroutCalculatorInput {
  area: number;
  areaUnit: AreaUnit;
  tileLengthMm: number;
  tileWidthMm: number;
  tileThicknessMm: number;
  jointWidthMm: number;
  densityKgPerM3: number;
  packWeightKg: number;
  wastagePercent: number;
}
export type GroutCalculatorResult = ReturnType<typeof calculateGrout>;

// One millimetre of joint depth over one square metre is one litre.
export function groutLitres(input: Omit<GroutCalculatorInput, 'densityKgPerM3' | 'packWeightKg'>) {
  const { area, areaUnit, tileWidthMm: W, tileLengthMm: L, tileThicknessMm: T, jointWidthMm: J, wastagePercent } = input;
  const sqm = areaUnit === 'sqft' ? area / SQFT_PER_SQM : area;
  const litres = sqm * T * J * (W + L) / ((W + J) * (L + J)) / (1 - wastagePercent / 100);
  if (!Number.isFinite(litres) || litres <= 0) throw new Error('Check tile dimensions.');
  return litres;
}

/**
 * Rounds a pack count that is mathematically a whole number but carries
 * floating-point noise (for example 3.0000000000000004) to that whole number,
 * so it is not pushed up by a whole pack. Genuinely fractional values are
 * returned untouched.
 */
function normalisePacks(exactPacks: number) {
  const nearest = Math.round(exactPacks);
  const tolerance = Number.EPSILON * 4 * Math.max(1, exactPacks);
  return nearest >= 1 && Math.abs(exactPacks - nearest) <= tolerance ? nearest : exactPacks;
}

/**
 * @param {GroutCalculatorInput} input
 * @returns {GroutCalculatorResult}
 */
export function calculateGrout(input: GroutCalculatorInput) {
  const {
    area,
    areaUnit,
    tileLengthMm: L,
    tileWidthMm: W,
    tileThicknessMm: T,
    jointWidthMm: J,
    densityKgPerM3: D,
    packWeightKg: P,
    wastagePercent,
  } = input;

  if ([area, L, W, T, J, D, P].some((v) => typeof v !== "number" || !Number.isFinite(v) || v <= 0)) {
    throw new Error("Area, dimensions, density and pack weight must be positive.");
  }
  if (areaUnit !== "sqft" && areaUnit !== "sqm") {
    throw new Error("Invalid area unit.");
  }
  if (typeof wastagePercent !== "number" || !Number.isFinite(wastagePercent) || wastagePercent < 0 || wastagePercent >= 100) {
    throw new Error("Invalid wastage percentage.");
  }

  // One internal unit system: square metres.
  const areaSqM = areaUnit === "sqft" ? area / SQFT_PER_SQM : area;
  const areaSqFt = areaSqM * SQFT_PER_SQM;

  // kg of grout per m² of tiled area (workbook structure, rearranged)
  const consumptionKgPerSqM = (D * T * J * (W + L)) / (1000 * (W + J) * (L + J));
  const consumptionKgPerSqFt = consumptionKgPerSqM / SQFT_PER_SQM;

  // Workbook F9: (P × (W+J) × (L+J) × 1000 × 10.764) / (D × T × J × (W+L))
  const theoreticalCoverageSqM = P / consumptionKgPerSqM;
  const theoreticalCoverageSqFt = (P * (W + J) * (L + J) * 1000 * SQFT_PER_SQM) / (D * T * J * (W + L));

  // WASTAGE: the workbook (note, row 21) says to REDUCE the coverage by 10–15%
  // for waste, spillage and clean-up. That means material needed =
  // theoretical ÷ (1 − w), NOT theoretical × (1 + w). At 10% the difference is
  // 11.11% more material versus 10% more, so the additive method would
  // under-order. Keep these two in step.
  const usableFraction = 1 - wastagePercent / 100;
  const adjustedCoverageSqM = theoreticalCoverageSqM * usableFraction;
  const adjustedCoverageSqFt = theoreticalCoverageSqFt * usableFraction;

  const theoreticalRequiredKg = areaSqM * consumptionKgPerSqM;
  const requiredKg = theoreticalRequiredKg / usableFraction;

  const exactPacks = requiredKg / P;
  if (!Number.isFinite(exactPacks) || exactPacks > Number.MAX_SAFE_INTEGER) {
    throw new Error("Calculation exceeds supported limits.");
  }

  // Always round UP: never recommend buying too little.
  const packsRequired = Math.max(1, Math.ceil(normalisePacks(exactPacks)));
  const purchaseQuantityKg = packsRequired * P;
  const estimatedSurplusKg = Math.max(0, purchaseQuantityKg - requiredKg);

  // Workbook I9 / L9. Linear joint length one pack can fill. Not floor coverage.
  const theoreticalCoverageRunningMetres = P / D / ((T / 1000) * (J / 1000));
  const theoreticalCoverageRunningFeet = theoreticalCoverageRunningMetres * FEET_PER_METRE;

  const result = {
    areaSqM,
    areaSqFt,
    consumptionKgPerSqM,
    consumptionKgPerSqFt,
    theoreticalCoverageSqM,
    theoreticalCoverageSqFt,
    adjustedCoverageSqM,
    adjustedCoverageSqFt,
    theoreticalCoverageRunningMetres,
    theoreticalCoverageRunningFeet,
    theoreticalRequiredKg,
    requiredKg,
    exactPacks,
    packsRequired,
    purchaseQuantityKg,
    estimatedSurplusKg,
  };

  if (Object.values(result).some((v) => !Number.isFinite(v)) || consumptionKgPerSqM <= 0 || exactPacks <= 0) {
    throw new Error("Unable to calculate using these values.");
  }
  return result;
}

/**
 * Pack count for several areas bought together (same product, colour and pack
 * size). Sums the UNROUNDED kilograms first and rounds once, so rooms are not
 * each rounded up on their own. Not wired into the UI yet.
 *
 * @param {number[]} requiredKgList  `requiredKg` from each area's result
 * @param {number} packWeightKg
 */
export function packsForCombinedAreas(requiredKgList: number[], packWeightKg: number) {
  if (!Array.isArray(requiredKgList) || requiredKgList.length === 0 || !(packWeightKg > 0)) {
    throw new Error("Provide at least one area and a positive pack weight.");
  }
  if (requiredKgList.some((v) => !Number.isFinite(v) || v < 0)) {
    throw new Error("Invalid material requirement.");
  }
  const totalKg = requiredKgList.reduce((s, v) => s + v, 0);
  const exactPacks = totalKg / packWeightKg;
  const packs = totalKg === 0 ? 0 : Math.max(1, Math.ceil(normalisePacks(exactPacks)));
  return { totalKg, exactPacks, packsRequired: packs, purchaseQuantityKg: packs * packWeightKg };
}
