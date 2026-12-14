import React from "react";
import { Field } from "../../../components/ui.jsx";
import { useT } from "../../../lib/i18n.js";
import { DimensionControl, Size } from "../calc/Workspace.jsx";
import { dimensionText, toMm } from "../../../lib/calculators/unitConversions.js";
import { LIMITS, parseDecimal } from "../../../lib/calculators/groutValidation.js";
import { AreaInput } from "./GroutParts.jsx";

const sizes = ["300x300", "300x600", "600x600", "600x1200", "800x800", "800x1600", "1200x1200", "1200x2400"];

export default function GroutMeasurements({ form, set, show, touch, onUnit }) {
  const t = useT();
  const { dimensionUnit: unit, drafts = {} } = form;
  const dims = `${form.tileWidth}x${form.tileLength}`;
  const preset = !form.custom && sizes.includes(dims) ? dims : "";
  const measure = (name, key, label, slider) => {
    const value = drafts[name] ?? (form[name] ? dimensionText(form[name], unit) : "");
    const props = { label: t(label), error: show(key), onBlur: () => touch(key) };
    const edit = (text) => {
      const n = parseDecimal(text);
      set({ drafts: { ...drafts, [name]: text }, [name]: Number.isFinite(n) ? String(toMm(n, unit)) : "" });
    };
    if (slider)
      return (
        <DimensionControl
          {...props}
          {...slider}
          unit={unit}
          mm={Number(form[name])}
          text={value}
          onEdit={edit}
          onChange={(n) => set({ drafts: { ...drafts, [name]: undefined }, [name]: String(n) })}
        />
      );
    return <Field {...props} inputMode="decimal" suffix={unit} value={value} onChange={(e) => edit(e.target.value)} />;
  };
  return (
    <>
      <AreaInput
        area={form.area}
        unit={form.unit}
        onArea={(area) => set({ area, anchor: null, exactArea: null })}
        onUnit={onUnit}
        error={show("area")}
        onBlur={() => touch("area")}
      />
      <Size
        custom
        sizes={sizes}
        unit={unit}
        value={preset}
        changeUnit={(dimensionUnit) => set({ dimensionUnit, drafts: {} })}
        onChange={(value) => {
          if (!value) return set({ custom: true });
          const [tileWidth, tileLength] = value.split("x");
          set({
            custom: false,
            tileWidth,
            tileLength,
            drafts: { ...drafts, tileWidth: undefined, tileLength: undefined },
          });
        }}
      />
      {!preset && (
        <div className="pair">
          {measure("tileWidth", "width", "Tile width")}
          {measure("tileLength", "length", "Tile length")}
        </div>
      )}
      <div className="dimensions">
        {measure("tileThickness", "thickness", "Tile thickness", { range: 20, limit: LIMITS.maxThicknessMm })}
        {measure("jointWidth", "joint", "Joint width", { step: 0.5, range: 10, limit: LIMITS.maxJointMm })}
      </div>
    </>
  );
}
