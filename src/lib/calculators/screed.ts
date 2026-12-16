/**
 * Floor screed on a compacted thickness. The consumption can come from:
 *  rate:    kg per m² per mm        per m² = T × C
 *  density: dry kg per installed m³ per m² = (T / 1000) × D
 *  yield:   installed litres per bag per m² = T / yield × pack
 * A single slope uses the mean of the end thicknesses. Uneven floors use measured zones,
 * combined before the allowance and the pack rounding.
 */
import { add, div, mul, parseRational, rat, sum, cmp, ZERO, type Rational } from "./decimal.ts";
import { mm2ToM2 } from "./units.ts";
import type { KindContext, PerArea } from "./kinds.ts";

export type Zone = { area: string; thickness: string }; // canonical m² and mm

export function screed({ rd, errors, pack, x }: KindContext, zones?: Zone[]): PerArea | null {
  const basis = rd.text("screedBasis") || "rate";
  if (!["rate", "density", "yield"].includes(basis)) errors.screedBasis = "Choose how the consumption is given.";

  // Effective thickness: uniform, sloping or measured zones
  let thickness: Rational | null = null;
  let areaOverride: Rational | undefined;
  const shape = rd.text("floorShape") || "uniform";
  if (zones?.length) {
    const areas: Rational[] = [];
    const weighted: Rational[] = [];
    zones.forEach((z, i) => {
      const a = parseRational(z.area);
      const t = parseRational(z.thickness);
      if (!a || cmp(a, ZERO) <= 0 || !t || cmp(t, ZERO) <= 0) errors[`zone${i}`] = "Enter each zone's area and thickness.";
      else {
        areas.push(a);
        weighted.push(mul(a, t));
      }
    });
    if (!Object.keys(errors).some((k) => k.startsWith("zone")) && areas.length) {
      areaOverride = sum(areas);
      thickness = div(sum(weighted), areaOverride);
    }
  } else if (shape === "sloping") {
    const lo = rd.positive("mmMin", "Enter the thinnest point.");
    const hi = rd.positive("mmMax", "Enter the thickest point.");
    if (lo && hi && cmp(hi, lo) < 0) errors.mmMax = "The thickest point must not be below the thinnest.";
    if (lo && hi && !errors.mmMax) thickness = div(add(lo, hi), rat(2n));
  } else {
    thickness = rd.positive("mm", "Enter the screed thickness.");
  }

  let per: Rational | null = null;
  let volume: Rational | undefined;
  if (basis === "rate") {
    const c = rd.positive("kgM2Mm", "Enter the consumption in kg/m²/mm.");
    if (thickness && c) per = mul(thickness, c);
  } else if (basis === "density") {
    const d = rd.positive("kgPerM3", "Enter the dry material in kg per m³.");
    if (thickness && d) {
      volume = thickness;
      per = mul(div(thickness, rat(1000n)), d);
    }
  } else if (basis === "yield") {
    const y = rd.positive("yieldLitresPerBag", "Enter the installed litres per bag.");
    if (thickness && y && pack) {
      volume = thickness;
      per = mul(div(thickness, y), pack);
    }
  }
  if (!per || errors.screedBasis || Object.keys(errors).some((k) => k.startsWith("zone"))) return null;
  return { perLow: per, perHigh: per, basis: basis === "rate" ? "rate" : "volume", volumePerM2: volume, thicknessMm: thickness ?? undefined, areaOverride, zoneCount: zones?.length };
}
