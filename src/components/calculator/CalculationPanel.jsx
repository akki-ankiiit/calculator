import React from "react";
import { ProductStage } from "../../screens/business/calc/CalcKit.jsx";
import { useT } from "../../lib/i18n.js";
import { packNoun, packNounCap } from "../../lib/estimates.js";
import { breakdownRows } from "./CalculationBreakdown.jsx";

const num = (n, dp = 2) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: dp }).format(n);

/**
 * The live answer. A tinted panel with the quantity as the biggest thing on the screen,
 * the actions under it, and the customer's calculation in a white card. It updates as
 * the inputs change and shows a calm placeholder until the inputs are complete.
 */
export default function CalculationPanel({ panelRef, outcome, state, product }) {
  const t = useT();
  const cover = state.mode === "cover";
  const ok = outcome.ok;
  const r = ok ? outcome.result : null;
  const sqft = state.areaUnit !== "sqm";

  let label;
  let number = "—";
  let unit = "";
  let caption = t("Enter the details");
  if (ok && cover) {
    label = t("Area you can cover");
    number = num(sqft ? r.coverableAreaSqFt : r.coverableAreaM2, sqft ? 0 : 1);
    unit = t(sqft ? "sq ft" : "sq m");
    caption = `${r.packages} ${packNoun(r.packageType, r.packages)} · ${num(r.packageSize)} ${r.materialUnit} ${t("each")}`;
  } else if (ok) {
    label = t("Material required");
    number = num(r.packagesRequired, 0);
    unit = packNounCap(r.packageType, r.packagesRequired);
    caption = `${num(r.packageSize)} ${r.materialUnit} ${t("per")} ${packNoun(r.packageType, 1)} · ${num(r.purchasedMaterial)} ${r.materialUnit} ${t("in total")}`;
  } else {
    label = t(cover ? "Area you can cover" : "Material required");
  }
  const detail = ok ? breakdownRows(t, cover ? { coverage: r, areaUnit: state.areaUnit } : { result: r, areaUnit: state.areaUnit }) : null;

  return (
    <aside className="calc-output" ref={panelRef} aria-label={t("Your estimate")}>
      <div className="out-top">
        <div className="out-art" aria-hidden>
          <ProductStage compact product={product} />
        </div>
        <div className="out-main">
          <h2 className="out-product">{t(product.name)}</h2>
          <p className="out-label">{label}</p>
          <p className="out-number tnum" role="status" aria-live="polite">
            <strong>{number}</strong>
            {unit && <span>{unit}</span>}
          </p>
          <p className="out-caption">{caption}</p>
        </div>
      </div>

      {detail && (
        <div className="calc-card">
          <h3>{t("Breakdown")}</h3>
          <dl>
            {detail.rows
              .filter((row) => row[2])
              .map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd className="tnum">{v}</dd>
                </div>
              ))}
          </dl>
          <details className="calc-more calc-all">
            <summary>{t("View all")}</summary>
            <dl>
              {detail.rows
                .filter((row) => !row[2])
                .map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd className="tnum">{v}</dd>
                  </div>
                ))}
            </dl>
          </details>
          {cover && (
            <div className="calc-total">
              <span>{detail.total[0]}</span>
              <strong className="tnum">{detail.total[1]}</strong>
            </div>
          )}
        </div>
      )}
      <p className="out-note">{t("Actual use may vary with site conditions.")}</p>
    </aside>
  );
}
