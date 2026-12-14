import { describe, expect, it } from "vitest";
import { calculateGrout, groutLitres, packsForCombinedAreas, SQFT_PER_SQM, FEET_PER_METRE } from "../grout.ts";
import { convertArea } from "../unitConversions.js";
import { validateGroutForm, parseDecimal } from "../groutValidation.js";
import { REFERENCE_PRODUCTS, WORKBOOK_INPUT, WORKBOOK_EXPECTED } from "../groutFixtures.js";
import { buildGroutProducts, isCalculable, packNoun } from "../groutProducts.js";

const SP100 = REFERENCE_PRODUCTS[0];
const project = {
  area: 1000,
  areaUnit: "sqft",
  tileLengthMm: 600,
  tileWidthMm: 300,
  tileThicknessMm: 8,
  jointWidthMm: 2,
  densityKgPerM3: SP100.densityKgPerM3,
  packWeightKg: SP100.packWeightKg,
  wastagePercent: 10,
};
const run = (over = {}) => calculateGrout({ ...project, ...over });
const TOL = 1e-6;

it('estimates joint volume without product data for both area units', () => {
  const {densityKgPerM3, packWeightKg, ...geometry} = project;
  const litres = groutLitres(geometry);
  expect(litres * densityKgPerM3 / 1000).toBeCloseTo(run().requiredKg, 8);
  expect(groutLitres({...geometry, areaUnit:'sqm', area:geometry.area / SQFT_PER_SQM})).toBeCloseTo(litres, 8);
});

describe("workbook regression (MYKL-GROUTS-SPREAD-CALCULATOR-June16.xlsx, cells F, I, L)", () => {
  for (const ref of REFERENCE_PRODUCTS) {
    it(`${ref.name}`, () => {
      const r = calculateGrout({ ...project, ...WORKBOOK_INPUT, densityKgPerM3: ref.densityKgPerM3, packWeightKg: ref.packWeightKg });
      const x = WORKBOOK_EXPECTED[ref.id];
      expect(Math.abs(r.theoreticalCoverageSqFt - x.sqft)).toBeLessThan(TOL);
      expect(Math.abs(r.theoreticalCoverageRunningMetres - x.rmt)).toBeLessThan(TOL);
      expect(Math.abs(r.theoreticalCoverageRunningFeet - x.rft)).toBeLessThan(TOL);
    });
  }
  it("matches the workbook's own F9 formula written out cell for cell", () => {
    const [A7, B7, C7, D7, E9] = [600, 300, 8, 2, 5];
    const f9 = (E9 * (A7 + D7) * (B7 + D7) * 1000 * 10.764) / (1710 * C7 * D7 * (A7 + B7));
    expect(Math.abs(run({ tileWidthMm: A7, tileLengthMm: B7 }).theoreticalCoverageSqFt - f9)).toBeLessThan(1e-9);
  });
});

describe("1,000 sq ft project with 10% wastage (spec section 40)", () => {
  const r = run();
  it("coverage", () => {
    expect(r.theoreticalCoverageSqFt).toBeCloseTo(397.3640058479532, 9);
    expect(r.adjustedCoverageSqFt).toBeCloseTo(357.6276052631579, 9);
  });
  it("material and packs", () => {
    expect(r.theoreticalRequiredKg).toBeCloseTo(12.582921, 5);
    expect(r.requiredKg).toBeCloseTo(13.981024, 5);
    expect(r.exactPacks).toBeCloseTo(2.796205, 5);
    expect(r.packsRequired).toBe(3);
    expect(r.purchaseQuantityKg).toBe(15);
    expect(r.estimatedSurplusKg).toBeCloseTo(1.018976, 5);
  });
  it("kg per m² and per sq ft agree with coverage", () => {
    expect(r.theoreticalCoverageSqM).toBeCloseTo(5 / r.consumptionKgPerSqM, 12);
    expect(r.consumptionKgPerSqFt).toBeCloseTo(r.consumptionKgPerSqM / 10.764, 12);
    expect(r.theoreticalCoverageSqFt).toBeCloseTo(r.theoreticalCoverageSqM * 10.764, 9);
  });
});

