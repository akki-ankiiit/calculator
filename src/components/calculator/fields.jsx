import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Field } from "../ui.jsx";
import { DimensionControl } from "../../screens/business/calc/Workspace.jsx";
import { useT } from "../../lib/i18n.js";
import { LENGTH_UNITS, fromMm, parseRational, toDecimalText } from "../../lib/calculators/index.ts";
import { measureFrom } from "../../lib/calculatorForm.js";

/** Plain number or text input bound to one string value */
export function NumberField({ label, value, onChange, suffix, hint, error, placeholder, inputMode = "decimal", className, ariaLabel }) {
  return (
    <Field
      className={className}
      label={label}
      suffix={suffix}
      hint={hint}
      error={error}
      inputMode={inputMode}
      autoComplete="off"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** A length that keeps its exact millimetre value while the shown unit changes */
export function LengthField({ state, name, label, set, hint, error, measure, onMeasure }) {
  const m = measure ?? state.v[name];
  const edit = (text) => {
    const next = measureFrom(text, state, "length");
    if (onMeasure) onMeasure(next);
    else set({ v: { ...state.v, [name]: next } });
  };
  return <NumberField label={label} value={m.text} onChange={edit} suffix={state.lengthUnit} hint={hint} error={error} />;
}

export function AreaField({ state, label, measure, onMeasure, hint, error, ariaLabel, bare, placeholder }) {
  const edit = (text) => onMeasure(measureFrom(text, state, "area"));
  return <NumberField label={label} value={measure.text} onChange={edit} suffix={bare ? undefined : state.areaUnit === "sqft" ? "sq ft" : "sq m"} hint={hint} error={error} ariaLabel={ariaLabel} placeholder={placeholder} />;
}

const UNIT_LABEL = { mm: "mm", cm: "cm", m: "m", ft: "ft", in: "in" };
/** Small dropdown for the length unit, styled like the existing unit switch */
export function LengthUnitSelect({ value, onChange }) {
  const t = useT();
  return (
    <label className="units">
      {UNIT_LABEL[value]}
      <ChevronDown size={16} />
      <select aria-label={t("Dimension unit")} value={value} onChange={(e) => onChange(e.target.value)}>
        {LENGTH_UNITS.map((u) => (
          <option key={u} value={u}>
            {UNIT_LABEL[u]}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Keep presets and custom entry in one field. */
export function PresetSelect({ label, options, value, onChange, format = (o) => o, custom, customLabel, children }) {
  const t = useT();
  return (
    <div className="stack tight">
      <Field as="select" label={label} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {!options.includes(value) && value !== "custom" && <option value={value ?? ""} disabled>—</option>}
        {options.map((o) => <option key={o} value={o}>{format(o)}</option>)}
        {custom && <option value="custom">{customLabel ?? t("Custom")}</option>}
      </Field>
      {children}
    </div>
  );
}

/** A millimetre length with a slider and minus / plus buttons. Typing an exact value still works */
export function SliderLength({ state, name, label, min = 1, max, step = 1, error, measure, onMeasure, set }) {
  const m = measure ?? state.v[name];
  const mmState = { ...state, lengthUnit: "mm" };
  const write = (text) => {
    const next = measureFrom(text, mmState, "length");
    if (onMeasure) onMeasure(next);
    else set({ v: { ...state.v, [name]: next } });
  };
  const n = Number(m.canonical);
  return (
    <DimensionControl
      label={label}
      unit="mm"
      mm={m.canonical !== "" && Number.isFinite(n) ? n : min}
      step={step}
      range={max}
      text={m.canonical}
      onChange={(v) => write(String(v))}
      onEdit={write}
      error={error}
    />
  );
}

/** Tile size as a dropdown with its own unit switch. "Custom" is the last option, and the caller shows length and width inputs for it */
export function TileSizeSelect({ label, options, value, onChange, format = (o) => o, unit, onUnit }) {
  const t = useT();
  return (
    <div className="tile-pick">
      <span className="control-label">{label}</span>
      <div className="inline-line">
        <Field label="" aria-label={label} as="select" value={value} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o} value={o}>
              {format(o)}
            </option>
          ))}
          <option value="custom">{t("Custom")}</option>
        </Field>
        {onUnit && (
          <Field className="unit-drop" label="" aria-label={t("Dimension unit")} as="select" value={unit} onChange={(e) => onUnit(e.target.value)}>
            {LENGTH_UNITS.map((u) => (
              <option key={u} value={u}>
                {UNIT_LABEL[u]}
              </option>
            ))}
          </Field>
        )}
      </div>
    </div>
  );
}

/** Thickness options shown in the chosen unit. Picking one stores its exact mm value */
export function ThicknessSelector({ state, name, label, options, set, error, hint }) {
  const t = useT();
  const m = state.v[name];
  const [forceCustom, setForceCustom] = useState(false);
  const known = options.map(String);
  const isKnown = known.includes(m.canonical);
  const custom = forceCustom || (m.canonical !== "" && !isKnown);
  const show = (mm) => `${toDecimalText(fromMm(parseRational(String(mm)), state.lengthUnit), 3)} ${state.lengthUnit}`;
  return (
    <PresetSelect
      label={label}
      options={known}
      value={custom ? "custom" : m.canonical}
      format={(o) => show(o)}
      custom
      onChange={(o) => {
        if (o === "custom") {
          setForceCustom(true);
          return;
        }
        setForceCustom(false);
        // keep the exact millimetre value, only the shown text follows the unit
        set({ v: { ...state.v, [name]: { text: toDecimalText(fromMm(parseRational(o), state.lengthUnit), 5), canonical: o } } });
      }}
    >
      {custom && <LengthField state={state} name={name} label={t("Custom thickness")} set={set} error={error} hint={hint} />}
      {!custom && error && (
        <p className="field-msg is-error" role="alert">
          {t(error)}
        </p>
      )}
    </PresetSelect>
  );
}
