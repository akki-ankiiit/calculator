import { describe, expect, it } from "vitest";
import {
  calculate, calculateCoverage, combineRequirements, computeArea, packsFor, parseRational, toM2, toMm, fromMm, mm2ToM2,
  allowanceFactor, applyAllowance, editMeasure, reunit, meanThickness, groutVolume, toNumber,
} from "../index.ts";

// Arithmetic test cases only. These coefficients are test inputs, never product data.
const P = (kind, packageType = "Bag") => ({ id: `t-${kind}`, name: `Test ${kind}`, kind, packageType });
const area = (m2) => ({ method: "total", area: String(m2) });
const ok = (r) => {
  expect(r.ok, JSON.stringify(r.errors)).toBe(true);
  return r.result;
};
const near = (a, b, tol = 1e-9) => expect(Math.abs(a - b)).toBeLessThan(tol);

describe("brief test cases", () => {
  it("1 adhesive: 100 m², 3 mm, 1.2 kg/m²/mm, 5 %, 20 kg", () => {
    const r = ok(calculate(P("adhesive"), { mm: "3", kgM2Mm: "1.2", packSize: "20", wastagePercent: "5" }, { area: area(100) }));
    near(r.baseMaterial, 360);
    near(r.additionalMaterial, 18);
    near(r.totalMaterial, 378);
    expect(r.packagesRequired).toBe(19);
    near(r.purchasedMaterial, 380);
    near(r.remainingMaterial, 2);
  });
  it("2 screed: 100 m², 30 mm, 1.9, 5 %, 40 kg", () => {
    const r = ok(calculate(P("screed"), { mm: "30", kgM2Mm: "1.9", packSize: "40", wastagePercent: "5" }, { area: area(100) }));
    near(r.baseMaterial, 5700);
    near(r.additionalMaterial, 285);
    near(r.totalMaterial, 5985);
    expect(r.packagesRequired).toBe(150);
    near(r.purchasedMaterial, 6000);
    near(r.remainingMaterial, 15);
  });
  it("3 plaster: 100 m², 12 mm, 1.6, 5 %, 50 kg", () => {
    const r = ok(calculate(P("plaster"), { mm: "12", kgM2Mm: "1.6", packSize: "50", wastagePercent: "5" }, { area: area(100) }));
    near(r.baseMaterial, 1920);
    near(r.additionalMaterial, 96);
    near(r.totalMaterial, 2016);
    expect(r.packagesRequired).toBe(41);
    near(r.purchasedMaterial, 2050);
    near(r.remainingMaterial, 34);
  });
  it("4 AAC mortar: repeating module, 5 %, 40 kg → 8 bags", () => {
    const r = ok(calculate(P("aac"), { blockLength: "600", blockHeight: "200", blockThickness: "100", horizontalJoint: "3", verticalJoint: "3", litresPerKg: "0.7", packSize: "40", wastagePercent: "5" }, { area: area(100) }));
    expect(r.packagesRequired).toBe(8);
    near(r.volumePerM2, 100 * (1 - (600 * 200) / (603 * 203)), 1e-9);
    near(r.baseMaterial, (100 * 100 * (1 - (600 * 200) / (603 * 203))) / 0.7, 1e-9);
    expect(r.blocks).toBe(Math.ceil((100 * 1e6) / (603 * 203)));
  });
  it("5 grout: MYKL workbook 397.3640058479532 sq ft (legacy factor only in this test)", () => {
    const r = ok(calculate(P("grout", "Kit"), { tileLength: "600", tileWidth: "300", tileThickness: "8", jointDepth: "8", jointWidth: "2", jointMethod: "mykl", kgPerLitre: "1.71", packSize: "5", wastagePercent: "0" }, { area: area(1) }));
    near(r.coveragePerPackageM2 * 10.764, 397.3640058479532, 1e-9);
    near(r.runningMetresPerPack, 182.7485380116959, 1e-9);
    near(r.runningFeetPerPack, 182.7485380116959 / 0.3048, 1e-9);
  });
  it("6 exact bag boundary: 400 kg in 20 kg bags is 20", () => {
    expect(Number(packsFor(parseRational("400"), parseRational("20")).packs)).toBe(20);
  });
  it("7 fractional boundary: 400.001 kg is 21", () => {
    expect(Number(packsFor(parseRational("400.001"), parseRational("20")).packs)).toBe(21);
  });
  it("8 units: 1000 sq ft is 92.90304 m², with no drift on repeated switching", () => {
    expect(toNumber(toM2(parseRational("1000"), "sqft"))).toBe(92.90304);
    let m = editMeasure("1000", "sqft", "area");
    for (let i = 0; i < 20; i++) m = reunit(reunit(m, "sqm", "area"), "sqft", "area");
    expect(m.canonical).toBe("92.90304");
    expect(m.text).toBe("1000");
    const len = editMeasure("12", "in", "length");
    expect(len.canonical).toBe("304.8");
    expect(reunit(len, "ft", "length").text).toBe("1");
    expect(toNumber(fromMm(toMm(parseRational("2.5"), "m"), "cm"))).toBe(250);
  });
  it("9 zero allowance adds nothing", () => {
    const r = ok(calculate(P("adhesive"), { mm: "3", kgM2Mm: "1.2", packSize: "20", wastagePercent: "0" }, { area: area(100) }));
    expect(r.additionalMaterial).toBe(0);
    expect(r.totalMaterial).toBe(r.baseMaterial);
    expect(r.packagesRequired).toBe(18);
  });
  it("10 rooms: 21 kg + 19 kg in 20 kg bags is 40 kg and 2 bags (not 3)", () => {
    const run = (m2) => ok(calculate(P("adhesive"), { mm: "1", kgM2Mm: "1", packSize: "20", wastagePercent: "0" }, { area: area(m2) }));
    const a = run(21);
    const b = run(19);
    expect(a.packagesRequired + b.packagesRequired).toBe(3);
    const [g] = combineRequirements([{ result: a }, { result: b }]);
    near(g.totalMaterial, 40);
    expect(g.packagesRequired).toBe(2);
  });
});