describe("wastage (spec section 41)", () => {
  it.each([
    [0, 397.364, 12.5829, 3],
    [10, 357.6276, 13.981, 3],
    [15, 337.7594, 14.8034, 3],
  ])("%s%% wastage", (w, cover, kg, packs) => {
    const r = run({ wastagePercent: w });
    expect(r.adjustedCoverageSqFt).toBeCloseTo(cover, 3);
    expect(r.requiredKg).toBeCloseTo(kg, 3);
    expect(r.packsRequired).toBe(packs);
  });
  it("reduces coverage instead of adding material: 10% needs ÷0.9, not ×1.1", () => {
    const none = run({ wastagePercent: 0 }).requiredKg;
    const ten = run({ wastagePercent: 10 }).requiredKg;
    expect(ten).toBeCloseTo(none / 0.9, 10);
    expect(ten).toBeGreaterThan(none * 1.1);
  });
  it("more wastage never lowers the material or the coverage figure goes the right way", () => {
    let prevKg = 0;
    let prevCover = Infinity;
    for (const w of [0, 5, 10, 12.5, 15, 30, 50]) {
      const r = run({ wastagePercent: w });
      expect(r.requiredKg).toBeGreaterThanOrEqual(prevKg);
      expect(r.adjustedCoverageSqFt).toBeLessThanOrEqual(prevCover);
      prevKg = r.requiredKg;
      prevCover = r.adjustedCoverageSqFt;
    }
  });
});

describe("units", () => {
  it("converts sq ft to sq m with 10.764", () => {
    expect(SQFT_PER_SQM).toBe(10.764);
    expect(FEET_PER_METRE).toBe(3.28);
    expect(convertArea(1000, "sqft", "sqm")).toBeCloseTo(92.9023, 4);
    expect(convertArea(92.9, "sqm", "sqft")).toBeCloseTo(999.9756, 3);
    expect(convertArea(5, "sqm", "sqm")).toBe(5);
  });
  it("the same area in either unit gives the same result", () => {
    const a = run({ area: 1000, areaUnit: "sqft" });
    const b = run({ area: 1000 / SQFT_PER_SQM, areaUnit: "sqm" });
    expect(b.requiredKg).toBeCloseTo(a.requiredKg, 10);
    expect(b.packsRequired).toBe(a.packsRequired);
    expect(a.areaSqM).toBeCloseTo(92.9023, 4);
  });
});

describe("invariants", () => {
  it("swapping tile length and width changes nothing", () => {
    const a = run({ tileLengthMm: 600, tileWidthMm: 300 });
    const b = run({ tileLengthMm: 300, tileWidthMm: 600 });
    expect(b.requiredKg).toBeCloseTo(a.requiredKg, 12);
    expect(b.theoreticalCoverageSqFt).toBeCloseTo(a.theoreticalCoverageSqFt, 9);
  });
  it("doubling the area doubles the unrounded material", () => {
    expect(run({ area: 2000 }).requiredKg).toBeCloseTo(run({ area: 1000 }).requiredKg * 2, 9);
  });
  it("doubling the pack weight doubles coverage per pack but not the kilograms needed", () => {
    const a = run({ packWeightKg: 5 });
    const b = run({ packWeightKg: 10 });
    expect(b.theoreticalCoverageSqFt).toBeCloseTo(a.theoreticalCoverageSqFt * 2, 9);
    expect(b.requiredKg).toBeCloseTo(a.requiredKg, 12);
  });
  it("thicker tile uses more grout", () => {
    expect(run({ tileThicknessMm: 12 }).requiredKg).toBeGreaterThan(run({ tileThicknessMm: 8 }).requiredKg);
  });
  it("wider joint uses more grout", () => {
    expect(run({ jointWidthMm: 3 }).requiredKg).toBeGreaterThan(run({ jointWidthMm: 2 }).requiredKg);
  });
  it("what you buy always covers what you need, and surplus is never negative", () => {
    for (const area of [1, 7.5, 99, 100, 250.25, 1000, 12345, 99999]) {
      for (const w of [0, 10, 12.5, 15]) {
        const r = run({ area, wastagePercent: w });
        expect(r.purchaseQuantityKg).toBeGreaterThanOrEqual(r.requiredKg - 1e-9);
        expect(r.estimatedSurplusKg).toBeGreaterThanOrEqual(0);
        expect(r.packsRequired).toBeGreaterThanOrEqual(1);
      }
    }
  });
  it("accepts decimal dimensions and fractional square metres", () => {
    const r = run({ area: 12.75, areaUnit: "sqm", tileLengthMm: 597.5, tileWidthMm: 297.5, tileThicknessMm: 8.5, jointWidthMm: 1.5 });
    expect(Number.isFinite(r.requiredKg)).toBe(true);
    expect(r.packsRequired).toBeGreaterThanOrEqual(1);
  });
  it("handles a very small and a very large area", () => {
    expect(run({ area: 0.01 }).packsRequired).toBe(1);
    // 1,000 sq ft needs 2.796 packs, so 1,000,000 sq ft needs 2,796.2 and rounds up to 2,797
    const big = run({ area: 1000000 });
    expect(big.exactPacks).toBeCloseTo(2796.205, 2);
    expect(big.packsRequired).toBe(2797);
  });
});

