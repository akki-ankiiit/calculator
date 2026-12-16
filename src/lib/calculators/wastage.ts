/**
 * Additional material allowance. One policy is applied once, after the net requirement:
 *  - extra (default): total = base × (1 + p)
 *  - loss: a manufacturer defines wastage as lost coverage, total = base / (1 − p)
 * They are alternatives and are never combined.
 */
import { type Rational, HUNDRED, ONE, add, div, mul, parseRational, sub, cmp, ZERO } from "./decimal.ts";

export type WastagePolicy = "extra" | "loss";
export const WASTAGE_PRESETS = [0, 5, 10, 15] as const;
export const DEFAULT_WASTAGE_PERCENT = 5;
export const MAX_WASTAGE_PERCENT = 99.99;

export function parseWastage(percentText: string): Rational | null {
  const p = parseRational(percentText === "" ? "0" : percentText);
  if (!p || cmp(p, parseRational(String(MAX_WASTAGE_PERCENT)) as Rational) > 0) return null;
  return p;
}

/** Multiplier applied to the net requirement */
export function allowanceFactor(percent: Rational, policy: WastagePolicy = "extra"): Rational {
  const p = div(percent, HUNDRED);
  return policy === "loss" ? div(ONE, sub(ONE, p)) : add(ONE, p);
}

export function applyAllowance(base: Rational, percent: Rational, policy: WastagePolicy = "extra") {
  const total = mul(base, allowanceFactor(percent, policy));
  return { base, additional: sub(total, base), total };
}
export const isZeroPercent = (p: Rational) => cmp(p, ZERO) === 0;
