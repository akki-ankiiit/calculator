import React from "react";
import { Field } from "../ui.jsx";
import { PresetSelect } from "./fields.jsx";
import { useT } from "../../lib/i18n.js";
import { COVERAGE_REDUCTIONS } from "../../lib/calculators/epoxy.ts";

/** Wastage allowance as a percentage, with the typed text kept exactly as entered */
export default function WastageField({ state, set, error, reduction }) {
  const t = useT();
  const text = state.wastage === "custom" ? state.customWastage : state.wastage;
  if (reduction) {
    const byPercent = (p) => COVERAGE_REDUCTIONS.find((o) => String(o.percent) === p);
    return (
      <PresetSelect
        label={t("Coverage reduction for waste and cleaning")}
        options={COVERAGE_REDUCTIONS.map((o) => String(o.percent))}
        value={text}
        onChange={(wastage) => set({ wastage })}
        format={(p) => `${t(byPercent(p).label)} (${p}%)`}
      />
    );
  }
  return <Field label={t("Wastage")} suffix="%" inputMode="decimal" autoComplete="off" value={text ?? ""} error={error ? t(error) : undefined} onChange={(e) => set({ wastage: e.target.value })} />;
}
