import React from "react";
import { Check } from "lucide-react";
import { Img, Segmented, cx } from "../../../components/ui.jsx";
import ProductViewer from "../../../components/ProductViewer.jsx";
import { PRODUCT_MODELS, img, modelUrl } from "../../../data/media.js";
import { useT } from "../../../lib/i18n.js";

/**
 * Shared pieces for both calculators (tile adhesive and grout), so they look and
 * behave the same: big pack photos to choose from, the chosen bag in 3D, and one
 * label style for every input.
 */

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
          <ProductViewer model={modelUrl(model)} fallback={img(product.image)} label={t(product.name)} hold />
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
