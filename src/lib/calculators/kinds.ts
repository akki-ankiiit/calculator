import type { Rational } from "./decimal.ts";
import type { Errors, Input, Reader } from "./validation.ts";

/** What each product family returns before allowance and pack rounding */
export type PerArea = {
  /** material (kg or L) per m² of net area, low and high end of any published range */
  perLow: Rational;
  perHigh: Rational;
  basis: "rate" | "chart" | "volume";
  /** litres of installed material per m², where the method has a volume step */
  volumePerM2?: Rational;
  /** surfaces counted more than once (both faces of a wall) */
  areaMultiplier?: Rational;
  /** extra application area added to the net area (reveals) */
  areaAdd?: Rational;
  /** area defined by the method itself (measured zones) instead of the area section */
  areaOverride?: Rational;
  /** material added once, independent of area (first-course levelling), in kg */
  fixedBase?: Rational;
  /** effective thickness of the layer, mm */
  thicknessMm?: Rational;
  /** blocks per m² of wall (AAC) */
  blocksPerM2?: Rational;
  /** joint volume (L) filled by one kg, or metres of joint per pack, for grout */
  jointVolumePerM2?: Rational;
  jointWidthMm?: Rational;
  jointDepthMm?: Rational;
  materialKgPerL?: Rational;
  /** zone breakdown for the explanation */
  zoneCount?: number;
};

export type KindContext = {
  x: Input;
  rd: Reader;
  errors: Errors;
  pack: Rational | null;
  /** area chosen in the area section, when the method needs it (AAC levelling) */
  wallLengthMm?: Rational | null;
};
