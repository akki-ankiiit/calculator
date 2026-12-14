import React, { useRef, useState } from "react";
import { Bookmark, BookmarkCheck, Copy, Package, Share2 } from "lucide-react";
import { Button, Field } from "../../components/ui.jsx";
import { useT } from "../../lib/i18n.js";
import { calculateGrout } from "../../lib/calculators/grout.ts";
import {
  PROVISIONAL_DENSITY,
  buildGroutProducts,
  isCalculable,
  packNoun,
} from "../../lib/calculators/groutProducts.js";
import { parseDecimal, validateGroutForm } from "../../lib/calculators/groutValidation.js";
import { convertArea, dimensionText } from "../../lib/calculators/unitConversions.js";
import { deleteEstimate, estimateText, loadEstimates, saveEstimate } from "../../lib/estimates.js";
import { Chosen, Estimate, ProductPicker } from "./calc/Flow.jsx";
import { ResultDetails, SavedEstimateCard } from "./grout/GroutParts.jsx";
import GroutMeasurements from "./grout/GroutMeasurements.jsx";
import { Advanced, ProjectHeader, Preview, Submit } from "./calc/Workspace.jsx";

const selection = (p) => ({ productId: p?.id, packKg: p?.packSizesKg[0] ?? null, colour: "", density: "" });
const displayArea = (n) => (n < 0.01 ? String(n) : String(Number(n.toFixed(2))));

