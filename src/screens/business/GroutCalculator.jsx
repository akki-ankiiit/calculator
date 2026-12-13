import React, { useEffect, useRef, useState } from "react";
import { Bookmark, BookmarkCheck, Copy, Package, Share2 } from "lucide-react";
import { Button, Field } from "../../components/ui.jsx";
import { useT } from "../../lib/i18n.js";
import { calculateGrout } from "../../lib/calculators/grout.ts";
import { buildGroutProducts, isCalculable, packNoun } from "../../lib/calculators/groutProducts.js";
import { parseDecimal, validateGroutForm } from "../../lib/calculators/groutValidation.js";
import { convertArea } from "../../lib/calculators/unitConversions.js";
import { deleteEstimate, estimateText, loadEstimates, saveEstimate } from "../../lib/estimates.js";
import { ResultActionRow } from "./calc/CalcKit.jsx";
import {
  GroutProductSelector,
  ResultDetails,
  ResultRows,
  ResultSummary,
  SavedEstimateCard,
} from "./grout/GroutParts.jsx";
import GroutMeasurements from "./grout/GroutMeasurements.jsx";
import "./grout/calculator.css";

const selection = (p) => ({ productId: p?.id, packKg: p?.packSizesKg[0] ?? null, colour: "" });
const displayArea = (n) => (n < 0.01 ? String(n) : String(Number(n.toFixed(2))));

