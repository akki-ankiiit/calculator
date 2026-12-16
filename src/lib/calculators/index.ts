import {
  type Rational, HUNDRED, ONE, ZERO, add, ceilInt, cmp, div, mul, parseRational, rat, sub, toNumber,
} from "./decimal.ts";
import { type AreaSpec, computeArea } from "./area.ts";
import { adhesive } from "./adhesive.ts";
import { aacMortar } from "./aacMortar.ts";
import { epoxyGrout } from "./epoxy.ts";
import { jointFiller, runningMetresPerPack } from "./jointFiller.ts";
import { plaster } from "./plaster.ts";
import { type Zone, screed } from "./screed.ts";
import { tileCleaner } from "./tileCleaner.ts";
import { packsFor } from "./packaging.ts";
import { type WastagePolicy, allowanceFactor, parseWastage } from "./wastage.ts";
import { SQFT_TO_SQM } from "./units.ts";
import { type Input, reader } from "./validation.ts";
import type { KindContext, PerArea } from "./kinds.ts";
import type { CalculationKind, CalculationResult, CoverageResult, Fail, MaterialUnit, Outcome } from "./types.ts";

export * from "./decimal.ts";
export * from "./units.ts";
export * from "./wastage.ts";
export * from "./packaging.ts";
export * from "./area.ts";
export * from "./types.ts";
export { groutVolume, mykl, grid, nominal, runningMetresPerPack, JOINT_METHODS } from "./jointFiller.ts";
export type { Input } from "./validation.ts";

export const FORMULA_VERSION = "coverage-engine-v2";

/** Everything a calculator needs besides the measurements typed by the person */
export type ProductMath = {
  id: string;
  name: string;
  kind: CalculationKind;
  packageType: string;
};
export type CalcOptions = {
  area?: AreaSpec;
  zones?: Zone[];
  policy?: WastagePolicy;
};

const UNIT: Record<CalculationKind, MaterialUnit> = { adhesive: "kg", screed: "kg", plaster: "kg", aac: "kg", grout: "kg", epoxy: "kg", cleaner: "L" };
const fn: Record<CalculationKind, (c: KindContext, zones?: Zone[]) => PerArea | null> = {
  adhesive,
  screed,
  plaster,
  aac: aacMortar,
  grout: jointFiller,
  epoxy: epoxyGrout,
  cleaner: tileCleaner,
};
const PACK_ERROR: Record<MaterialUnit, string> = { kg: "Enter the pack size in kg.", L: "Enter the bottle size in litres." };

/** Reads the shared inputs and runs the product family's own per-area formula */
function prepare(product: ProductMath, x: Input, opts: CalcOptions) {
  const errors: Record<string, string> = {};
  const rd = reader(x, errors);
  const unit = UNIT[product.kind];
  const pack = rd.positive("packSize", PACK_ERROR[unit]);
  const percent = parseWastage(rd.text("wastagePercent") === "" ? "5" : rd.text("wastagePercent"));
  if (!percent) errors.wastagePercent = "Enter an additional allowance from 0 up to less than 100.";
  const policy = opts.policy ?? "extra";

  // The wall length is only needed for the AAC first-course bed
  const wallLength = parseRational(x.wallLengthMm);
  const per = fn[product.kind]({ x, rd, errors, pack, wallLengthMm: wallLength }, opts.zones);
  return { errors, pack, percent, policy, per, unit };
}

const toOutcome = (total: Rational, pack: Rational, per: Rational, factor: Rational): Outcome => {
  const p = packsFor(total, pack);
  return {
    totalMaterial: toNumber(total),
    packagesRequired: Number(p.packs),
    purchasedMaterial: toNumber(p.purchased),
    remainingMaterial: toNumber(p.remaining),
    coveragePerPackageM2: toNumber(div(pack, mul(per, factor))),
  };
};

