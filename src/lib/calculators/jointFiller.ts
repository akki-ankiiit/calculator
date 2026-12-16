/**
 * Joint filler for tile grout (cementitious) and epoxy grout. Three separate pure
 * formulas, chosen per product and never averaged. L, W tile size, D filled depth,
 * J joint width, all mm. The result is litres of joint per m² of tiled area.
 *   mykl    D·J·(L+W) / ((L+J)(W+J))      MYK workbook, kept for compatibility
 *   grid    D·[1 − L·W/((L+J)(W+J))]      exact repeating grid with joint intersections
 *   nominal D·J·(L+W) / (L·W)             nominal tile size (the MAPEI style)
 * Cementitious grout uses dry-powder kg per litre of filled joint, epoxy the total mixed
 * kit kg per litre of usable mixed material. Different colours are never pooled.
 */
import { add, cmp, div, mul, sub, ONE, rat, type Rational } from "./decimal.ts";
import type { KindContext, PerArea } from "./kinds.ts";

export type JointMethod = "mykl" | "grid" | "nominal";
export const JOINT_METHODS: JointMethod[] = ["mykl", "grid", "nominal"];

export function mykl(L: Rational, W: Rational, D: Rational, J: Rational) {
  return div(mul(mul(D, J), add(L, W)), mul(add(L, J), add(W, J)));
}
export function grid(L: Rational, W: Rational, D: Rational, J: Rational) {
  return mul(D, sub(ONE, div(mul(L, W), mul(add(L, J), add(W, J)))));
}
export function nominal(L: Rational, W: Rational, D: Rational, J: Rational) {
  return div(mul(mul(D, J), add(L, W)), mul(L, W));
}
export const groutVolume = (method: string, L: Rational, W: Rational, D: Rational, J: Rational) =>
  method === "mykl" ? mykl(L, W, D, J) : method === "grid" ? grid(L, W, D, J) : method === "nominal" ? nominal(L, W, D, J) : null;

/** Length of continuous joint one pack fills: litres × 1000 / (J × D), in metres */
export const runningMetresPerPack = (packKg: Rational, kgPerL: Rational, J: Rational, D: Rational) =>
  div(mul(div(packKg, kgPerL), rat(1000n)), mul(J, D));

export function jointFiller({ rd, errors, pack, x }: KindContext): PerArea | null {
  const L = rd.positive("tileLength", "Enter the tile length.");
  const W = rd.positive("tileWidth", "Enter the tile width.");
  const tile = rd.positive("tileThickness", "Enter the tile thickness.");
  const D = rd.positive("jointDepth", "Enter the filled joint depth.");
  const J = rd.positive("jointWidth", "Enter the joint width.");
  const R = rd.positive("kgPerLitre", "Enter the material needed per litre of filled joint.");
  const method = rd.text("jointMethod");
  if (!JOINT_METHODS.includes(method as JointMethod)) errors.jointMethod = "Choose a joint formula.";
  if (L && W && J && (cmp(J, L) >= 0 || cmp(J, W) >= 0)) errors.jointWidth = "The joint must be narrower than the tile.";
  if (D && tile && cmp(D, tile) > 0) errors.jointDepth = "The joint depth cannot be more than the tile thickness.";
  if (!L || !W || !D || !J || !R || errors.jointMethod || errors.jointWidth || errors.jointDepth) return null;

  const volume = groutVolume(method, L, W, D, J) as Rational;
  const per = mul(volume, R);
  return { perLow: per, perHigh: per, basis: "volume", volumePerM2: volume, jointVolumePerM2: volume, jointWidthMm: J, jointDepthMm: D, materialKgPerL: R };
}
