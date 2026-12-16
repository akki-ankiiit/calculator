/**
 * One conversion system. Everything is stored in SI: lengths in mm, areas in m², and a
 * 1 m² × 1 mm layer is 1 litre. Conversions use exact decimal factors, so switching
 * units never drifts, because the canonical value is kept and only the display changes.
 */
import { type Rational, div, mul, parseRational, rat, toDecimalText } from "./decimal.ts";

export const SQFT_TO_SQM = "0.09290304";
export const SQM_TO_SQFT = 10.7639104167097; // display only
export const LENGTH_UNITS = ["mm", "cm", "m", "ft", "in"] as const;
export const AREA_UNITS = ["sqft", "sqm"] as const;
export type LengthUnit = (typeof LENGTH_UNITS)[number];
export type AreaUnit = (typeof AREA_UNITS)[number];

/** millimetres per unit, as exact decimals */
const MM_PER: Record<LengthUnit, string> = { mm: "1", cm: "10", m: "1000", ft: "304.8", in: "25.4" };
export const MASS_G_PER: Record<string, string> = { kg: "1000", g: "1" };
export const VOLUME_ML_PER: Record<string, string> = { L: "1000", mL: "1" };
export const LITRES_PER_M3 = 1000;

const r = (s: string) => parseRational(s) as Rational;

/** Value in the given length unit → exact millimetres */
export const toMm = (value: Rational, unit: LengthUnit) => mul(value, r(MM_PER[unit]));
export const fromMm = (mm: Rational, unit: LengthUnit) => div(mm, r(MM_PER[unit]));
/** Value in the given area unit → exact m² */
export const toM2 = (value: Rational, unit: AreaUnit) => (unit === "sqft" ? mul(value, r(SQFT_TO_SQM)) : value);
export const fromM2 = (m2: Rational, unit: AreaUnit) => (unit === "sqft" ? div(m2, r(SQFT_TO_SQM)) : m2);
/** mm × mm → m² */
export const mm2ToM2 = (mm2: Rational) => div(mm2, rat(1000000n));

export const sqftFromM2 = (m2: number) => m2 / Number(SQFT_TO_SQM);

/**
 * A typed measurement. `text` is what the person sees and edits, `canonical` is the exact
 * value in mm (lengths) or m² (areas). The canonical value only changes when the text is
 * edited, so unit switches and repeated switches keep the same physical quantity.
 */
export type Measure = { text: string; canonical: string };
export const emptyMeasure: Measure = { text: "", canonical: "" };

function canonicalOf(text: string, unit: LengthUnit | AreaUnit, kind: "length" | "area"): string {
  const v = parseRational(text);
  if (!v) return "";
  return toDecimalText(kind === "length" ? toMm(v, unit as LengthUnit) : toM2(v, unit as AreaUnit), 12);
}
export const editMeasure = (text: string, unit: LengthUnit | AreaUnit, kind: "length" | "area"): Measure => ({
  text,
  canonical: canonicalOf(text, unit, kind),
});
export function reunit(m: Measure, unit: LengthUnit | AreaUnit, kind: "length" | "area"): Measure {
  const v = parseRational(m.canonical);
  if (!v) return m;
  const shown = kind === "length" ? fromMm(v, unit as LengthUnit) : fromM2(v, unit as AreaUnit);
  return { text: toDecimalText(shown, 5), canonical: m.canonical };
}
