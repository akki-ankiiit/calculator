import React from "react";
import { Check } from "lucide-react";
import { Img, Segmented, cx } from "../../../components/ui.jsx";
import { WASTAGE_OPTIONS } from "../../../lib/calc.js";
import ProductViewer from "../../../components/ProductViewer.jsx";
import { PRODUCT_MODELS, img } from "../../../data/media.js";
import { useT } from "../../../lib/i18n.js";

/**
 * Shared pieces for both calculators (tile adhesive and grout), so they look and
 * behave the same: big pack photos to choose from, the chosen bag in 3D, and one
 * label style for every input.
 */

/** Step 1. Two columns of pack photos. Name and one short line, nothing else. */
export function ProductGrid({ products, value, onChange, sub, label }) {
  const t = useT();
  return (
    <div className="ck-grid" role="radiogroup" aria-label={label}>
      {products.map((p) => {
        const on = value === p.id;
        const off = p.disabled;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={off}
            className={cx("ck-tile", on && "is-selected", off && "is-off")}
            onClick={() => onChange(p.id)}
          >
            <span className="ck-tile-img">
              <Img src={p.image} />
            </span>
            <span className="ck-tile-name">{t(p.name)}</span>
            {sub ? <span className="ck-tile-sub">{sub(p)}</span> : null}
            <span className="ck-tile-check" aria-hidden="true">
              <Check size={14} strokeWidth={3} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * The chosen product at the top of steps 2 and 3. A 3D bag that turns on its own
 * (drag to spin) when a model exists, otherwise the pack photo.
 * `modelKey` is the catalogue id used to look up the model.
 */
export function ProductStage({ product, modelKey, compact, onChange }) {
  const t = useT();
  const model = PRODUCT_MODELS[modelKey ?? product.id];
  return (
    <div className={cx("ck-stage", compact && "is-compact")}>
      <div className="ck-stage-art">
        {model ? (
          <ProductViewer model={`${import.meta.env.BASE_URL}assets/products3d/${model}.glb`} fallback={img(product.image)} label={t(product.name)} hold />
        ) : (
          <Img src={product.image} className="ck-stage-flat" eager />
        )}
      </div>
      {onChange ? (
        <div className="ck-stage-row">
          <p className="ck-stage-name">{t(product.name)}</p>
          <button type="button" className="ck-change" onClick={onChange} aria-label={t("{name} selected. Change product", { name: t(product.name) })}>
            {t("Change")}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** A label over one control. Every input on the measurement step uses this. */
export function CalcField({ label, children, id }) {
  return (
    <div className="ck-field" role="group" aria-labelledby={id}>
      <p className="ck-label" id={id}>{label}</p>
      {children}
    </div>
  );
}

export function DimensionUnit({ value, onChange }) {
  const t = useT();
  return <Segmented label={t("Dimension unit")} value={value} onChange={onChange} options={[
    { value: "mm", label: "mm" }, { value: "in", label: t("Inches") }, { value: "ft", label: "ft" },
  ]} />;
}

export function WastageField({ value, onChange }) {
  const t = useT();
  return (
    <CalcField label={t("Wastage")} id="ck-wastage">
      <Segmented label={t("Wastage")} value={value} onChange={onChange} options={WASTAGE_OPTIONS.map((n) => ({ value: n, label: `${n}%` }))} />
    </CalcField>
  );
}

/**
 * Save / Share / Product under the answer: a circle icon over a one-word label,
 * equal columns, like the Tools row on Home. Pass `items` in the order to show.
 * Each item: { key, label, icon, onClick, disabled }.
 */
export function ResultActionRow({ items }) {
  return (
    <nav className="ck-actions" style={{ "--n": items.length }} aria-label="Actions">
      {items.map(({ key, label, icon: Icon, onClick, disabled }) => (
        <button key={key} type="button" className="ck-action" onClick={onClick} disabled={disabled}>
          <span className="ck-action-icon"><Icon size={24} strokeWidth={1.75} aria-hidden /></span>
          <span className="ck-action-label">{label}</span>
        </button>
      ))}
    </nav>
  );
}
