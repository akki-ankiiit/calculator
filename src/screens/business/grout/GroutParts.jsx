import React from "react";
import { Check, Layers, Trash2 } from "lucide-react";
import { Disclosure, Field, IconButton, Img, Segmented, cx } from "../../../components/ui.jsx";
import { packNoun } from "../../../lib/calculators/groutProducts.js";
import { formatDecimal, formatNumber } from "../../../lib/format.js";
import { formatLitres, savedDateLabel } from "../../../lib/estimates.js";
import { useT } from "../../../lib/i18n.js";
import { dimensionText } from "../../../lib/calculators/unitConversions.js";

const unitLabel = (t, u) => (u === "sqft" ? t("sq ft") : t("sq m"));
const num = (n) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);

const CATEGORY_SHORT = { cementitious: "Cementitious", epoxy: "Epoxy", other: "Grout" };

/** Pending products can be inspected, but never used to calculate. */
export function GroutProductSelector({ products, value, onChange }) {
  const t = useT();
  return (
    <div className="rd-list" role="group" aria-label={t("Grout")}>
      {products.map((p) => {
        const on = value === p.id;
        const sub = [t(CATEGORY_SHORT[p.category] || "Grout"), ...p.packSizesKg.map((k) => `${k} kg`)].join(" · ");
        return (
          <button
            key={p.id}
            type="button"
            aria-pressed={on}
            className={cx("rd-opt", on && "is-selected")}
            onClick={() => onChange(p.id)}
          >
            {p.image ? (
              <Img src={p.image} className="cl-thumb" />
            ) : (
              <span className="cl-thumb gr-thumb-icon">
                <Layers size={20} strokeWidth={1.75} aria-hidden />
              </span>
            )}
            <span className="rd-opt-body">
              <strong>{t(p.name)}</strong>
              <span>{sub}</span>
            </span>
            <span className="rd-radio" aria-hidden="true">
              {on ? <Check size={14} strokeWidth={3} /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Area with its unit switch above the box, so the box only holds the number. */
export function AreaInput({ area, unit, onArea, onUnit, error, onBlur, inputRef }) {
  const t = useT();
  const unitName = t(unit === "sqft" ? "sq ft" : "sq m");
  return (
    <div className="area">
      <div className="area-head">
        <span className="control-label">{t("Total surface area")}</span>
        <Segmented
          label={t("Area unit")}
          value={unit}
          onChange={onUnit}
          options={[
            { value: "sqft", label: t("sq ft") },
            { value: "sqm", label: t("sq m") },
          ]}
        />
      </div>
      <Field
        className="area-field"
        label={t("Total surface area")}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={t("Enter area")}
        suffix={unitName}
        value={area}
        error={error}
        onChange={(e) => onArea(e.target.value)}
        onBlur={onBlur}
        ref={inputRef}
      />
    </div>
  );
}

export function TileDimensionInputs({ values, unit, errors, onChange, onFocus, onBlur, refs }) {
  const t = useT();
  const field = (key, name, label) => (
    <Field
      label={t(label)}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      suffix={unit}
      value={values[name]}
      error={errors[key]}
      onChange={(e) => onChange(name, e.target.value)}
      onFocus={() => onFocus(key)}
      onBlur={() => onBlur(key, name)}
      ref={refs?.[key]}
    />
  );
  return (
    <div className="gr-dims">
      <div className="gr-dim-row">
        {field("length", "tileLength", "Tile length")}
        {field("width", "tileWidth", "Tile width")}
      </div>
      <div className="gr-dim-row">
        {field("thickness", "tileThickness", "Tile thickness")}
        {field("joint", "jointWidth", "Joint width")}
      </div>
    </div>
  );
}

export function PackSizeSelector({ product, value, onChange, error }) {
  const t = useT();
  return (
    <>
      <Segmented
        label={t("Pack size")}
        value={value}
        onChange={onChange}
        options={product.packSizesKg.map((k) => ({ value: k, label: `${k} kg` }))}
      />
      {error ? (
        <p className="field-msg is-error gr-err" role="alert">
          {t(error)}
        </p>
      ) : null}
    </>
  );
}

/** The answer, inside the header. The visible figure is decorative; screen readers get one sentence. */
export function ResultSummary({ estimate: result }) {
  const t = useT();
  const noun = t(packNoun(result, result.packsRequired));
  const sentence = t("You need approximately {count} {noun}, {kg} kilograms each, {total} kilograms in total.", {
    count: result.packsRequired,
    noun,
    kg: num(result.packWeightKg),
    total: num(result.purchaseQuantityKg),
  });
  return (
    <div className="rd-sum gr-sum">
      <p className="sr-only" role="status">
        {sentence}
      </p>
      <div className="gr-sum-vis" aria-hidden="true">
        <p className="rd-sum-label">{t("You need approximately")}</p>
        <p className="gr-sum-count tnum">
          <strong>{formatNumber(result.packsRequired)}</strong>
          <span>{noun}</span>
        </p>
        <p className="rd-sum-sub tnum">
          {t("{kg} kg each · {total} kg in total", {
            kg: num(result.packWeightKg),
            total: num(result.purchaseQuantityKg),
          })}
        </p>
      </div>
    </div>
  );
}

const Row = ({ k, v }) => (
  <div>
    <dt>{k}</dt>
    <dd className="tnum">{v}</dd>
  </div>
);

export function ResultRows({ estimate: result }) {
  const t = useT();
  const u = result.areaUnit;
  const cover = (sqm, sqft) => `${formatDecimal(u === "sqft" ? sqft : sqm, 2)} ${unitLabel(t, u)}`;
  return (
    <dl className="gr-rows">
      <Row k={t("Total surface area")} v={`${num(result.area)} ${unitLabel(t, u)}`} />
      <Row k={t("Grout used")} v={`${formatDecimal(result.consumptionKgPerSqM, 3)} kg/m²`} />
      <Row k={t("Coverage per pack")} v={cover(result.theoreticalCoverageSqM, result.theoreticalCoverageSqFt)} />
      <Row k={t("After wastage")} v={cover(result.adjustedCoverageSqM, result.adjustedCoverageSqFt)} />
      <Row k={t("Without wastage")} v={`${formatDecimal(result.theoreticalRequiredKg, 2)} kg`} />
      <Row k={`${t("Material needed")} (${result.wastagePercent}%)`} v={`${formatDecimal(result.requiredKg, 2)} kg`} />
      <Row k={t("Pack size")} v={`${num(result.packWeightKg)} kg`} />
      <Row
        k={t("Purchase quantity")}
        v={`${formatNumber(result.packsRequired)} ${t(packNoun(result, result.packsRequired))}`}
      />
      <Row k={t("Total purchase weight")} v={`${num(result.purchaseQuantityKg)} kg`} />
      <Row k={t("Estimated surplus")} v={`${formatDecimal(result.estimatedSurplusKg, 2)} kg`} />
    </dl>
  );
}

export function ResultDetails({ estimate: result }) {
  const t = useT();
  const unit = result.dimensionUnit ?? "mm";
  const tile = [result.tileLengthMm, result.tileWidthMm, result.tileThicknessMm]
    .map((mm) => dimensionText(mm, unit))
    .join(" × ");
  return (
    <Disclosure title={t("Calculation details")}>
      <dl className="gr-tech">
        <Row k={t("Tile size")} v={`${tile} ${unit}`} />
        <Row k={t("Joint width")} v={`${dimensionText(result.jointWidthMm, unit)} ${unit}`} />
        <Row k={t("Allow for wastage")} v={`${result.wastagePercent}%`} />
        <Row
          k={t("Grout used")}
          v={`${formatDecimal(result.consumptionKgPerSqM, 3)} kg/m² · ${formatDecimal(result.consumptionKgPerSqFt, 3)} kg/${t("sq ft")}`}
        />
        <Row
          k={t("Joint length per pack")}
          v={`${formatDecimal(result.theoreticalCoverageRunningMetres, 2)} m · ${formatDecimal(result.theoreticalCoverageRunningFeet, 2)} ft`}
        />
        <Row k={t("Density factor")} v={`${num(result.densityKgPerM3)} kg/m³`} />
        <Row k={t("Formula")} v={result.formulaVersion} />
        {result.technicalDataSource && <Row k={t("Product data")} v={result.technicalDataSource} />}
      </dl>
    </Disclosure>
  );
}

export function SavedEstimateCard({ estimate, available, onOpen, onDelete }) {
  const t = useT();
  const noun = estimate.litres
    ? ""
    : t(packNoun({ category: estimate.category, packagingLabel: estimate.packagingLabel }, estimate.packsRequired));
  return (
    <div className="gr-saved">
      <button
        type="button"
        className="gr-saved-main"
        onClick={onOpen}
        disabled={!available}
        aria-label={t("Open estimate for {name}", { name: t(estimate.productName) })}
      >
        <span className="gr-saved-title">{t(estimate.productName)}</span>
        <span className="gr-saved-sub tnum">
          {estimate.litres ? formatLitres(estimate.litres) : `${estimate.packsRequired} ${noun}`} · {num(estimate.area)}{" "}
          {unitLabel(t, estimate.areaUnit)} · {savedDateLabel(estimate)}
        </span>
      </button>
      <IconButton icon={Trash2} label={t("Delete saved estimate")} onClick={onDelete} />
    </div>
  );
}