describe("whole and fractional packs", () => {
  // 100 × 100 mm tile, 100 mm joint, 10 mm thick, density 1000 ⇒ exactly 5 kg per m²
  const exact = { tileLengthMm: 100, tileWidthMm: 100, tileThicknessMm: 10, jointWidthMm: 100, densityKgPerM3: 1000, packWeightKg: 5, wastagePercent: 0 };
  it("an exact whole number of packs is not rounded up", () => {
    expect(calculateGrout({ ...exact, area: 4, areaUnit: "sqm" }).packsRequired).toBe(4);
  });
  it("does not add a pack for floating-point noise", () => {
    // 129.168 sq ft is 12 m² to the workbook's factor. Naive arithmetic gives 12.000000000000002 packs.
    const r = calculateGrout({ ...exact, area: 129.168, areaUnit: "sqft" });
    expect(r.exactPacks).not.toBe(12);
    expect(Math.ceil(r.exactPacks)).toBe(13);
    expect(r.packsRequired).toBe(12);
    expect(calculateGrout({ ...exact, area: 1248.624, areaUnit: "sqft" }).packsRequired).toBe(116);
  });
  it("a genuinely fractional requirement still rounds up", () => {
    expect(calculateGrout({ ...exact, area: 4.0000000001, areaUnit: "sqm" }).packsRequired).toBe(5);
    expect(calculateGrout({ ...exact, area: 4.001, areaUnit: "sqm" }).packsRequired).toBe(5);
    expect(calculateGrout({ ...exact, area: 4.000001, areaUnit: "sqm" }).packsRequired).toBe(5);
  });
});

describe("invalid input", () => {
  it.each([
    ["negative area", { area: -1 }],
    ["zero area", { area: 0 }],
    ["zero length", { tileLengthMm: 0 }],
    ["negative width", { tileWidthMm: -5 }],
    ["zero thickness", { tileThicknessMm: 0 }],
    ["zero joint", { jointWidthMm: 0 }],
    ["invalid density", { densityKgPerM3: 0 }],
    ["NaN density", { densityKgPerM3: NaN }],
    ["no pack weight", { packWeightKg: 0 }],
    ["Infinity area", { area: Infinity }],
    ["string area", { area: "10" }],
    ["unknown unit", { areaUnit: "acres" }],
    ["negative wastage", { wastagePercent: -1 }],
    ["100% wastage", { wastagePercent: 100 }],
    ["NaN wastage", { wastagePercent: NaN }],
  ])("rejects %s", (_n, over) => {
    expect(() => run(over)).toThrow();
  });
  it("maximum supported wastage still calculates", () => {
    expect(run({ wastagePercent: 99.9 }).requiredKg).toBeGreaterThan(run({ wastagePercent: 0 }).requiredKg * 100);
  });
  it("rejects a requirement beyond safe limits", () => {
    expect(() => run({ area: 1e300 })).toThrow();
  });
});

describe("combined areas", () => {
  it("sums kilograms before rounding, which is never more than rounding room by room", () => {
    const rooms = [500, 200, 100].map((a) => run({ area: a }));
    const combined = packsForCombinedAreas(rooms.map((r) => r.requiredKg), 5);
    const separate = rooms.reduce((s, r) => s + r.packsRequired, 0);
    expect(combined.packsRequired).toBeLessThanOrEqual(separate);
    expect(combined.packsRequired).toBe(Math.ceil(run({ area: 800 }).requiredKg / 5));
  });
  it("rejects empty or invalid lists", () => {
    expect(() => packsForCombinedAreas([], 5)).toThrow();
    expect(() => packsForCombinedAreas([1, -1], 5)).toThrow();
  });
});

