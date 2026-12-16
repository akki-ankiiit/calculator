/**
 * Tile adhesive. Two alternative bases, never combined:
 *  A) consumption rate:  per m² = T × C, with T the effective bed (bed + back butter)
 *  B) coverage per pack at a stated reference bed: per m² = pack / coverage
 * A trowel notch size is not a bed thickness, so tile size never changes the maths.
 */
import { cmp, div, mul, add, type Rational } from "./decimal.ts";
import type { KindContext, PerArea } from "./kinds.ts";

export function adhesive({ rd, errors, pack, x }: KindContext): PerArea | null {
  const mm = rd.positive("mm", "Enter the bed thickness.");
  const method = rd.text("applicationMethod") || "single";
  if (!["single", "back-butter", "double"].includes(method)) errors.applicationMethod = "Choose how the adhesive is applied.";
  const rateText = rd.text("kgM2Mm");
  const coverText = rd.text("coverageM2PerPack");

  if (rateText && coverText) {
    errors.coverageM2PerPack = "Use either a consumption rate or a coverage per pack, not both.";
    return null;
  }
  if (coverText) {
    const low = rd.positive("coverageM2PerPack", "Enter the coverage per pack.");
    const high = rd.optionalPositive("coverageM2PerPackMax", "Enter the upper coverage, or leave it blank.");
    const ref = rd.positive("referenceMm", "Enter the bed the coverage was measured at.");
    if (method !== "single") errors.applicationMethod = "Coverage per pack already covers the stated application. Use a consumption rate for back buttering.";
    if (mm && ref && cmp(mm, ref) !== 0) errors.mm = "Coverage per pack is only valid at its reference bed. Use a consumption rate for another bed.";
    if (low && high && cmp(high, low) < 0) errors.coverageM2PerPackMax = "The upper coverage must not be below the lower one.";
    if (errors.mm || errors.applicationMethod || errors.coverageM2PerPackMax || !low || !pack) return null;
    const perHigh = div(pack, low);
    return { basis: "chart", perHigh, perLow: high ? div(pack, high) : perHigh, thicknessMm: mm ?? undefined };
  }

  const rate = rd.positive("kgM2Mm", "Enter the consumption in kg/m²/mm.");
  const rateMax = rd.optionalPositive("kgM2MmMax", "Enter the upper consumption, or leave it blank.");
  if (rate && rateMax && cmp(rateMax, rate) < 0) errors.kgM2MmMax = "The upper consumption must not be below the lower one.";
  let thickness: Rational | null = mm;
  if (method !== "single") {
    const butter = rd.positive("backButterMm", "Enter the back-butter thickness.");
    thickness = mm && butter ? add(mm, butter) : null;
  }
  if (!thickness || !rate || errors.kgM2MmMax) return null;
  const perLow = mul(thickness, rate);
  return { basis: "rate", perLow, perHigh: rateMax ? mul(thickness, rateMax) : perLow, thicknessMm: thickness };
}
