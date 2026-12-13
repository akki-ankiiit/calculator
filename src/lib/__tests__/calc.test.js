import { describe, expect, it } from "vitest";
import { estimateBags, isValidArea } from "../calc.js";

const base = { bedMm: 4, wastagePct: 5, kgPerSqmPerMm: 1.5, bagKg: 20 };

describe("estimateBags", () => {
  it("an exact multiple of the bag size does not gain a bag", () => {
    // 1,000 m² × 4 mm × 1.5 × 1.05 = 6,300 kg = exactly 315 bags
    expect(estimateBags({ ...base, area: 1000, unit: "sqm" })).toMatchObject({ kg: expect.closeTo(6300, 6), bags: 315 });
  });
  it("converts square feet exactly", () => {
    const r = estimateBags({ ...base, area: 1200, unit: "sqft" });
    expect(r.areaM2).toBeCloseTo(111.483648, 6);
    expect(r.kg).toBeCloseTo(702.346982, 5);
    expect(r.bags).toBe(36); // 35.12 rounds up
  });
  it("rounds up as soon as there is any material over a whole bag", () => {
    expect(estimateBags({ ...base, wastagePct: 0, area: 3.4, unit: "sqm" }).bags).toBe(2); // 20.4 kg
    expect(estimateBags({ ...base, wastagePct: 0, area: 3.3, unit: "sqm" }).bags).toBe(1); // 19.8 kg
  });
  it("wastage and bed thickness scale the result", () => {
    const a = estimateBags({ ...base, wastagePct: 0, area: 100, unit: "sqm" });
    const b = estimateBags({ ...base, wastagePct: 10, area: 100, unit: "sqm" });
    const c = estimateBags({ ...base, wastagePct: 0, bedMm: 8, area: 100, unit: "sqm" });
    expect(b.kg).toBeCloseTo(a.kg * 1.1, 6);
    expect(c.kg).toBeCloseTo(a.kg * 2, 6);
  });
  it("no area, no bags", () => {
    expect(estimateBags({ ...base, area: "", unit: "sqft" }).bags).toBe(0);
  });
});

describe("isValidArea", () => {
  it("accepts positive areas up to the limit", () => {
    expect(isValidArea("12.5")).toBe(true);
    expect(isValidArea("1000000")).toBe(true);
  });
  it("rejects empty, zero, negative and oversized values", () => {
    for (const v of ["", "0", "-4", "1000001", "abc"]) expect(isValidArea(v)).toBe(false);
  });
});
