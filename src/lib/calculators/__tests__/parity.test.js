import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { calculate } from "../index.ts";

// Reads the research kit directly. These files are test inputs only: they are never
// imported by application code and never shipped.
const kit = (name) => readFileSync(new URL(`../../../../research/coverage-kit/${name}`, import.meta.url), "utf8");
const rows = JSON.parse(kit("synthetic.json"));
const expected = kit("expected.jsonl").trim().split("\n").map((l) => JSON.parse(l));
const catalog = JSON.parse(kit("catalog.json"));
const KIND = { adhesive: "adhesive", epoxy: "epoxy", grout: "grout", cleaner: "cleaner", aac: "aac", plaster: "plaster", screed: "screed" };
const PACKAGE = { adhesive: "Bag", epoxy: "Kit", grout: "Pack", cleaner: "Bottle", aac: "Bag", plaster: "Bag", screed: "Bag" };
const RENAME = {
  length: { aac: "blockLength", grout: "tileLength", epoxy: "tileLength" },
  height: { aac: "blockHeight" },
  wallMm: { aac: "blockThickness" },
  bed: { aac: "horizontalJoint" },
  head: { aac: "verticalJoint" },
  width: { grout: "tileWidth", epoxy: "tileWidth" },
  depth: { grout: "jointDepth", epoxy: "jointDepth" },
  tileMm: { grout: "tileThickness", epoxy: "tileThickness" },
  joint: { grout: "jointWidth", epoxy: "jointWidth" },
  method: { grout: "jointMethod", epoxy: "jointMethod" },
  kgPerL: { grout: "kgPerLitre", epoxy: "kgPerLitre" },
  m2PerL: { cleaner: "m2PerLitre" },
  basis: { cleaner: "coverageBasis" },
  pack: { adhesive: "packSize", epoxy: "packSize", grout: "packSize", cleaner: "packSize", aac: "packSize", plaster: "packSize", screed: "packSize" },
  percent: { adhesive: "wastagePercent", epoxy: "wastagePercent", grout: "wastagePercent", cleaner: "wastagePercent", aac: "wastagePercent", plaster: "wastagePercent", screed: "wastagePercent" },
};

function toCall(row) {
  const kind = KIND[catalog[row.sku].type];
  const x = {};
  for (const [k, v] of Object.entries(row)) {
    if (["sku", "area", "unit", "openings", "mode"].includes(k)) continue;
    x[RENAME[k]?.[kind] ?? k] = String(v);
  }
  // the reference uses decimal area in the stated unit
  const m2 = row.unit === "sqft" ? Number(row.area) * 0.09290304 : Number(row.area);
  return [{ id: row.sku, name: row.sku, kind, packageType: PACKAGE[kind] }, x, { area: { method: "total", area: String(m2) } }];
}

describe("TypeScript engine vs the Python reference (all 11 rows)", () => {
  it("has 11 rows", () => {
    expect(rows).toHaveLength(11);
    expect(expected).toHaveLength(11);
  });
  rows.forEach((row, i) => {
    it(`${row.sku}`, () => {
      const out = calculate(...toCall(row));
      expect(out.ok, JSON.stringify(out.errors)).toBe(true);
      const r = out.result;
      const want = expected[i];
      expect(r.packagesRequired).toBe(want.packs);
      expect(r.materialUnit).toBe(want.unit);
      const pairs = [
        ["netAreaM2", "netM2"],
        ["consumptionPerM2", "perM2"],
        ["baseMaterial", "base"],
        ["totalMaterial", "required"],
        ["purchasedMaterial", "purchase"],
        ["remainingMaterial", "surplus"],
        ["effectiveCoveragePerPackageM2", "adjustedM2PerPack"],
      ];
      for (const [mine, theirs] of pairs) expect(Math.abs(r[mine] - want[theirs]), `${row.sku} ${mine}`).toBeLessThan(1e-8);
    });
  });
});