describe("allowance policy", () => {
  it("extra: ×(1+p). loss: ÷(1−p). Never both", () => {
    const p = parseRational("10");
    expect(toNumber(allowanceFactor(p, "extra"))).toBeCloseTo(1.1, 12);
    expect(toNumber(allowanceFactor(p, "loss"))).toBeCloseTo(1 / 0.9, 12);
    const { total } = applyAllowance(parseRational("100"), p, "loss");
    expect(toNumber(total)).toBeCloseTo(111.1111111, 6);
  });
  it("defaults to 5 % extra when no allowance is given", () => {
    const r = ok(calculate(P("adhesive"), { mm: "1", kgM2Mm: "1", packSize: "20" }, { area: area(100) }));
    near(r.totalMaterial, 105);
    expect(r.wastagePolicy).toBe("extra");
  });
  it("the audited adhesive example: 1,000 sq ft, 3 mm, 10 % extra, 20 kg", () => {
    const run = (rate) => ok(calculate(P("adhesive"), { mm: "3", kgM2Mm: rate, packSize: "20", wastagePercent: "10" }, { area: { method: "total", area: "92.90304" } }));
    near(run("1.5").totalMaterial, 459.870048, 1e-6);
    expect(run("1.5").packagesRequired).toBe(23);
    expect(run("1.6").packagesRequired).toBe(25);
  });
  it("the 6-decimal rounding of the old calculator cannot hide a shortfall", () => {
    const r = ok(calculate(P("adhesive"), { mm: "1", kgM2Mm: "1.2", packSize: "20", wastagePercent: "0" }, { area: area("100.000000001") }));
    expect(r.packagesRequired).toBe(7);
  });
});