export default function GroutCalculator({ catalogue, toast, showProduct }) {
  const products = buildGroutProducts(catalogue);
  const t = useT();
  const example = import.meta.env.DEV ? buildGroutProducts([], { includeReference: true })[0] : null;
  const find = (id) => products.find((p) => p.id === id) || (example?.id === id ? example : null);
  const [form, setForm] = useState(() => ({
    ...selection(products.find(isCalculable) || products.find((p) => p.id === "grout") || products[0]),
    unit: "sqft",
    dimensionUnit: "mm",
    area: "",
    tileLength: "",
    tileWidth: "",
    tileThickness: "",
    jointWidth: "",
    wastage: 10,
  }));
  const [touched, setTouched] = useState({});
  const [snap, setSnap] = useState(null);
  const [saved, setSaved] = useState(loadEstimates);
  const resultRef = useRef(null);
  const formRef = useRef(null);
  const product = find(form.productId);
  const ready = isCalculable(product);
  const errors = validateGroutForm(form, product);
  const show = (key) => ((touched.all || touched[key]) && errors[key] ? t(errors[key]) : null);
  const set = (patch) => {
    setSnap(null);
    setForm((prev) => ({ ...prev, ...patch }));
  };
  const changeUnit = (unit) => {
    if (unit === form.unit) return;
    // Only the displayed text is rounded; retain the original quantity across toggles.
    const anchor = form.anchor || { unit: form.unit, text: form.area };
    const value = parseDecimal(anchor.text);
    if (!Number.isFinite(value)) return set({ unit });
    const exactArea = convertArea(value, anchor.unit, unit);
    set({ unit, anchor, exactArea, area: unit === anchor.unit ? anchor.text : displayArea(exactArea) });
  };
  useEffect(() => {
    if (!snap) return;
    resultRef.current.focus({ preventScroll: true });
    resultRef.current.scrollIntoView({ block: "start" });
  }, [snap?.calculatedAt]);

  function calculate(e) {
    e.preventDefault();
    setTouched({ all: true });
    if (Object.keys(errors).length) {
      requestAnimationFrame(() => formRef.current?.querySelector("[aria-invalid=true]")?.focus());
      return;
    }
    const input = {
      area: form.exactArea ?? parseDecimal(form.area),
      areaUnit: form.unit,
      tileLengthMm: parseDecimal(form.tileLength),
      tileWidthMm: parseDecimal(form.tileWidth),
      tileThicknessMm: parseDecimal(form.tileThickness),
      jointWidthMm: parseDecimal(form.jointWidth),
      densityKgPerM3: product.densityKgPerM3,
      packWeightKg: form.packKg,
      wastagePercent: form.wastage,
    };
    try {
      const result = calculateGrout(input);
      setSnap({
        ...input,
        ...result,
        dimensionUnit: form.dimensionUnit,
        productId: product.id,
        productName: product.name,
        customWaste: form.customWaste,
        category: product.category,
        packagingLabel: product.packagingLabel,
        colour: form.colour,
        formulaVersion: product.formulaVersion,
        technicalDataSource: product.technicalDataSource,
        isReferenceProduct: product.isReferenceProduct,
        calculatedAt: new Date().toISOString(),
      });
    } catch (err) {
      toast(t(err.message), "error");
    }
  }

  function open(record) {
    const p = find(record.productId);
    setForm({
      productId: p.id,
      unit: record.areaUnit,
      area: String(record.area),
      packKg: p.packSizesKg.includes(record.packWeightKg) ? record.packWeightKg : p.packSizesKg[0],
      dimensionUnit: record.dimensionUnit ?? "mm",
      tileLength: String(record.tileLengthMm),
      tileWidth: String(record.tileWidthMm),
      tileThickness: String(record.tileThicknessMm),
      jointWidth: String(record.jointWidthMm),
      wastage: record.wastagePercent,
      customWaste: record.customWaste,
      colour: record.colour || "",
    });
    setTouched({});
    setSnap(record);
  }
  function save() {
    const record = saveEstimate(snap);
    if (!record) return toast(t("Could not save estimate."), "error");
    setSaved(loadEstimates());
    setSnap(record);
    toast(t("Saved"));
  }
  async function send(share) {
    const text = estimateText(snap, packNoun(snap, snap.packsRequired));
    try {
      if (share && navigator.share) return await navigator.share({ title: t("Grout estimate"), text });
      await navigator.clipboard.writeText(text);
      toast(t("Copied"));
    } catch (err) {
      if (err.name !== "AbortError") toast(t("Couldn't copy"), "error");
    }
  }
  // Legacy records were computed with unapproved placeholder data.
  const history = saved.filter((e) => e?.adjustedCoverageSqFt > 0 && find(e.productId));
  return (
    <div className="screen gr-page ck">
      <header>
        <div>
          <h1>{t("Grout calculator")}</h1>
          <p>{t("Estimate the grout required for your project.")}</p>
        </div>
      </header>
      <form ref={formRef} onSubmit={calculate} noValidate>
        <section className="gr-pick">
          <h2>{t("Choose a grout")}</h2>
          <GroutProductSelector
            products={products}
            value={form.productId}
            onChange={(id) => set(selection(find(id)))}
          />
          {!ready && (
            <p role="status">{t("Estimate pending: we need approved density and pack data for this grout.")}</p>
          )}
          {example && !ready && (
            <Button
              type="button"
              variant="secondary"
              onClick={() =>
                set({
                  ...selection(example),
                  area: form.area || "1000",
                  drafts: {},
                  tileWidth: form.tileWidth || "300",
                  tileLength: form.tileLength || "600",
                  tileThickness: form.tileThickness || "8",
                  jointWidth: form.jointWidth || "2",
                })
              }
            >
              {t("Try workbook example")}
            </Button>
          )}
          {product?.isReferenceProduct && (
            <p role="status">
              {t("Workbook example only")} · {product.name}
            </p>
          )}
          {!!product?.colours?.length && (
            <Field
              as="select"
              label={t("Colour")}
              value={form.colour}
              error={show("colour")}
              onChange={(e) => set({ colour: e.target.value })}
            >
              <option value="">{t("Choose a colour.")}</option>
              {product.colours.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Field>
          )}
        </section>
        <GroutMeasurements
          product={product}
          form={form}
          set={(patch) => set("area" in patch ? { ...patch, anchor: null } : patch)}
          onUnit={changeUnit}
          touch={(key) => setTouched((prev) => ({ ...prev, [key]: true }))}
          show={show}
        />
        <Button block type="submit" disabled={!ready}>
          {t("grout.calculate", "Calculate grout")}
        </Button>
      </form>
      {snap && (
        <section
          className="gr-result"
          key={snap.calculatedAt}
          ref={resultRef}
          tabIndex={-1}
          aria-label={t("Grout estimate")}
        >
          <div>
            <div className="gr-total">
              <Package size={24} strokeWidth={1.75} aria-hidden />
              {snap.isReferenceProduct && <p>{t("Workbook example only")}</p>}
              <h2>
                {t(snap.productName)} {snap.colour}
              </h2>
              <ResultSummary estimate={snap} />
            </div>
            <ResultActionRow
              items={[
                {
                  key: "save",
                  label: t(snap.id ? "Saved" : "Save"),
                  icon: snap.id ? BookmarkCheck : Bookmark,
                  disabled: !!snap.id,
                  onClick: save,
                },
                { key: "copy", label: t("Copy"), icon: Copy, onClick: () => send(false) },
                { key: "share", label: t("Share"), icon: Share2, onClick: () => send(true) },
                ...(!snap.isReferenceProduct
                  ? [{ key: "product", label: t("Product"), icon: Package, onClick: () => showProduct(snap.productId) }]
                  : []),
              ]}
            />
            <Button
              block
              variant="secondary"
              onClick={() => {
                setSnap(null);
                formRef.current.querySelector("input")?.focus();
              }}
            >
              {t("Edit")}
            </Button>
          </div>
          <div>
            <ResultRows estimate={snap} />
            <ResultDetails estimate={snap} />
            <p>
              {t(
                "Coverage is approximate. Actual use depends on tile dimensions, joint width and depth, site conditions, wastage and technique. Sufficient thin-set may reduce grout use.",
              )}
            </p>
          </div>
        </section>
      )}
      {!!history.length && (
        <section>
          <h2>{t("Saved")}</h2>
          {history.map((e) => (
            <SavedEstimateCard
              key={e.id}
              estimate={e}
              available
              onOpen={() => open(e)}
              onDelete={() => {
                deleteEstimate(e.id);
                setSaved(loadEstimates());
                if (snap?.id === e.id) setSnap(null);
              }}
            />
          ))}
        </section>
      )}
    </div>
  );
}
