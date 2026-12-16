/**
 * Tile cleaner. Coverage can be stated for the concentrate or for the prepared solution:
 *   concentrate:  litres = area × passes / coverage
 *   solution:     solution litres = area × passes / coverage, concentrate = that / (1 + N)
 * where N is parts water to one part concentrate. Dilution is applied once, only on the
 * solution basis.
 */
import { add, div, ONE, parseRational, cmp, ZERO } from "./decimal.ts";
import type { KindContext, PerArea } from "./kinds.ts";

export function tileCleaner({ rd, errors }: KindContext): PerArea | null {
  const passes = rd.positive("passes", "Enter the number of passes.");
  if (passes && passes.d !== 1n) errors.passes = "Passes must be a whole number.";
  const cover = rd.positive("m2PerLitre", "Enter the coverage per litre.");
  const basis = rd.text("coverageBasis");
  if (basis !== "concentrate" && basis !== "solution") errors.coverageBasis = "Choose what the coverage is for.";
  const parts = rd.nonNegative("waterParts", "Enter the water parts as a number.");
  if (basis === "solution" && !rd.has("waterParts")) errors.waterParts = "Enter the parts of water to 1 part cleaner.";
  if (basis === "concentrate" && rd.has("waterParts")) errors.waterParts = "Dilution applies only when coverage is for the prepared solution.";
  if (!passes || !cover || !parts || errors.passes || errors.coverageBasis || errors.waterParts) return null;
  let per = div(passes, cover);
  if (basis === "solution") per = div(per, add(ONE, parts));
  return { perLow: per, perHigh: per, basis: "rate" };
}