export default function GroutCalculator({ catalogue, toast, showProduct, step, setStep, home }) {
  const products = buildGroutProducts(catalogue).sort((a, b) => Number(b.id === "grout") - Number(a.id === "grout"));
  const t = useT();
  const example = import.meta.env.DEV ? buildGroutProducts([], { includeReference: true })[0] : null;
  const find = (id) => products.find((p) => p.id === id) || (example?.id === id ? example : null);
  const fresh = () => ({
    ...selection(products[0]),
    unit: "sqft",
    dimensionUnit: "mm",
    area: "",
    tileLength: "600",
    tileWidth: "600",
    tileThickness: "8",
    jointWidth: "2",
    wastage: 10,
  });
  const [form, setForm] = useState(fresh);
  const [touched, setTouched] = useState({});
  const [snap, setSnap] = useState(null);
  const [saved, setSaved] = useState(loadEstimates);
  const formRef = useRef(null);
  const product = find(form.productId);
  const ready = isCalculable(product);
  const typicalDensity = PROVISIONAL_DENSITY[product?.category] ?? PROVISIONAL_DENSITY.other;
  const entered = !ready && form.density ? parseDecimal(form.density) : null;
  const enteredOk = entered > 0 && entered <= 10;
  const density = ready ? product.densityKgPerM3 / 1000 : enteredOk ? entered : typicalDensity;
  const densitySource = ready ? "verified" : enteredOk ? "entered" : "provisional";
  // Until a product has approved density data, check the form against the density that will be used
  const checked =
    product && !ready ? { ...product, verificationStatus: "verified", densityKgPerM3: density * 1000 } : product;
  const errors = validateGroutForm(form, checked);
  if (entered !== null && !enteredOk) errors.density = "Enter density in kg/L, not kg/m³ (0–10 kg/L).";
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

  function calculate(e) {
    e.preventDefault();
    setTouched({ all: true });
    if (Object.keys(errors).length) {
      if (errors.wastage || errors.colour || errors.product || errors.density)
        formRef.current.querySelector("details").open = true;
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
      wastagePercent: form.wastage,
    };
    try {
      input.densityKgPerM3 = density * 1000;
      input.packWeightKg = form.packKg;
      const result = calculateGrout(input);
      setSnap({
        ...input,
        ...result,
        densitySource,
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
      setStep(2);
    } catch (err) {
      toast(t(err.message), "error");
    }
  }

  function open(record) {
    const p = find(record.productId) || products[0];
    setForm({
      productId: p?.id,
      unit: record.areaUnit,
      area: String(record.area),
      packKg: p?.packSizesKg.includes(record.packWeightKg) ? record.packWeightKg : p?.packSizesKg[0],
      dimensionUnit: record.dimensionUnit ?? "mm",
      tileLength: String(record.tileLengthMm),
      tileWidth: String(record.tileWidthMm),
      tileThickness: String(record.tileThicknessMm),
      jointWidth: String(record.jointWidthMm),
      wastage: record.wastagePercent,
      customWaste: record.customWaste,
      colour: record.colour || "",
      density: record.densitySource === "entered" ? String(record.densityKgPerM3 / 1000) : "",
    });
    setTouched({});
    setSnap(record);
    setStep(2);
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
  if (!product) return <p>{t("No grout products available.")}</p>;
  if (step === 0)
    return (
      <ProductPicker
        products={products}
        product={product}
        select={(p) => {
          if (p.id !== product.id) set(selection(p));
        }}
        packs={product.packSizesKg}
        pack={form.packKg}
        changePack={(packKg) => set({ packKg })}
        next={() => setStep(1)}
      >
        {!!history.length && (
          <details className="panel saved">
            <summary>
              {t("Saved")} ({history.length})
            </summary>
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
          </details>
        )}
      </ProductPicker>
    );
  if (step === 2 && snap) {
    const unit = snap.dimensionUnit ?? "mm";
    const dim = (n) => dimensionText(n, unit);
    const noun = t(packNoun(snap, snap.packsRequired));
    const rows = [
      ["Purchase quantity", `${snap.packsRequired} ${noun} · ${displayArea(snap.purchaseQuantityKg)} kg`],
      ["Estimated surplus", `${displayArea(snap.estimatedSurplusKg)} kg`],
      ["Area", `${displayArea(snap.area)} ${t(snap.areaUnit === "sqft" ? "sq ft" : "sq m")}`],
      ["Tile size", `${dim(snap.tileWidthMm)} × ${dim(snap.tileLengthMm)} ${unit}`],
      ["Tile thickness", `${dim(snap.tileThicknessMm)} ${unit}`],
      ["Joint width", `${dim(snap.jointWidthMm)} ${unit}`],
      ["Wastage", `${snap.wastagePercent}%`],
      ["Grout density", `${displayArea(snap.densityKgPerM3 / 1000)} kg/L`],
      ...(snap.colour ? [["Colour", snap.colour]] : []),
    ];
    return (
      <Estimate
        title="Grout needed"
        product={find(snap.productId)}
        pack={snap.packWeightKg}
        quantity={`${displayArea(snap.requiredKg)} kg`}
        caption={`${snap.packsRequired} ${noun} · ${t("{kg} kg each · {total} kg in total", {
          kg: displayArea(snap.packWeightKg),
          total: displayArea(snap.purchaseQuantityKg),
        })}`}
        rows={rows}
        note={
          snap.isReferenceProduct
            ? t("Workbook example only")
            : snap.densitySource === "provisional"
              ? t(
                  "Provisional estimate. Based on a typical density of {density} kg/L. Confirm with the product data sheet.",
                  {
                    density: displayArea(snap.densityKgPerM3 / 1000),
                  },
                )
              : snap.densitySource === "entered"
                ? t("Based on the density you entered.")
                : null
        }
        edit={() => setStep(1)}
        start={home}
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
          ...(!snap.isReferenceProduct && snap.productId
            ? [{ key: "product", label: t("Product"), icon: Package, onClick: () => showProduct(snap.productId) }]
            : []),
        ]}
      >
        {snap.densitySource !== "verified" && (
          <button
            className="density-link"
            onClick={() => {
              setStep(1);
              requestAnimationFrame(() => {
                const field = formRef.current?.querySelector(".density input");
                if (field) {
                  field.closest("details").open = true;
                  field.focus();
                }
              });
            }}
          >
            {t("Change grout density")}
          </button>
        )}
        <ResultDetails estimate={snap} />
      </Estimate>
    );
  }
  return (
    <div className="workspace">
      <form className="panel stack" ref={formRef} onSubmit={calculate} noValidate>
        <ProjectHeader
          reset={() => {
            setForm({ ...fresh(), ...selection(product), packKg: form.packKg });
            setSnap(null);
            setTouched({});
            formRef.current.querySelector("details").open = false;
          }}
        />
        <Chosen product={product} pack={form.packKg} change={() => setStep(0)} />
        <GroutMeasurements
          form={form}
          set={set}
          onUnit={changeUnit}
          touch={(key) => setTouched((prev) => ({ ...prev, [key]: true }))}
          show={show}
        />
        <Advanced>
          <Field
            label={t("Wastage")}
            suffix="%"
            inputMode="decimal"
            value={form.customWaste ?? form.wastage}
            error={show("wastage")}
            onChange={(e) => set({ customWaste: e.target.value, wastage: parseDecimal(e.target.value) })}
          />
          {!ready && (
            <Field
              className="density"
              label={t("Grout density")}
              hint={t(
                "Leave blank to use {density} kg/L, a typical value. Use the product data sheet if you have it.",
                { density: typicalDensity },
              )}
              placeholder={String(typicalDensity)}
              inputMode="decimal"
              suffix="kg/L"
              value={form.density}
              error={show("density")}
              onChange={(e) => set({ density: e.target.value })}
            />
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
                  tileWidth: "300",
                  tileLength: "600",
                  custom: false,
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
        </Advanced>
        <Submit label={t("grout.calculate")} />
      </form>
      <Preview
        length={form.tileLength}
        width={form.tileWidth}
        joint={form.jointWidth}
        thickness={form.tileThickness}
        unit={form.dimensionUnit}
      />
    </div>
  );
}