export const fraction = (a: Rational) => `${a.n}/${a.d}`;
export const parseFraction = (s: string): Rational | null => {
  const m = /^(\d+)\/(\d+)$/.exec(s);
  return m ? rat(BigInt(m[1]), BigInt(m[2])) : null;
};

/** How much material do I need? */
export function calculate(product: ProductMath, x: Input, opts: CalcOptions = {}): { ok: true; result: CalculationResult } | Fail {
  const { errors, pack, percent, policy, per, unit } = prepare(product, x, opts);

  let area: ReturnType<typeof computeArea> | null = null;
  if (per?.areaOverride) area = { ok: true, gross: per.areaOverride, excluded: ZERO, net: per.areaOverride };
  else {
    area = computeArea(opts.area ?? {});
    if (!area.ok) Object.assign(errors, area.errors);
  }
  if (Object.keys(errors).length || !per || !pack || !percent || !area || !area.ok) return { ok: false, errors };

  const factor = allowanceFactor(percent, policy);
  const surface = per.areaMultiplier ? mul(area.net, per.areaMultiplier) : area.net;
  const applied = per.areaAdd ? add(surface, per.areaAdd) : surface;
  const fixed = per.fixedBase ?? ZERO;
  const baseHigh = add(mul(applied, per.perHigh), fixed);
  const baseLow = add(mul(applied, per.perLow), fixed);
  const totalHigh = mul(baseHigh, factor);
  const high = toOutcome(totalHigh, pack, per.perHigh, factor);
  const range = cmp(per.perLow, per.perHigh) === 0 ? null : { low: toOutcome(mul(baseLow, factor), pack, per.perLow, factor), high };

  const netM2 = toNumber(applied);
  const coverage = toNumber(div(pack, per.perHigh));
  const jointOk = per.jointWidthMm && per.jointDepthMm && per.materialKgPerL;
  const running = jointOk ? toNumber(runningMetresPerPack(pack, per.materialKgPerL as Rational, per.jointWidthMm as Rational, per.jointDepthMm as Rational)) : null;
  const packsExact = packsFor(totalHigh, pack);

  const result: CalculationResult = {
    productId: product.id,
    productName: product.name,
    kind: product.kind,
    netAreaM2: netM2,
    netAreaSqFt: netM2 / Number(SQFT_TO_SQM),
    consumptionPerM2: toNumber(per.perHigh),
    baseMaterial: toNumber(baseHigh),
    additionalMaterial: toNumber(sub(totalHigh, baseHigh)),
    totalMaterial: high.totalMaterial,
    packageSize: toNumber(pack),
    packagesRequired: high.packagesRequired,
    purchasedMaterial: high.purchasedMaterial,
    remainingMaterial: high.remainingMaterial,
    coveragePerPackageM2: coverage,
    coveragePerPackageSqFt: coverage / Number(SQFT_TO_SQM),
    effectiveCoveragePerPackageM2: high.coveragePerPackageM2,
    materialUnit: unit,
    packageType: product.packageType,
    formulaVersion: FORMULA_VERSION,
    wastagePercent: toNumber(percent),
    wastagePolicy: policy,
    range,
    thicknessMm: per.thicknessMm ? toNumber(per.thicknessMm) : null,
    volumeLitres: per.volumePerM2 ? toNumber(mul(applied, per.volumePerM2)) : null,
    volumePerM2: per.volumePerM2 ? toNumber(per.volumePerM2) : null,
    blocks: per.blocksPerM2 ? Number(ceilInt(mul(area.net, per.blocksPerM2))) : null,
    runningMetresPerPack: running,
    runningFeetPerPack: running === null ? null : running / 0.3048,
    grossAreaM2: toNumber(area.gross),
    excludedAreaM2: toNumber(area.excluded),
    exactTotal: fraction(totalHigh),
    exactPack: fraction(pack),
  };
  void packsExact;
  return { ok: true, result };
}

