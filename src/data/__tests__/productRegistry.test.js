import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { PRODUCT_CONFIGS, getProductConfig, packSizesOf, materialUnitOf } from "../productRegistry.ts";
import { PRODUCTS } from "../products.js";

const catalog = JSON.parse(readFileSync(new URL("../../../research/coverage-kit/catalog.json", import.meta.url), "utf8"));

describe("product registry", () => {
  it("has the 11 products, matching the research catalogue ids and the displayed catalogue", () => {
    const ids = PRODUCT_CONFIGS.map((p) => p.id).sort();
    expect(ids).toEqual(Object.keys(catalog).sort());
    expect(PRODUCTS.map((p) => p.id).sort()).toEqual(ids);
    expect(getProductConfig("infinity").name).toMatch(/Infinia/);
  });

  it.each([
    ["k50", "Tile Adhesive", "Bag", 20],
    ["k60", "Tile Adhesive", "Bag", 20],
    ["k80", "Tile Adhesive", "Bag", 20],
    ["k90", "Tile Adhesive", "Bag", 20],
    ["kamdhenu-x", "Deformable Tile Adhesive", "Bag", 20],
    ["bondure-screed", "Floor Screed", "Bag", 40],
    ["bondure-aac", "Block Jointing Mortar", "Bag", 40],
    ["bondure-plaster", "Ready Mix Plaster", "Bag", 50],
  ])("%s packaging is fixed", (id, category, type, kg) => {
    const p = getProductConfig(id);
    expect(p.category).toBe(category);
    expect(p.packageType).toBe(type);
    expect(p.packageWeightKg).toBe(kg);
    expect(packSizesOf(p)).toEqual([kg]);
  });

  it("keeps the existing grout pack options and package types", () => {
    expect(packSizesOf(getProductConfig("infinity"))).toEqual([5, 1]);
    expect(getProductConfig("infinity").packageType).toBe("Kit");
    expect(packSizesOf(getProductConfig("grout"))).toEqual([1]);
    expect(getProductConfig("grout").packageType).toBe("Pack");
  });

  it("ShineX is a bottle measured in litres", () => {
    const p = getProductConfig("shinex");
    expect(p.packageType).toBe("Bottle");
    expect(materialUnitOf(p)).toBe("L");
    expect(packSizesOf(p)).toEqual([1]);
  });

  it("every product names a formula version and a calculation family", () => {
    for (const p of PRODUCT_CONFIGS) {
      expect(p.formulaVersion).toMatch(/-v\d+$/);
      expect(["adhesive", "screed", "plaster", "aac", "grout", "epoxy", "cleaner"]).toContain(p.kind);
    }
  });

  it("no consumption coefficient comes from a competitor, a synthetic file or the scraper", () => {
    // Bondure products and Kamdhenu X carry no consumption figure at all
    for (const id of ["kamdhenu-x", "bondure-screed", "bondure-plaster", "bondure-aac", "shinex"]) {
      const p = getProductConfig(id);
      expect(p.consumptionKgPerM2PerMm).toBeUndefined();
      expect(p.mixedYieldLitresPerKg).toBeUndefined();
      expect(p.materialKgPerLitre).toBeUndefined();
    }
  });
});

describe("separation of data, maths and screens", () => {
  const files = (dir) =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return f === "__tests__" || f === "locales" ? [] : files(p);
      return /\.(jsx?|tsx?)$/.test(f) ? [p] : [];
    });
  const root = new URL("../../", import.meta.url).pathname;
  const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  it("no production source imports research files, synthetic data or scraper output", () => {
    for (const f of files(root)) expect(strip(readFileSync(f, "utf8")), f).not.toMatch(/synthetic\.json|review\.jsonl|expected\.jsonl|research\/coverage-kit/);
  });
  it("screens and components hold no consumption rate of their own", () => {
    for (const f of [...files(join(root, "screens")), ...files(join(root, "components"))]) {
      expect(strip(readFileSync(f, "utf8")), f).not.toMatch(/(kgM2Mm|consumption\w*)\s*[:=]\s*["']?\d/i);
    }
  });
});
