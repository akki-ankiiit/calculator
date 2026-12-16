/**
 * AAC block jointing mortar from a repeating module. One block plus its joints occupies
 * (L + jv) × (H + jh) mm² of wall face, so the mortar share of the face is
 *   1 − L·H / ((L + jv)(H + jh))
 * and litres per m² of projected wall = B × that share, where B is the wall thickness
 * (the block thickness). Projected wall area is used once, never doubled for two faces.
 * Installed mortar yield converts litres to kg.
 */
import { add, cmp, div, mul, parseRational, rat, sub, ONE, ZERO, type Rational } from "./decimal.ts";
import type { KindContext, PerArea } from "./kinds.ts";

export function aacMortar({ rd, errors, wallLengthMm }: KindContext): PerArea | null {
  const L = rd.positive("blockLength", "Enter the block length.");
  const H = rd.positive("blockHeight", "Enter the block height.");
  const B = rd.positive("blockThickness", "Enter the block thickness.");
  const jh = rd.positive("horizontalJoint", "Enter the horizontal joint thickness.");
  let jv: Rational | null = null;
  if (!rd.has("verticalJoint")) errors.verticalJoint = "Enter the vertical joint thickness, or 0 if vertical joints are left unfilled.";
  else jv = rd.nonNegative("verticalJoint", "Enter the vertical joint thickness, or 0.");
  const y = rd.positive("litresPerKg", "Enter the installed mortar per kg.");
  const levelling = rd.nonNegative("firstCourseMm", "Enter the levelling thickness as a number, or leave it blank.");
  if (!L || !H || !B || !jh || !jv || !y) return null;

  const module_ = mul(add(L, jv), add(H, jh));
  const fraction = sub(ONE, div(mul(L, H), module_));
  const litres = mul(B, fraction); // litres per m² of wall
  const per = div(litres, y);

  // First-course levelling bed along the wall length only: length × B × t mm³ ÷ 10⁶ = litres, ÷ yield = kg
  let fixedBase: Rational | undefined;
  if (levelling && cmp(levelling, ZERO) > 0) {
    if (!wallLengthMm || cmp(wallLengthMm, ZERO) <= 0) errors.firstCourseMm = "Enter the wall length to include a levelling bed.";
    else fixedBase = div(div(mul(mul(wallLengthMm, B), levelling), rat(1000000n)), y);
  }
  if (errors.firstCourseMm) return null;
  return {
    perLow: per,
    perHigh: per,
    basis: "volume",
    volumePerM2: litres,
    fixedBase,
    blocksPerM2: div(rat(1000000n), module_),
  };
}
