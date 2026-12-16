import { type Rational, ceilInt, div, mul, rat, sub, cmp, ZERO } from "./decimal.ts";

/** Whole packs, rounded up only after the complete requirement is known */
export function packsFor(total: Rational, pack: Rational) {
  const packs = cmp(total, ZERO) <= 0 ? 0n : ceilInt(div(total, pack));
  const purchased = mul(rat(packs), pack);
  return { packs, purchased, remaining: sub(purchased, total) };
}
