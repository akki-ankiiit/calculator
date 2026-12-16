/**
 * Ready-mix plaster. Material = Σ over coats of (area × thickness × consumption). Entering
 * one combined thickness or a list of coats are alternatives: the coat count is never
 * multiplied again. Identical wall faces multiply the area, and reveals are added as
 * their own area. A coverage per pack is valid only at its reference thickness.
 */
import { add, cmp, div, mul, parseRational, sum, type Rational, ONE, ZERO } from "./decimal.ts";
import type { KindContext, PerArea } from "./kinds.ts";

export function plaster({ rd, errors, pack }: KindContext): PerArea | null {
  let thickness: Rational | null = null;
  if (rd.has("coats")) {
    const parts = rd.text("coats").split(",").map((s) => parseRational(s.trim()));
    if (parts.some((p) => !p || cmp(p, ZERO) <= 0)) errors.coats = "Enter each coat thickness as a positive number.";
    else thickness = sum(parts as Rational[]);
  } else {
    thickness = rd.positive("mm", "Enter the plaster thickness.");
  }

  const facesText = rd.text("faces") || "1";
  const faces = parseRational(facesText);
  if (!faces || faces.d !== 1n || cmp(faces, ONE) < 0) errors.faces = "Enter a whole number of faces.";
  const reveals = rd.nonNegative("revealsM2", "Enter the reveal area as a number, or leave it blank.");

  const mult = faces && !errors.faces ? faces : undefined;
  const common = { areaMultiplier: mult, areaAdd: reveals && cmp(reveals, ZERO) > 0 ? reveals : undefined };

  const coverText = rd.text("coverageM2PerPack");
  const rateText = rd.text("kgM2Mm");
  if (coverText && rateText) {
    errors.coverageM2PerPack = "Use either a consumption rate or a coverage per pack, not both.";
    return null;
  }
  if (coverText) {
    const cover = rd.positive("coverageM2PerPack", "Enter the coverage per pack.");
    const ref = rd.positive("referenceMm", "Enter the thickness the coverage was measured at.");
    if (thickness && ref && cmp(thickness, ref) !== 0) errors.mm = "Coverage per pack is only valid at its reference thickness.";
    if (!cover || !pack || errors.mm || errors.coats || errors.faces) return null;
    const per = div(pack, cover);
    return { perLow: per, perHigh: per, basis: "chart", thicknessMm: thickness ?? undefined, ...common };
  }
  const rate = rd.positive("kgM2Mm", "Enter the consumption in kg/m²/mm.");
  if (!thickness || !rate || errors.coats || errors.faces || errors.revealsM2) return null;
  const per = mul(thickness, rate);
  return { perLow: per, perHigh: per, basis: "rate", thicknessMm: thickness, ...common };
}