describe("product configuration", () => {
  const catalogue = [
    { id: "grout", name: "Tile Grout", image: "bucket" },
    { id: "infinity", name: "INFINIA Epoxy Grout", image: "grout" },
    { id: "k80", name: "K80", image: "k80" },
  ];
  it("lists Kamdhenu grouts from the catalogue and nothing else", () => {
    const list = buildGroutProducts(catalogue);
    expect(list.map((p) => p.name)).toEqual(["Kamdhenu Tile Grout", "Kamdhenu INFINIA Epoxy Grout"]);
  });
  it("blocks unverified grouts even when a pack size is known", () => {
    for (const p of buildGroutProducts(catalogue)) {
      expect(p.verificationStatus).toBe("pending");
      expect(isCalculable(p)).toBe(false);
      expect(p.densityKgPerM3).toBeNull();
      expect(p.packSizesKg).toEqual(p.id === 'grout' ? [1] : []);
    }
  });
  it('accepts only verified catalogue configurations for the implemented method', () => {
    const config = { category: 'other', packagingLabel: 'bag', densityKgPerM3: 1234, packSizesKg: [2], verificationStatus: 'verified', calculationMethod: 'mykl-reference' };
    const build = patch => buildGroutProducts([{ id: 'test', name: 'Test', groutConfig: {...config, ...patch} }])[0];
    expect(isCalculable(build({}))).toBe(true);
    expect(isCalculable(build({verificationStatus:'pending'}))).toBe(false);
    expect(isCalculable(build({calculationMethod:'other'}))).toBe(false);
    expect(isCalculable(build({category:'epoxy'}))).toBe(false);
  });
  it("a product with no density or pack size stays unavailable", () => {
    expect(isCalculable({ densityKgPerM3: null, packSizesKg: [5] })).toBe(false);
    expect(isCalculable({ densityKgPerM3: 1600, packSizesKg: [] })).toBe(false);
  });
  it("only adds the reference products when asked", () => {
    expect(buildGroutProducts(catalogue).some((p) => p.isReferenceProduct)).toBe(false);
    const withRefs = buildGroutProducts(catalogue, { includeReference: true });
    expect(withRefs.filter((p) => p.isReferenceProduct)).toHaveLength(5);
    expect(withRefs.filter((p) => p.isReferenceProduct).every(isCalculable)).toBe(true);
  });
  it("uses the product's own packaging word, singular and plural", () => {
    const [sp100, , series500] = buildGroutProducts([], { includeReference: true });
    expect(packNoun(sp100, 1)).toBe("epoxy kit");
    expect(packNoun(sp100, 3)).toBe("epoxy kits");
    expect(packNoun(series500, 1)).toBe("bag");
    expect(packNoun(series500, 3)).toBe("bags");
  });
});

describe("form validation", () => {
  const product = { verificationStatus: 'verified', packSizesKg: [5], densityKgPerM3: 1710 };
  const good = { area: "1000", tileLength: "600", tileWidth: "300", tileThickness: "8", jointWidth: "2", wastage: 10, packKg: 5 };
  it("accepts a complete form", () => {
    expect(validateGroutForm(good, product)).toEqual({});
  });
  it("asks for each missing value in plain words", () => {
    const e = validateGroutForm({ ...good, area: "", tileLength: "", tileWidth: "", tileThickness: "", jointWidth: "" }, product);
    expect(e).toEqual({
      area: "Enter the total area.",
      length: "Enter the tile length.",
      width: "Enter the tile width.",
      thickness: "Enter the tile thickness.",
      joint: "Enter the joint width.",
    });
  });
  it("does not treat empty or zero as a valid value", () => {
    expect(validateGroutForm({ ...good, tileThickness: "0" }, product).thickness).toBeTruthy();
    expect(validateGroutForm({ ...good, tileThickness: "." }, product).thickness).toBeTruthy();
  });
  it("applies a product's joint width range when there is one", () => {
    const limited = { ...product, minJointWidthMm: 2, maxJointWidthMm: 10 };
    expect(validateGroutForm({ ...good, jointWidth: "1" }, limited).joint).toMatch(/supported by this grout.*2–10 mm/);
    expect(validateGroutForm({ ...good, jointWidth: "12" }, limited).joint).toMatch(/supported by this grout/);
    expect(validateGroutForm({ ...good, jointWidth: "5" }, limited).joint).toBeUndefined();
  });
  it("rejects an unsupported pack size, a joint wider than the tile and bad wastage", () => {
    expect(validateGroutForm({ ...good, packKg: 7 }, product).pack).toBeTruthy();
    expect(validateGroutForm({ ...good, jointWidth: "300" }, product).joint).toBeTruthy();
    expect(validateGroutForm({ ...good, wastage: -1 }, product).wastage).toBeTruthy();
    expect(validateGroutForm({ ...good, wastage: 60 }, product).wastage).toBeTruthy();
  });
  it("blocks a product with no approved density", () => {
    expect(validateGroutForm(good, null).product).toBeTruthy();
    expect(validateGroutForm(good, {...product, verificationStatus:'pending'}).product).toBeTruthy();
    expect(validateGroutForm(good, {...product, colours:['White']}).colour).toBeTruthy();
    expect(validateGroutForm(good, { packSizesKg: [5], densityKgPerM3: null }).product).toMatch(/isn't available/);
  });
  it("parses decimals only", () => {
    expect(parseDecimal("12.5")).toBe(12.5);
    expect(parseDecimal("0.5")).toBe(0.5);
    for (const bad of ["", ".", "abc", "1e3", "-2", "1.2.3", null]) expect(Number.isNaN(parseDecimal(bad))).toBe(true);
  });
});
