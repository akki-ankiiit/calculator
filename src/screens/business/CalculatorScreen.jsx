import React, { useRef, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { Button, IconButton } from "../../components/ui.jsx";
import { useT } from "../../lib/i18n.js";
import { getProductConfig, packSizesOf } from "../../data/productRegistry.ts";
import { Chosen, ProductPicker } from "./calc/Flow.jsx";
import { Preview, ProjectHeader, Submit } from "./calc/Workspace.jsx";
import { ProductStage } from "./calc/CalcKit.jsx";
import AreaSection from "../../components/calculator/AreaSection.jsx";
import CalculationPanel from "../../components/calculator/CalculationPanel.jsx";
import ProductFields from "../../components/calculator/ProductFields.jsx";
import WastageField from "../../components/calculator/WastageField.jsx";
import { initialState, run } from "../../lib/calculatorForm.js";
import { deleteEstimate, formatQuantity, loadEstimates, packNoun, savedDateLabel } from "../../lib/estimates.js";

const brandOf = (p) => p.brand || (/^bondure\b/i.test(p.name) ? "Bondure" : "Kamdhenu");
export const displayName = (p) => (p.name.startsWith(brandOf(p)) ? p.name : `${brandOf(p)} ${p.name}`);

const unitOf = (config) => (config.kind === "cleaner" ? "L" : "kg");
const NOUN_LABEL = { Bag: "bag", Bucket: "bucket", Kit: "kit", Pack: "pack", Bottle: "bottle" };

function packLabel(config, t) {
  const sizes = packSizesOf(config);
  const noun = t(NOUN_LABEL[config.packageType] ?? "pack");
  return `${sizes.map((n) => `${n} ${unitOf(config)}`).join(" · ")} ${noun}`;
}

export default function CalculatorScreen({ catalogue, ids, toast, showProduct, step, setStep, home }) {
  const t = useT();
  const items = ids
    .map((id) => {
      const display = catalogue.find((p) => p.id === id);
      const config = getProductConfig(id);
      return display && config ? { ...display, name: displayName(display), packLabel: packLabel(config, t), config } : null;
    })
    .filter(Boolean);
  const [state, setState] = useState(() => initialState(items[0]?.id));
  const [touched, setTouched] = useState(false);
  const [savedId, setSavedId] = useState(null);
  const [saved, setSaved] = useState(loadEstimates);
  const form = useRef(null);

  const product = items.find((p) => p.id === state.productId) || items[0];
  if (!product) return null;
  const config = product.config;
  const sizes = packSizesOf(config);

  const set = (patch) => {
    setSavedId(null);
    setState((prev) => ({ ...prev, ...(typeof patch === "function" ? patch(prev) : patch) }));
  };
  const choose = (p) => {
    setSavedId(null);
    setTouched(false);
    setState(initialState(p.id));
  };

  const outcome = run(state, product.name);
  const errors = outcome.ok ? {} : outcome.errors;
  const shown = touched ? errors : {};

  const open = (rec) => {
    const p = items.find((x) => x.id === rec.productId);
    if (!p || rec.legacy || !rec.state || rec.state.mode === "cover") return;
    setState(rec.state);
    setTouched(false);
    setSavedId(rec.id);
    setStep(2);
  };
  const calculate = () => {
    if (!outcome.ok) {
      setTouched(true);
      requestAnimationFrame(() => form.current?.querySelector("[aria-invalid=true]")?.focus());
      return;
    }
    setStep(2);
  };
  if (step === 0)
    return (
      <ProductPicker
        products={items}
        product={product}
        select={choose}
        packs={sizes}
        pack={state.packSize}
        packUnit={unitOf(config)}
        changePack={(packSize) => set({ packSize })}
        next={() => setStep(1)}
      >
        {!!saved.length && (
          <section className="saved-list" aria-label={t("Saved")}>
            <h3>{t("Saved")}</h3>
            {saved.map((e) => (
              <div className="gr-saved" key={e.id}>
                <button type="button" className="gr-saved-main" disabled={e.legacy || e.mode === "cover" || !items.some((p) => p.id === e.productId)} onClick={() => open(e)} aria-label={t("Open estimate for {name}", { name: e.productName })}>
                  <span className="gr-saved-title">{e.productName}</span>
                  <span className="gr-saved-sub tnum">
                    {e.legacy
                      ? `${formatQuantity(e.summary.material)} ${e.summary.unit} · ${e.summary.packs}`
                      : e.mode === "cover"
                        ? `${formatQuantity(e.result.coverableAreaSqFt)} ${t("sq ft")}`
                        : `${e.result.packagesRequired} ${packNoun(e.result.packageType, e.result.packagesRequired)}`}
                    {" · "}
                    {savedDateLabel(e)}
                  </span>
                </button>
                <IconButton
                  icon={Trash2}
                  label={t("Delete saved estimate")}
                  onClick={() => {
                    deleteEstimate(e.id);
                    setSaved(loadEstimates());
                  }}
                />
              </div>
            ))}
          </section>
        )}
      </ProductPicker>
    );

  const tile = ["grout", "epoxy"].includes(config.kind);
  const adhesive = config.kind === "adhesive";
  const solo = !tile && brandOf(product) === "Bondure";
  const dim = (m) => m?.canonical ?? "";
  const v = state.v;
  const reset = () => {
    setState(initialState(product.id, state.packSize));
    setSavedId(null);
    setTouched(false);
  };

  if (step >= 2 && outcome.ok)
    return (
      <div className="calc-page calc-result">
        <CalculationPanel outcome={outcome} state={state} product={product} />
        <Button variant="secondary" block icon={Pencil} onClick={() => setStep(1)}>
          {t("Edit details")}
        </Button>
      </div>
    );

  return (
    <div className="details">
      <div className={solo ? "workspace solo" : "workspace"}>
        <form className="panel stack" ref={form} onSubmit={(e) => { e.preventDefault(); calculate(); }} onBlurCapture={() => setTouched(true)} noValidate>
          <ProjectHeader reset={reset} />
          <Chosen product={product} pack={state.packSize} unit={unitOf(config)} change={() => setStep(0)} />
          <AreaSection state={state} set={set} errors={shown} kind={config.kind} />
          <ProductFields config={config} state={state} set={set} errors={shown} />
          <WastageField state={state} set={set} error={shown.wastagePercent} reduction={tile} />
          <Submit label={t(config.kind === "grout" || config.kind === "epoxy" ? "grout.calculate" : "Calculate")} />
        </form>
        {adhesive && !solo ? (
          <Preview length="600" width="600" bed={dim(v.mm)} unit={state.lengthUnit} />
        ) : tile ? (
          <Preview
            length={dim(v.tileLength)}
            width={dim(v.tileWidth)}
            joint={dim(v.jointWidth)}
            thickness={dim(v.tileThickness)}
            unit={state.lengthUnit}
          />
        ) : solo ? null : (
          <aside className="panel preview">
            <ProductStage product={product} />
          </aside>
        )}
      </div>
    </div>
  );
}
