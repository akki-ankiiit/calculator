import React from "react";
import { Box, Calculator, ChevronDown, Lightbulb, Minus, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "../../../components/ui.jsx";
import { useT } from "../../../lib/i18n.js";
import { dimensionText } from "../../../lib/calculators/unitConversions.js";
import TileDiagram from "./TileDiagram.jsx";
import TileAnimation from "../../../components/TileAnimation.jsx";

export function ProjectHeader({ reset }) {
  const t = useT();
  return (
    <div className="heading">
      <h2>{t("Project details")}</h2>
      <button type="button" className="reset" onClick={reset}>
        <RotateCcw size={16} />
        {t("Reset")}
      </button>
    </div>
  );
}

export function Size({ sizes, value, onChange, unit, changeUnit, custom }) {
  const t = useT();
  const quick = ["300x300", "600x600", value && !["300x300", "600x600"].includes(value) ? value : "600x1200"];
  const display = (size) =>
    size
      ? size
          .split("x")
          .map((mm) => dimensionText(mm, unit, 2))
          .join(" × ")
      : t("Custom size");
  return (
    <div className="size" role="group" aria-label={t("Tile size")}>
      <span className="control-label">{t("Tile size")}</span>
      <div className="size-chips">
        {quick.map((size) => (
          <button key={size} type="button" aria-pressed={value === size} onClick={() => onChange(size)}>
            {display(size)}
          </button>
        ))}
        <label className={!value ? "is-selected" : ""}>
          {value ? t("More") : t("Custom size")}
          <ChevronDown size={16} />
          <select aria-label={t("More tile sizes")} value={value} onChange={(e) => onChange(e.target.value)}>
            {custom && <option value="">{t("Custom size")}</option>}
            {sizes.map((size) => (
              <option key={size} value={size}>
                {display(size)} {unit}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="units">
        {unit}
        <ChevronDown size={16} />
        <select aria-label={t("Dimension unit")} value={unit} onChange={(e) => changeUnit(e.target.value)}>
          <option>mm</option>
          <option>in</option>
          <option>ft</option>
        </select>
      </label>
    </div>
  );
}

// The slider covers common dimensions. Exact entries and +/- use the original
// millimetres, including when the displayed value is rounded in inches or feet.
export function DimensionControl({
  label,
  unit,
  mm,
  step = 1,
  range,
  limit,
  options,
  onChange,
  text,
  onEdit,
  onBlur,
  error,
}) {
  const t = useT();
  const id = React.useId();
  const index = options ? options.indexOf(mm) : mm;
  const min = options ? 0 : step;
  const max = options ? options.length - 1 : range;
  const value = Math.min(max, Math.max(min, index));
  const set = (n) => onChange(options ? options[n] : Number(n.toFixed(8)));
  const formatted = (n) => dimensionText(n, unit);
  const adjust = (direction) => {
    const next = Math.max(min, Math.min(limit ?? max, index + direction * step));
    set(next);
  };
  return (
    <div className="dimension" role="group" aria-label={label}>
      <div className="dimension-heading">
        <label htmlFor={id}>{label}</label>
        <div className="stepper" style={{ "--digits": Math.min(8, Math.max(3, (text ?? formatted(mm)).length)) }}>
          <button
            type="button"
            aria-label={t("Decrease {name}", { name: label })}
            disabled={index <= min}
            onClick={() => adjust(-1)}
          >
            <Minus size={18} />
          </button>
          {onEdit ? (
            <input
              id={id}
              inputMode="decimal"
              autoComplete="off"
              value={text}
              aria-invalid={!!error || undefined}
              aria-describedby={error ? `${id}-error` : undefined}
              onChange={(e) => onEdit(e.target.value)}
              onBlur={onBlur}
            />
          ) : (
            <output id={id}>{formatted(mm)}</output>
          )}
          <span>{unit}</span>
          <button
            type="button"
            aria-label={t("Increase {name}", { name: label })}
            disabled={index >= (limit ?? max)}
            onClick={() => adjust(1)}
          >
            <Plus size={18} />
          </button>
        </div>
      </div>
      <input
        className="dimension-range"
        type="range"
        aria-label={t("Adjust {name}", { name: label })}
        aria-valuetext={`${formatted(options ? options[value] : value)} ${unit}`}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` }}
      />
      {error && (
        <p className="field-msg" role="alert" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export function Advanced({ children }) {
  const t = useT();
  return (
    <details className="advanced">
      <summary>
        <SlidersHorizontal size={20} />
        {t("Advanced options")}
        <ChevronDown size={20} />
      </summary>
      <div className="stack">{children}</div>
    </details>
  );
}

export function Submit({ label }) {
  return (
    <Button type="submit" block icon={Calculator}>
      {label}
    </Button>
  );
}

export function Preview({ length, width, thickness, joint, unit, bed }) {
  const t = useT();
  const fallback = <TileDiagram {...{ length, width, thickness, joint, unit, bed }} />;
  return (
    <aside className="panel preview">
      <div className="heading">
        <h2>
          <Box size={20} />
          {t("Tile preview")}
        </h2>
      </div>
      <div className="drawing">
        <TileAnimation focus={bed ? "adhesive" : "grout"} fallback={fallback} />
      </div>
      <div className="tip">
        <Lightbulb size={20} />
        <div>
          <strong>{t("Measuring tip")}</strong>
          <p>
            {bed
              ? t("Check the adhesive bed thickness recommended for your tile size and surface.")
              : t(
                  "Measure the gap between two tiles for the joint width. Use the full tile thickness for the joint depth.",
                )}
          </p>
        </div>
      </div>
    </aside>
  );
}
