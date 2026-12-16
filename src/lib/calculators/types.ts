import type { Rational } from "./decimal.ts";

export type CalculationKind = "adhesive" | "screed" | "plaster" | "aac" | "grout" | "epoxy" | "cleaner";
export type MaterialUnit = "kg" | "L";

export type BreakdownLine = { key: string; value: number; unit: string; text?: string };

export type Outcome = {
  totalMaterial: number;
  packagesRequired: number;
  purchasedMaterial: number;
  remainingMaterial: number;
  coveragePerPackageM2: number;
};

/** The one result shape every calculator returns */
export interface CalculationResult {
  productId: string;
  productName: string;
  kind: CalculationKind;
  netAreaM2: number;
  netAreaSqFt: number;
  consumptionPerM2: number;
  baseMaterial: number;
  additionalMaterial: number;
  totalMaterial: number;
  packageSize: number;
  packagesRequired: number;
  purchasedMaterial: number;
  remainingMaterial: number;
  coveragePerPackageM2: number;
  coveragePerPackageSqFt: number;
  /** coverage once the allowance is included */
  effectiveCoveragePerPackageM2: number;
  materialUnit: MaterialUnit;
  packageType: string;
  formulaVersion: string;
  // detail
  wastagePercent: number;
  wastagePolicy: "extra" | "loss";
  /** min/max when the consumption is a published range. The headline is the upper end */
  range: null | { low: Outcome; high: Outcome };
  thicknessMm: number | null;
  volumeLitres: number | null;
  volumePerM2: number | null;
  blocks: number | null;
  runningMetresPerPack: number | null;
  runningFeetPerPack: number | null;
  grossAreaM2: number;
  excludedAreaM2: number;
  /** exact total as a fraction, for combining zones without rounding drift */
  exactTotal: string;
  exactPack: string;
  /** joint-filler (tile grout and epoxy) details from calculateEpoxy */
  jointFill?: { theoreticalCoverageSqFt: number; effectiveCoverageSqFt: number; theoreticalCoverageSqM: number; effectiveCoverageSqM: number; consumptionKgPerSqM: number; runningMetres: number; runningFeet: number };
}

export interface CoverageResult {
  productId: string;
  productName: string;
  packages: number;
  packageSize: number;
  availableMaterial: number;
  usableMaterial: number;
  coverableAreaM2: number;
  coverableAreaSqFt: number;
  consumptionPerM2: number;
  wastagePercent: number;
  materialUnit: MaterialUnit;
  packageType: string;
  formulaVersion: string;
}

export type Fail = { ok: false; errors: Record<string, string> };
export type Ok<T> = { ok: true; result: T };
export type { Rational };