describe("adhesive details", () => {
  const base = { packSize: "20", wastagePercent: "0" };
  it("back buttering adds the second layer to the bed", () => {
    const r = ok(calculate(P("adhesive"), { ...base, mm: "3", kgM2Mm: "1.2", applicationMethod: "back-butter", backButterMm: "1" }, { area: area(100) }));
    near(r.baseMaterial, 100 * 4 * 1.2);
    expect(r.thicknessMm).toBe(4);
  });
  it("chart coverage: A × pack / coverage, only at its reference bed, never with a rate or back buttering", () => {
    const chart = { ...base, mm: "3", referenceMm: "3", coverageM2PerPack: "5" };
    expect(ok(calculate(P("adhesive"), chart, { area: area(100) })).packagesRequired).toBe(20);
    expect(calculate(P("adhesive"), { ...chart, mm: "4" }, { area: area(100) }).errors.mm).toBeTruthy();
    expect(calculate(P("adhesive"), { ...chart, kgM2Mm: "1.2" }, { area: area(100) }).errors.coverageM2PerPack).toBeTruthy();
    expect(calculate(P("adhesive"), { ...chart, applicationMethod: "back-butter", backButterMm: "1" }, { area: area(100) }).errors.applicationMethod).toBeTruthy();
  });
  it("a coverage range gives min and max packs, and the headline is the upper one", () => {
    const r = ok(calculate(P("adhesive"), { packSize: "20", wastagePercent: "5", mm: "3", referenceMm: "3", coverageM2PerPack: "5.1", coverageM2PerPackMax: "5.6" }, { area: area(92.90304) }));
    expect(r.range.low.packagesRequired).toBe(Math.ceil((92.90304 / 5.6) * 1.05));
    expect(r.range.high.packagesRequired).toBe(Math.ceil((92.90304 / 5.1) * 1.05));
    expect(r.packagesRequired).toBe(r.range.high.packagesRequired);
  });
});

describe("screed", () => {
  const base = { packSize: "40", wastagePercent: "0", kgM2Mm: "1" };
  it("a sloping floor uses the mean thickness", () => {
    const r = ok(calculate(P("screed"), { ...base, floorShape: "sloping", mmMin: "30", mmMax: "50" }, { area: area(10) }));
    near(r.baseMaterial, 10 * 40);
  });
  it("measured zones are combined before allowance and rounding", () => {
    const zones = [{ area: "10", thickness: "30" }, { area: "5", thickness: "60" }];
    const r = ok(calculate(P("screed"), { ...base, wastagePercent: "5" }, { zones }));
    near(r.baseMaterial, 10 * 30 + 5 * 60);
    near(r.totalMaterial, 600 * 1.05);
    expect(r.netAreaM2).toBe(15);
  });
  it("density basis: A × T/1000 × D", () => {
    const r = ok(calculate(P("screed"), { packSize: "40", wastagePercent: "0", mm: "40", screedBasis: "density", kgPerM3: "2000" }, { area: area(100) }));
    near(r.baseMaterial, 100 * 0.04 * 2000);
  });
  it("yield basis: litres A × T over litres per bag", () => {
    const r = ok(calculate(P("screed"), { packSize: "40", wastagePercent: "5", mm: "40", screedBasis: "yield", yieldLitresPerBag: "20" }, { area: area(10) }));
    expect(r.packagesRequired).toBe(Math.ceil((10 * 40 * 1.05) / 20));
    near(r.volumeLitres, 400);
  });
  it("mean thickness helper", () => {
    expect(meanThickness("30", "50")).toBe("40");
    expect(meanThickness("25", "40")).toBe("32.5");
  });
});

describe("plaster", () => {
  const base = { packSize: "50", wastagePercent: "0", kgM2Mm: "1" };
  it("faces multiply the area once, and reveals are added", () => {
    const r = ok(calculate(P("plaster"), { ...base, mm: "10", faces: "2", revealsM2: "3" }, { area: area(100) }));
    near(r.baseMaterial, (100 * 2 + 3) * 10);
  });
  it("coats add their thicknesses, and the coat count is not multiplied again", () => {
    const r = ok(calculate(P("plaster"), { ...base, coats: "12,6" }, { area: area(100) }));
    near(r.baseMaterial, 100 * 18);
    expect(calculate(P("plaster"), { ...base, coats: "12,x" }, { area: area(100) }).errors.coats).toBeTruthy();
  });
  it("coverage per pack only at its reference thickness", () => {
    const x = { packSize: "50", wastagePercent: "0", mm: "12", referenceMm: "12", coverageM2PerPack: "20" };
    expect(ok(calculate(P("plaster"), x, { area: area(100) })).packagesRequired).toBe(5);
    expect(calculate(P("plaster"), { ...x, mm: "15" }, { area: area(100) }).errors.mm).toBeTruthy();
  });
});

