/**
 * Application area. Three ways to describe it, all in canonical SI (areas in m², lengths
 * in mm): a total, a length × width, or a list of rooms. Openings and other excluded
 * surfaces are deducted once from the gross total, and the net area must stay positive.
 */
import { type Rational, ZERO, cmp, mul, parseRational, sub, sum, toNumber } from "./decimal.ts";
import { mm2ToM2 } from "./units.ts";

export const MAX_AREA_M2 = 1000000;

export type Opening = { width: string; height: string; count?: string };
export type Room = { mode?: "area" | "size"; area?: string; length?: string; width?: string };
export type AreaSpec = {
  method?: "total" | "size" | "rooms";
  area?: string; // total, canonical m²
  length?: string; // canonical mm
  width?: string; // canonical mm
  rooms?: Room[];
  openings?: Opening[];
  excluded?: string; // canonical m²
};
export type AreaResult =
  | { ok: true; gross: Rational; excluded: Rational; net: Rational }
  | { ok: false; errors: Record<string, string> };

const pos = (t: string | undefined) => {
  const v = parseRational(t);
  return v && cmp(v, ZERO) > 0 ? v : null;
};

export function computeArea(spec: AreaSpec): AreaResult {
  const errors: Record<string, string> = {};
  const method = spec.method ?? "total";
  let gross: Rational | null = null;

  if (method === "total") {
    gross = pos(spec.area);
    if (!gross) errors.area = "Enter the total area.";
  } else if (method === "size") {
    const l = pos(spec.length);
    const w = pos(spec.width);
    if (!l) errors.length = "Enter the length.";
    if (!w) errors.width = "Enter the width.";
    if (l && w) gross = mm2ToM2(mul(l, w));
  } else {
    const rooms = spec.rooms ?? [];
    const parts: Rational[] = [];
    rooms.forEach((room, i) => {
      if ((room.mode ?? "size") === "area") {
        const a = pos(room.area);
        if (!a) errors[`room${i}`] = "Enter the room area.";
        else parts.push(a);
      } else {
        const l = pos(room.length);
        const w = pos(room.width);
        if (!l || !w) errors[`room${i}`] = "Enter the room length and width.";
        else parts.push(mm2ToM2(mul(l, w)));
      }
    });
    if (!rooms.length) errors.rooms = "Add at least one room.";
    else if (!Object.keys(errors).length) gross = sum(parts);
  }

  const deductions: Rational[] = [];
  (spec.openings ?? []).forEach((o, i) => {
    if (!String(o.width ?? "").trim() && !String(o.height ?? "").trim()) return; // an untouched row
    const w = pos(o.width);
    const h = pos(o.height);
    const count = String(o.count ?? "").trim() === "" ? parseRational("1") : pos(o.count);
    if (!w || !h || !count || count.d !== 1n) errors[`opening${i}`] = "Enter the opening width, height and a whole number of openings.";
    else deductions.push(mul(mm2ToM2(mul(w, h)), count));
  });
  if (String(spec.excluded ?? "").trim() !== "") {
    const e = parseRational(spec.excluded);
    if (!e) errors.excluded = "Enter the area to deduct as a number.";
    else deductions.push(e);
  }

  if (Object.keys(errors).length || !gross) return { ok: false, errors };
  if (toNumber(gross) > MAX_AREA_M2) return { ok: false, errors: { area: "That area looks too large. Check the number." } };
  const excluded = sum(deductions);
  if (cmp(excluded, gross) >= 0) return { ok: false, errors: { openings: "The deductions must be smaller than the area." } };
  return { ok: true, gross, excluded, net: sub(gross, excluded) };
}
