/**
 * Central product configuration. Packaging, categories and calculation methods live here,
 * separate from the maths (src/lib/calculators) and from the screens. Screens read this
 * file and never hold a consumption rate of their own.
 *
 * `dataStatus` is engineering metadata for the internal report. It is never shown to
 * customers. A value is "approved" only when it comes from an authorised data sheet;
 * "existing" marks a figure already in the Adhikar calculator that still needs sign-off;
 * "missing" means the customer enters it from the pack or data sheet.
 */
import type { CalculationKind } from "../lib/calculators/types.ts";
import type { JointMethod } from "../lib/calculators/jointFiller.ts";

export type PackageType = "Bag" | "Bucket" | "Kit" | "Pack" | "Bottle";
export type CalculationMethod = "linear-rate" | "joint-filler" | "block-mortar" | "cleaner";
export type DataStatus = "approved" | "existing" | "missing";

export interface ProductConfig {
  id: string; // saved ids stay stable, so Infinia remains "infinity"
  name: string;
  brand: "Kamdhenu" | "Bondure";
  category: string;
  packageType: PackageType;
  packageWeightKg?: number;
  packageVolumeL?: number;
  availablePackSizes?: number[]; // kg, or litres for liquids
  calculationMethod: CalculationMethod;
  kind: CalculationKind;
  consumptionKgPerM2PerMm?: number;
  coverageM2PerPack?: number;
  referenceThicknessMm?: number;
  mixedYieldLitresPerKg?: number;
  materialKgPerLitre?: number;
  minimumThicknessMm?: number;
  maximumThicknessMm?: number;
  supportedApplications?: string[];
  thicknessOptionsMm?: number[];
  jointMethod?: JointMethod;
  formulaVersion: string;
  dataStatus: Record<string, DataStatus>;
}

export const FORMULA_VERSIONS = {
  adhesive: "adhesive-v2",
  joint: "joint-filler-v2",
  screed: "screed-v2",
  aac: "aac-module-v2",
  plaster: "plaster-v2",
  cleaner: "cleaner-v2",
} as const;

import { ADHESIVES } from "./adhesiveProducts.ts";
import { GROUTS } from "./groutProducts.ts";
import { BONDURE } from "./bondureProducts.ts";
import { CLEANERS } from "./cleanerProducts.ts";

export const PRODUCT_CONFIGS: readonly ProductConfig[] = [...ADHESIVES, ...GROUTS, ...CLEANERS, ...BONDURE];

export const getProductConfig = (id: string) => PRODUCT_CONFIGS.find((p) => p.id === id);
export const packSizesOf = (p: ProductConfig) => p.availablePackSizes ?? (p.packageWeightKg ? [p.packageWeightKg] : p.packageVolumeL ? [p.packageVolumeL] : []);
export const materialUnitOf = (p: ProductConfig) => (p.kind === "cleaner" ? "L" : "kg");
