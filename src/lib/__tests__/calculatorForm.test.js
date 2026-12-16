import { describe, expect, it } from "vitest";
import { changeAreaUnit, changeLengthUnit, initialState, measureFrom, run, wastagePercentOf } from "../calculatorForm.js";
import { PRODUCT_CONFIGS } from "../../data/productRegistry.ts";

const area = (s, text, unit = "sqft") => ({ ...s, areaUnit: unit, area: measureFrom(text, { ...s, areaUnit: unit }, "area") });
const withV = (s, patch) => ({ ...s, v: { ...s.v, ...patch } });

describe("form state", () => {
  it("starts at 5 % additional material and in square feet / mm", () => {
    const s = initialState("k50");
    expect(wastagePercentOf(s)).toBe("5");
    expect(s.areaUnit).toBe("sqft");
    expect(s.lengthUnit).toBe("mm");
    expect(s.packSize).toBe(20);
  });
  it("pre-fills only the figures that already exist, and nothing for the others", () => {
    expect(initialState("k60").v.kgM2Mm).toBe("1.5");
    expect(initialState("k80").v.kgM2Mm).toBe("1.6");
    for (const id of ["kamdhenu-x", "bondure-screed", "bondure-plaster"]) expect(initialState(id).v.kgM2Mm).toBe("");
    expect(initialState("bondure-aac").v.litresPerKg).toBe("");
    expect(initialState("shinex").v.m2PerLitre).toBe("");
  });
  it("switching area unit keeps the physical quantity, however often it is switched", () => {
    let s = area(initialState("k50"), "1000");
    const a = run(s, "K50").result;
    for (let i = 0; i < 25; i++) s = changeAreaUnit(changeAreaUnit(s, "sqm"), "sqft");
    expect(s.area.text).toBe("1000");
    const b = run(s, "K50").result;
    expect(b.netAreaM2).toBe(a.netAreaM2);
    expect(a.netAreaM2).toBe(92.90304);
    const m = run(changeAreaUnit(s, "sqm"), "K50").result;
    expect(m.netAreaM2).toBe(92.90304);
    expect(m.packagesRequired).toBe(a.packagesRequired);
  });
  it("switching length unit keeps millimetres exact", () => {
    let s = initialState("grout");
    s = changeLengthUnit(s, "in");
    expect(s.v.tileThickness.text).toBe("0.31496");
    expect(s.v.tileThickness.canonical).toBe("8");
    s = changeLengthUnit(changeLengthUnit(s, "ft"), "mm");
    expect(s.v.tileThickness.text).toBe("8");
  });
  it("sizing by length × width and by rooms agree with a typed total", () => {
    const base = withV(initialState("k50"), {});
    const total = run({ ...base, areaMethod: "total", areaUnit: "sqm", area: measureFrom("12", { ...base, areaUnit: "sqm" }, "area") }, "K50").result;
    const size = run({ ...base, areaMethod: "size", length: measureFrom("4", { ...base, lengthUnit: "m" }, "length"), width: measureFrom("3", { ...base, lengthUnit: "m" }, "length") }, "K50").result;
    expect(size.netAreaM2).toBe(total.netAreaM2);
  });
});

describe("every product runs through the form", () => {
  const ready = {
    k50: (s) => area(s, "1000"),
    k60: (s) => area(s, "1000"),
    k80: (s) => area(s, "1000"),
    k90: (s) => area(s, "1000"),
    "kamdhenu-x": (s) => withV(area(s, "1000"), { kgM2Mm: "1.2" }),
    grout: (s) => area(s, "500"),
    infinity: (s) => area(s, "500"),
    "bondure-screed": (s) => withV(area(s, "100", "sqm"), { mm: measureFrom("30", s, "length"), kgM2Mm: "1.9" }),
    "bondure-aac": (s) => withV(area(s, "100", "sqm"), { horizontalJoint: measureFrom("3", s, "length"), verticalJoint: measureFrom("3", s, "length"), litresPerKg: "0.7" }),
    "bondure-plaster": (s) => withV(area(s, "100", "sqm"), { mm: measureFrom("12", s, "length"), kgM2Mm: "1.6" }),
    shinex: (s) => withV(area(s, "100", "sqm"), { m2PerLitre: "10" }),
  };
  it.each(PRODUCT_CONFIGS.map((p) => p.id))("%s", (id) => {
    const out = run(ready[id](initialState(id)), id);
    expect(out.ok, JSON.stringify(out.errors)).toBe(true);
    for (const v of Object.values(out.result)) if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
    expect(out.result.packagesRequired).toBeGreaterThanOrEqual(1);
  });
  it("a product with no consumption figure asks for one instead of guessing", () => {
    const s = area(initialState("bondure-plaster"), "100", "sqm");
    const out = run(withV(s, { mm: measureFrom("12", s, "length") }), "x");
    expect(out.ok).toBe(false);
    expect(out.errors.kgM2Mm).toBeTruthy();
  });
  it("Bondure packaging flows into the result", () => {
    const s = ready["bondure-plaster"](initialState("bondure-plaster"));
    const r = run(s, "WallStark").result;
    expect(r.packageSize).toBe(50);
    expect(r.packageType).toBe("Bag");
    expect(run(ready["bondure-screed"](initialState("bondure-screed")), "Screed").result.packageSize).toBe(40);
  });
  it("reverse mode returns an area for the same inputs", () => {
    const s = { ...area(initialState("k50"), "1"), mode: "cover", packages: "12" };
    const out = run(s, "K50");
    expect(out.ok).toBe(true);
    // 12 bags × 20 kg ÷ 1.05 ÷ (3 mm × 1.5 kg/m²/mm)
    expect(out.result.coverableAreaM2).toBeCloseTo((12 * 20) / 1.05 / 4.5, 9);
  });
  it("uneven screed zones are rejected in reverse mode", () => {
    const s = { ...initialState("bondure-screed"), mode: "cover", packages: "5" };
    expect(run(withV(s, { floorShape: "uneven", kgM2Mm: "1.9" }), "S").ok).toBe(false);
  });
});
