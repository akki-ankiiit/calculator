import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton, Segmented } from "../ui.jsx";
import { useT } from "../../lib/i18n.js";
import { computeArea, toNumber, fromM2 } from "../../lib/calculators/index.ts";
import { areaSpecOf, blankRoom, changeAreaUnit } from "../../lib/calculatorForm.js";
import { AreaField, LengthField } from "./fields.jsx";

const fmt = (n) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);

/** Wall products describe a wall by length and height. Floors by length and width */
const WALL = new Set(["aac", "plaster"]);

export default function AreaSection({ state, set, errors, kind }) {
  const t = useT();
  const wall = WALL.has(kind);
  const patch = (p) => set(p);
  const spec = areaSpecOf(state);
  const net = computeArea(spec);
  const netValue = net.ok ? fromM2(net.net, state.areaUnit) : null;

  const setRoom = (id, change) => patch({ rooms: state.rooms.map((r) => (r.id === id ? { ...r, ...change } : r)) });

  return (
    <section className="calc-section" aria-label={t(wall ? "Wall area" : "Area")}>
      {wall ? (
        <Segmented
          label={t("How to enter the area")}
          value={state.areaMethod}
          onChange={(areaMethod) => patch({ areaMethod })}
          options={[
            { value: "total", label: t("Total area") },
            { value: "rooms", label: t("Walls") },
          ]}
        />
      ) : null}

      {state.areaMethod === "total" && (
        <div className="area">
          <div className="area-head">
            <span className="control-label">{t("Total surface area")}</span>
            <Segmented
              label={t("Area unit")}
              value={state.areaUnit}
              onChange={(unit) => patch(changeAreaUnit(state, unit))}
              options={[
                { value: "sqft", label: t("sq ft") },
                { value: "sqm", label: t("sq m") },
              ]}
            />
          </div>
          <AreaField state={state} label="" ariaLabel={t("Total surface area")} placeholder={t("Enter area")} measure={state.area} onMeasure={(area) => patch({ area })} error={errors.area} />
        </div>
      )}

      {state.areaMethod === "size" && (
        <div className="pair">
          <LengthField state={state} measure={state.length} onMeasure={(length) => patch({ length })} label={t(wall ? "Wall length" : "Length")} error={errors.length} />
          <LengthField state={state} measure={state.width} onMeasure={(width) => patch({ width })} label={t(wall ? "Wall height" : "Width")} error={errors.width} />
        </div>
      )}

      {/* Saved estimates can still contain individual room measurements. */}
      {state.areaMethod === "rooms" && (
        <div className="stack tight">
          {state.rooms.map((room, i) => (
            <div className="row-card" key={room.id}>
              <div className="row-card-head">
                <strong>{t(wall ? "Wall {n}" : "Room {n}", { n: i + 1 })}</strong>
                <Segmented
                  label={t("Enter by")}
                  size="sm"
                  value={room.mode}
                  onChange={(mode) => setRoom(room.id, { mode })}
                  options={[
                    { value: "size", label: t("Size") },
                    { value: "area", label: t("Area") },
                  ]}
                />
                {state.rooms.length > 1 && <IconButton icon={Trash2} label={t("Remove")} onClick={() => patch({ rooms: state.rooms.filter((r) => r.id !== room.id) })} />}
              </div>
              {room.mode === "area" ? (
                <AreaField state={state} label={t("Area")} measure={room.area} onMeasure={(area) => setRoom(room.id, { area })} error={errors[`room${i}`]} />
              ) : (
                <div className="pair">
                  <LengthField state={state} measure={room.length} onMeasure={(length) => setRoom(room.id, { length })} label={t(wall ? "Length" : "Length")} error={errors[`room${i}`]} />
                  <LengthField state={state} measure={room.width} onMeasure={(width) => setRoom(room.id, { width })} label={t(wall ? "Height" : "Width")} />
                </div>
              )}
            </div>
          ))}
          <Button type="button" variant="secondary" icon={Plus} onClick={() => patch({ rooms: [...state.rooms, blankRoom()] })}>
            {t(wall ? "Add wall" : "Add room")}
          </Button>
          {errors.rooms && (
            <p className="field-msg is-error" role="alert">
              {t(errors.rooms)}
            </p>
          )}
        </div>
      )}

      {net.ok && (state.areaMethod !== "total" || toNumber(net.excluded) > 0) && (
        <p className="net-area tnum" role="status">
          {t("Net area")}: <strong>{fmt(netValue && toNumber(netValue))} {t(state.areaUnit === "sqft" ? "sq ft" : "sq m")}</strong>
          {toNumber(net.excluded) > 0 && <span> · {t("after deducting")} {fmt(toNumber(fromM2(net.excluded, state.areaUnit)))}</span>}
        </p>
      )}
    </section>
  );
}
