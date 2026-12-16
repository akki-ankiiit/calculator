import { type Rational, ZERO, cmp, parseRational } from "./decimal.ts";

export type Input = Record<string, string | undefined>;
export type Errors = Record<string, string>;

/** Field readers that collect one plain-language message per field */
export function reader(x: Input, errors: Errors) {
  const text = (key: string) => String(x[key] ?? "").trim();
  return {
    text,
    has: (key: string) => text(key) !== "",
    positive(key: string, message: string): Rational | null {
      const v = parseRational(x[key]);
      if (!v || cmp(v, ZERO) <= 0) {
        errors[key] = message;
        return null;
      }
      return v;
    },
    nonNegative(key: string, message: string): Rational | null {
      if (text(key) === "") return ZERO;
      const v = parseRational(x[key]);
      if (!v) errors[key] = message;
      return v;
    },
    optionalPositive(key: string, message: string): Rational | null {
      if (text(key) === "") return null;
      const v = parseRational(x[key]);
      if (!v || cmp(v, ZERO) <= 0) {
        errors[key] = message;
        return null;
      }
      return v;
    },
  };
}
export type Reader = ReturnType<typeof reader>;