describe("AAC mortar", () => {
  const x = { blockLength: "600", blockHeight: "200", blockThickness: "100", horizontalJoint: "3", verticalJoint: "0", litresPerKg: "0.7", packSize: "40", wastagePercent: "0" };
  it("requires the vertical joint to be stated", () => {
    expect(calculate(P("aac"), { ...x, verticalJoint: "" }, { area: area(100) }).errors.verticalJoint).toBeTruthy();
  });
  it("zero vertical joint is allowed and uses less mortar", () => {
    const withHead = ok(calculate(P("aac"), { ...x, verticalJoint: "3" }, { area: area(100) }));
    const noHead = ok(calculate(P("aac"), x, { area: area(100) }));
    expect(noHead.baseMaterial).toBeLessThan(withHead.baseMaterial);
  });
  it("first-course levelling is counted separately and only with a wall length", () => {
    expect(calculate(P("aac"), { ...x, firstCourseMm: "10" }, { area: area(100) }).errors.firstCourseMm).toBeTruthy();
    const a = ok(calculate(P("aac"), x, { area: area(100) }));
    const b = ok(calculate(P("aac"), { ...x, firstCourseMm: "10", wallLengthMm: "10000" }, { area: area(100) }));
    near(b.baseMaterial - a.baseMaterial, (10 * 100 * 10) / 1000 / 0.7, 1e-9);
  });
  it("net area from openings: gross − doors − windows, deducted once", () => {
    const r = ok(calculate(P("aac"), x, { area: { method: "size", length: "10000", width: "3000", openings: [{ width: "1000", height: "2100", count: "2" }, { width: "1200", height: "1200" }] } }));
    near(r.grossAreaM2, 30);
    near(r.excludedAreaM2, 2 * 2.1 + 1.44, 1e-9);
    near(r.netAreaM2, 30 - 2 * 2.1 - 1.44, 1e-9);
  });
});

describe("joint filler", () => {
  const q = parseRational;
  const v = (m) => toNumber(groutVolume(m, q("600"), q("300"), q("8"), q("2")));
  it("nominal ≥ grid ≥ mykl", () => {
    expect(v("nominal")).toBeGreaterThan(v("grid"));
    expect(v("grid")).toBeGreaterThan(v("mykl"));
    near(v("nominal"), 0.08, 1e-12);
  });
  const base = { tileLength: "600", tileWidth: "300", tileThickness: "10", jointDepth: "8", jointWidth: "2", jointMethod: "mykl", kgPerLitre: "1.5", packSize: "5", wastagePercent: "0" };
  it("rejects depth beyond the tile, a joint as wide as the tile and an unknown method", () => {
    expect(calculate(P("grout"), { ...base, jointDepth: "11" }, { area: area(10) }).errors.jointDepth).toBeTruthy();
    expect(calculate(P("grout"), { ...base, jointWidth: "300" }, { area: area(10) }).errors.jointWidth).toBeTruthy();
    expect(calculate(P("grout"), { ...base, jointMethod: "" }, { area: area(10) }).errors.jointMethod).toBeTruthy();
  });
  it("epoxy counts whole kits and different colours are never pooled", () => {
    const a = ok(calculate(P("epoxy", "Kit"), base, { area: area(100) }));
    expect(Number.isInteger(a.packagesRequired)).toBe(true);
    const groups = combineRequirements([{ result: a, colour: "grey" }, { result: a, colour: "white" }, { result: a, colour: "grey" }]);
    expect(groups).toHaveLength(2);
    expect(groups.find((g) => g.colour === "grey").totalMaterial).toBeCloseTo(a.totalMaterial * 2, 9);
  });
});

describe("tile cleaner", () => {
  const base = { packSize: "1", wastagePercent: "0", passes: "2", m2PerLitre: "10" };
  it("concentrate basis is area × passes / coverage", () => {
    const r = ok(calculate(P("cleaner", "Bottle"), { ...base, coverageBasis: "concentrate" }, { area: area(100) }));
    near(r.baseMaterial, 20);
    expect(r.materialUnit).toBe("L");
  });
  it("solution basis dilutes once: ÷ (1 + N)", () => {
    const r = ok(calculate(P("cleaner", "Bottle"), { ...base, coverageBasis: "solution", waterParts: "4" }, { area: area(100) }));
    near(r.baseMaterial, 4);
  });
  it("rejects double dilution, whole passes only", () => {
    expect(calculate(P("cleaner", "Bottle"), { ...base, coverageBasis: "concentrate", waterParts: "4" }, { area: area(100) }).errors.waterParts).toBeTruthy();
    expect(calculate(P("cleaner", "Bottle"), { ...base, passes: "1.5", coverageBasis: "concentrate" }, { area: area(100) }).errors.passes).toBeTruthy();
  });
});

