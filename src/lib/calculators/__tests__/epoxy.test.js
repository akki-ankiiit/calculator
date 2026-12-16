import { describe, expect, it } from "vitest";
import { calculateEpoxy, EPOXY_CONFIG } from "../epoxy.ts";
import { initialState, run } from "../../calculatorForm.js";

const base = { area: 1000, areaUnit: "sqft", tileWidthMm: 600, tileLengthMm: 300, tileThicknessMm: 8, jointWidthMm: 2, packWeightKg: 5, densityKgPerM3: 1710, coverageReductionPercent: 0 };
const calc = (o = {}) => calculateEpoxy({ ...base, ...o });

describe("calculateEpoxy: Excel reference", () => {
  const r = calc();
  it("matches the workbook values", () => {
    expect(r.theoreticalCoverageSqFt).toBeCloseTo(397.3640058479532, 9);
    expect(r.coverageRunningMeter).toBeCloseTo(182.7485380116959, 9);
    expect(r.coverageRunningFeet).toBeCloseTo(599.4152046783626, 9);
    expect(r.requiredEpoxyKg).toBeCloseTo(12.58, 2);
    expect(r.requiredPacks).toBe(3);
    expect(r.purchaseQuantityKg).toBe(15);
    expect(r.remainingMaterialKg).toBeCloseTo(15 - r.requiredEpoxyKg, 12);
  });
});

describe("calculateEpoxy: behaviour", () => {
  it("is symmetric in tile length and width", () => {
    expect(calc({ tileWidthMm: 300, tileLengthMm: 600 })).toEqual(calc());
  });
  it("uses less epoxy for larger tiles", () => {
    expect(calc({ tileWidthMm: 1200, tileLengthMm: 1200 }).consumptionKgPerSqFt).toBeLessThan(calc().consumptionKgPerSqFt);
  });
  it("uses more for wider joints and thicker tiles", () => {
    expect(calc({ jointWidthMm: 3 }).consumptionKgPerSqFt).toBeGreaterThan(calc().consumptionKgPerSqFt);
    expect(calc({ tileThicknessMm: 10 }).consumptionKgPerSqFt).toBeGreaterThan(calc().consumptionKgPerSqFt);
  });
  it("scales with area and treats sq m as the same physical area", () => {
    expect(calc({ area: 2000 }).requiredEpoxyKg).toBeCloseTo(2 * calc().requiredEpoxyKg, 12);
    expect(calc({ area: 100, areaUnit: "sqm" }).requiredEpoxyKg).toBeCloseTo(calc({ area: 1076.4 }).requiredEpoxyKg, 12);
  });
  it("pack weight changes pack count but not the epoxy needed", () => {
    const a = calc({ packWeightKg: 1 });
    expect(a.requiredEpoxyKg).toBeCloseTo(calc().requiredEpoxyKg, 12);
    expect(a.requiredPacks).toBe(13);
    expect(a.theoreticalCoverageSqFt).toBeCloseTo(calc().theoreticalCoverageSqFt / 5, 9);
  });
  it("a coverage reduction raises the requirement", () => {
    expect(calc({ coverageReductionPercent: 10 }).requiredEpoxyKg).toBeCloseTo(calc().requiredEpoxyKg / 0.9, 12);
    expect(calc({ coverageReductionPercent: 10 }).theoreticalCoverageSqFt).toBe(calc().theoreticalCoverageSqFt);
  });
  it("rejects invalid values instead of returning NaN", () => {
    for (const bad of [{ area: 0 }, { tileWidthMm: -1 }, { jointWidthMm: NaN }, { tileThicknessMm: Infinity }, { coverageReductionPercent: 100 }, { areaUnit: "acre" }])
      expect(() => calc(bad)).toThrow();
  });
});

describe("epoxy in the app", () => {
  const epoxy = () => run(initialState("infinity"), "INFINIA");
  it("defaults reproduce the workbook case", () => {
    const o = epoxy();
    expect(o.ok).toBe(true);
    expect(o.result.packagesRequired).toBe(3);
    expect(o.result.totalMaterial).toBeCloseTo(12.58, 2);
    expect(o.result.jointFill.theoreticalCoverageSqFt).toBeCloseTo(397.3640058479532, 9);
    expect(o.result.packageSize).toBe(EPOXY_CONFIG.packWeightKg);
  });
  it("tile grout uses the same engine", () => {
    expect(run(initialState("grout"), "Grout").result.jointFill).toBeDefined();
  });
  it("a cleared input gives errors, not NaN", () => {
    const s = initialState("infinity");
    expect(run({ ...s, v: { ...s.v, jointWidth: { text: "", canonical: "" } } }, "x").ok).toBe(false);
  });
});
