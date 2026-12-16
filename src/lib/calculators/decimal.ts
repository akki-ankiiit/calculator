/**
 * Exact decimal-safe arithmetic. Values are rational numbers (BigInt over BigInt), so
 * 0.1 + 0.2 is exactly 0.3 and a pack boundary such as 400 kg / 20 kg is never pushed
 * up by floating-point dust. Conversion to JavaScript numbers happens only for display.
 */
export type Rational = { n: bigint; d: bigint };

const DECIMAL = /^(\d+\.?\d*|\.\d+)$/;
const gcd = (a: bigint, b: bigint): bigint => (b === 0n ? a : gcd(b, a % b));

export function rat(n: bigint, d: bigint = 1n): Rational {
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n < 0n ? -n : n, d) || 1n;
  return { n: n / g, d: d / g };
}
export const ZERO = rat(0n);
export const ONE = rat(1n);
export const HUNDRED = rat(100n);

/** "1.25" → 5/4. Returns null for anything that is not a plain non-negative decimal */
export function parseRational(text: unknown): Rational | null {
  const s = String(text ?? "").trim();
  if (!DECIMAL.test(s)) return null;
  const [whole = "0", frac = ""] = s.split(".");
  return rat(BigInt((whole || "0") + frac), 10n ** BigInt(frac.length));
}
export const fromNumber = (n: number): Rational | null => (Number.isFinite(n) && n >= 0 ? parseRational(String(n)) : null);

export const add = (a: Rational, b: Rational) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Rational, b: Rational) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Rational, b: Rational) => rat(a.n * b.n, a.d * b.d);
export const div = (a: Rational, b: Rational) => rat(a.n * b.d, a.d * b.n);
export const cmp = (a: Rational, b: Rational) => {
  const x = a.n * b.d;
  const y = b.n * a.d;
  return x < y ? -1 : x > y ? 1 : 0;
};
export const isPositive = (a: Rational) => a.n > 0n;
export const ceilInt = (a: Rational) => (a.n + a.d - 1n) / a.d;
export const sum = (list: Rational[]) => list.reduce(add, ZERO);

export const toNumber = (a: Rational) => Number(a.n / a.d) + Number(a.n % a.d) / Number(a.d);

/** Decimal text of a rational, rounded half up to `digits` places, without trailing zeros */
export function toDecimalText(a: Rational, digits = 6): string {
  const scale = 10n ** BigInt(digits);
  const scaled = (a.n * scale * 2n + a.d) / (a.d * 2n);
  const whole = scaled / scale;
  const frac = String(scaled % scale).padStart(digits, "0").replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : String(whole);
}