describe("reverse coverage", () => {
  const cases = [
    [P("adhesive"), { mm: "3", kgM2Mm: "1.2", packSize: "20", wastagePercent: "5" }],
    [P("screed"), { mm: "30", kgM2Mm: "1.9", packSize: "40", wastagePercent: "5" }],
    [P("plaster"), { mm: "12", kgM2Mm: "1.6", packSize: "50", wastagePercent: "5", faces: "2" }],
    [P("aac"), { blockLength: "600", blockHeight: "200", blockThickness: "100", horizontalJoint: "3", verticalJoint: "3", litresPerKg: "0.7", packSize: "40", wastagePercent: "5" }],
    [P("cleaner", "Bottle"), { packSize: "1", wastagePercent: "5", passes: "1", m2PerLitre: "10", coverageBasis: "concentrate" }],
  ];
  it.each(cases)("forward and reverse agree for %o", (product, x) => {
    const rev = ok(calculateCoverage(product, { ...x, packages: "12" }));
    // the area that 12 packs cover needs 12 packs, and a hair more area needs 13
    const at = (m2) => ok(calculate(product, x, { area: area(m2) })).packagesRequired;
    expect(at(rev.coverableAreaM2 * (1 - 1e-9))).toBe(12);
    expect(at(rev.coverableAreaM2 * (1 + 1e-6))).toBe(13);
    near(rev.coverableAreaSqFt, rev.coverableAreaM2 / 0.09290304, 1e-9);
  });
  it("rejects zero or fractional packs and zones", () => {
    expect(calculateCoverage(P("adhesive"), { mm: "3", kgM2Mm: "1.2", packSize: "20", packages: "0" }).errors.packages).toBeTruthy();
    expect(calculateCoverage(P("adhesive"), { mm: "3", kgM2Mm: "1.2", packSize: "20", packages: "1.5" }).errors.packages).toBeTruthy();
  });
});

describe("validation", () => {
  const x = { mm: "3", kgM2Mm: "1.2", packSize: "20", wastagePercent: "5" };
  const adh = P("adhesive");
  it("never returns NaN, Infinity or a zero pack count for positive demand", () => {
    const r = ok(calculate(adh, { ...x, mm: "0.001", kgM2Mm: "0.001" }, { area: area("0.001") }));
    expect(r.packagesRequired).toBe(1);
    for (const v of Object.values(r)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
  });
  it.each([
    ["empty area", { area: { method: "total", area: "" } }, "area"],
    ["zero area", { area: area("0") }, "area"],
    ["negative area", { area: area("-5") }, "area"],
    ["too large", { area: area("2000000") }, "area"],
    ["openings ≥ area", { area: { method: "total", area: "10", excluded: "10" } }, "openings"],
  ])("%s", (_, opts, field) => {
    expect(calculate(adh, x, opts).errors[field]).toBeTruthy();
  });
  it.each([
    ["pack size 0", { packSize: "0" }, "packSize"],
    ["pack size empty", { packSize: "" }, "packSize"],
    ["rate 0", { kgM2Mm: "0" }, "kgM2Mm"],
    ["thickness negative", { mm: "-1" }, "mm"],
    ["allowance 100", { wastagePercent: "100" }, "wastagePercent"],
    ["allowance text", { wastagePercent: "abc" }, "wastagePercent"],
  ])("%s", (_, over, field) => {
    expect(calculate(adh, { ...x, ...over }, { area: area(10) }).errors[field]).toBeTruthy();
  });
  it("rooms: needs at least one, and each must be complete", () => {
    expect(computeArea({ method: "rooms", rooms: [] }).errors.rooms).toBeTruthy();
    expect(computeArea({ method: "rooms", rooms: [{ length: "3000" }] }).errors.room0).toBeTruthy();
    const r = computeArea({ method: "rooms", rooms: [{ mode: "size", length: "3000", width: "4000" }, { mode: "area", area: "8" }] });
    near(toNumber(r.net), 20);
  });
  it("converts mm² to m²", () => {
    expect(toNumber(mm2ToM2(parseRational("1000000")))).toBe(1);
  });
});