/**
 * How much area can I cover? Uses the same per-area formula as calculate(), so the two
 * directions agree: calculating the area returned here needs no more than these packs.
 */
export function calculateCoverage(product: ProductMath, x: Input, opts: CalcOptions = {}): { ok: true; result: CoverageResult } | Fail {
  const { errors, pack, percent, policy, per, unit } = prepare(product, x, opts);
  const countText = String(x.packages ?? "").trim();
  const count = parseRational(countText);
  if (!count || count.d !== 1n || cmp(count, ONE) < 0) errors.packages = "Enter a whole number of packs.";
  if (per?.areaOverride) errors.area = "Coverage cannot be worked out for measured zones.";
  if (Object.keys(errors).length || !per || !pack || !percent || !count) return { ok: false, errors };

  const available = mul(count, pack);
  const usable = div(available, allowanceFactor(percent, policy));
  const afterFixed = sub(usable, per.fixedBase ?? ZERO);
  if (cmp(afterFixed, ZERO) <= 0) return { ok: false, errors: { packages: "These packs are not enough for this application." } };
  const surface = div(afterFixed, per.perHigh);
  const mult = per.areaMultiplier ?? ONE;
  const area = sub(div(surface, mult), div(per.areaAdd ?? ZERO, mult));
  if (cmp(area, ZERO) <= 0) return { ok: false, errors: { packages: "These packs are not enough for this application." } };
  const m2 = toNumber(area);
  return {
    ok: true,
    result: {
      productId: product.id,
      productName: product.name,
      packages: Number(count.n),
      packageSize: toNumber(pack),
      availableMaterial: toNumber(available),
      usableMaterial: toNumber(usable),
      coverableAreaM2: m2,
      coverableAreaSqFt: m2 / Number(SQFT_TO_SQM),
      consumptionPerM2: toNumber(per.perHigh),
      wastagePercent: toNumber(percent),
      materialUnit: unit,
      packageType: product.packageType,
      formulaVersion: FORMULA_VERSION,
    },
  };
}

/**
 * Several requirements bought together. Compatible ones (same product, variant, colour,
 * pack, unit and formula version) are added up exactly before one rounding. Different
 * colours or pack sizes are never pooled.
 */
export type Requirement = { result: CalculationResult; variant?: string; colour?: string };
export function combineRequirements(list: Requirement[]) {
  const groups = new Map<string, { first: CalculationResult; variant: string; colour: string; total: Rational; pack: Rational }>();
  for (const { result, variant = "", colour = "" } of list) {
    const total = parseFraction(result.exactTotal) as Rational;
    const pack = parseFraction(result.exactPack) as Rational;
    const key = [result.productId, variant, colour, result.exactPack, result.materialUnit, result.formulaVersion].join("|");
    const g = groups.get(key);
    if (g) g.total = add(g.total, total);
    else groups.set(key, { first: result, variant, colour, total, pack });
  }
  return [...groups.values()].map((g) => {
    const p = packsFor(g.total, g.pack);
    return {
      productId: g.first.productId,
      productName: g.first.productName,
      variant: g.variant,
      colour: g.colour,
      materialUnit: g.first.materialUnit,
      packageType: g.first.packageType,
      totalMaterial: toNumber(g.total),
      packageSize: toNumber(g.pack),
      packagesRequired: Number(p.packs),
      purchasedMaterial: toNumber(p.purchased),
      remainingMaterial: toNumber(p.remaining),
    };
  });
}

/** Mean thickness of a single planar slope: (min + max) / 2, as decimal text */
export function meanThickness(t1: string, t2: string): string | null {
  const a = parseRational(t1);
  const b = parseRational(t2);
  if (!a || !b) return null;
  const m = div(add(a, b), rat(2n));
  const whole = m.n / m.d;
  const frac = String(((m.n % m.d) * 10n ** 12n) / m.d).padStart(12, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : String(whole);
}
void HUNDRED;
