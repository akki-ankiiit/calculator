import React, { useRef, useState } from "react";
import { Package, Share2 } from "lucide-react";
import { Segmented } from "../../components/ui.jsx";
import { BED_OPTIONS, SQFT_TO_SQM, TILE_SIZES, WASTAGE_OPTIONS, estimateBags, isValidArea } from "../../lib/calc.js";
import { dimensionText } from "../../lib/calculators/unitConversions.js";
import { useT } from "../../lib/i18n.js";
import { AreaInput } from "./grout/GroutParts.jsx";
import { ProductStage } from "./calc/CalcKit.jsx";
import { Chosen, Estimate, ProductPicker } from "./calc/Flow.jsx";
import { ProjectHeader, Advanced, DimensionControl, Preview, Size, Submit } from "./calc/Workspace.jsx";

const fmt = (n) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);
const brand = (p) => p.brand || (/^bondure\b/i.test(p.name) ? "Bondure" : "Kamdhenu");
const weights = (p) =>
  (p.packSizes || [])
    .filter((s) => /^\d+(\.\d+)?\s*kg$/i.test(s))
    .map(parseFloat)
    .filter((n) => n > 0 && Number.isFinite(n));
const fresh = { area: "", unit: "sqft", tile: "600x600", bed: 4, dimensionUnit: "mm", wastage: 0 };

export default function Calculator({ catalogue, toast, showProduct, step, setStep, home }) {
  const t = useT();
  const [f, setForm] = useState(fresh);
  const [touched, setTouched] = useState(false);
  const form = useRef(null);
  const set = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const usable = catalogue.filter(
    (p) =>
      !p.groutConfig &&
      Number.isFinite(p.coverage?.kgPerSqmPerMm) &&
      p.coverage.kgPerSqmPerMm > 0 &&
      weights(p).length &&
      (brand(p) !== "Bondure" || p.coverage.verified),
  );
  const product = usable.find((p) => p.id === f.product) || usable[0];
  if (!product)
    return <p role="status">{t("No approved adhesive coverage or bag sizes are available for this brand yet.")}</p>;
  const bags = weights(product);
  const bagKg = bags.includes(f.bagKg) ? f.bagKg : bags[0];
  const areaOk = isValidArea(f.area);
  const changeUnit = (unit) => {
    if (unit === f.unit) return;
    if (!areaOk) return set({ unit });
    const value = f.exactArea ?? Number(f.area);
    const exactArea = unit === "sqm" ? value * SQFT_TO_SQM : value / SQFT_TO_SQM;
    set({ unit, exactArea, area: String(Number(exactArea.toFixed(5)) || exactArea) });
  };
  const est = estimateBags({
    area: f.exactArea ?? f.area,
    unit: f.unit,
    bedMm: f.bed,
    wastagePct: f.wastage,
    kgPerSqmPerMm: product.coverage.kgPerSqmPerMm,
    bagKg,
  });
  const [width, length] = f.tile.split("x");
  const dim = (n) => dimensionText(n, f.dimensionUnit, 4);
  const bed = `${dim(f.bed)} ${f.dimensionUnit}`;
  const count = `${fmt(est.bags)} ${t(est.bags === 1 ? "bag" : "bags")}`;
  const note = !product.coverage.verified && t("Provisional estimate. Confirm the coverage rate before ordering.");
  const rows = [
    ["Total purchase weight", `${fmt(est.bags * bagKg)} kg`],
    ["Material", `≈ ${fmt(est.kg)} kg`],
    ["Area", `${fmt(f.area)} ${t(f.unit === "sqft" ? "sq ft" : "sq m")}`],
    ["Tile size", `${dim(width)} × ${dim(length)} ${f.dimensionUnit}`],
    ["Adhesive bed", bed],
    ["Wastage", `${f.wastage}%`],
    ["Rate", `${product.coverage.kgPerSqmPerMm} kg/m²/mm`],
  ];
  const share = async () => {
    const text = [
      t("Tile adhesive estimate (Adhikar)"),
      `${t(product.name)}: ${count} × ${bagKg} kg`,
      ...rows.map(([k, v]) => `${t(k)}: ${v}`),
      note,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      if (navigator.share) return await navigator.share({ title: t("Tile adhesive"), text });
      await navigator.clipboard.writeText(text);
      toast(t("Copied"));
    } catch (err) {
      if (err.name !== "AbortError") toast(t("Couldn't copy"));
    }
  };
  if (step === 0)
    return (
      <ProductPicker
        products={usable.map((p) => ({ ...p, name: `${brand(p)} ${p.name}` }))}
        product={product}
        select={(p) => set({ product: p.id, bagKg: null })}
        packs={bags}
        pack={bagKg}
        changePack={(bagKg) => set({ bagKg })}
        next={() => setStep(1)}
      />
    );
  if (step === 2)
    return (
      <Estimate
        title="Bags required"
        product={product}
        pack={bagKg}
        art={<ProductStage compact product={product} />}
        quantity={count}
        caption={`${fmt(est.bags * bagKg)} kg · ${t("Total purchase weight")}`}
        note={note}
        rows={rows.slice(1)}
        edit={() => setStep(1)}
        start={home}
        items={[
          { key: "share", label: t("Share"), icon: Share2, onClick: share },
          { key: "product", label: t("Product"), icon: Package, onClick: () => showProduct(product.id) },
        ]}
      />
    );
  return (
    <div className="workspace">
      <form
        className="panel stack"
        ref={form}
        onSubmit={(e) => {
          e.preventDefault();
          setTouched(true);
          if (areaOk) setStep(2);
          else form.current.querySelector("input").focus();
        }}
      >
        <ProjectHeader
          reset={() => {
            setForm({ ...fresh, product: product.id, bagKg });
            setTouched(false);
            form.current.querySelector("details").open = false;
          }}
        />
        <Chosen product={product} pack={bagKg} change={() => setStep(0)} />
        <AreaInput
          area={f.area}
          unit={f.unit}
          onArea={(area) => set({ area, exactArea: null })}
          onUnit={changeUnit}
          error={touched && !areaOk ? t(Number(f.area) > 0 ? "That's too large" : "Enter an area") : null}
          onBlur={() => setTouched(true)}
        />
        <Size
          sizes={TILE_SIZES.map((s) => s.value)}
          value={f.tile}
          unit={f.dimensionUnit}
          changeUnit={(dimensionUnit) => set({ dimensionUnit })}
          onChange={(tile) => set({ tile, bed: TILE_SIZES.find((s) => s.value === tile).bed })}
        />
        <DimensionControl
          label={t("Adhesive bed")}
          unit={f.dimensionUnit}
          mm={f.bed}
          options={BED_OPTIONS}
          onChange={(bed) => set({ bed })}
        />
        <Advanced>
          <div>
            {t("Wastage")}
            <Segmented
              label={t("Wastage")}
              value={f.wastage}
              onChange={(wastage) => set({ wastage })}
              options={WASTAGE_OPTIONS.map((value) => ({ value, label: `${value}%` }))}
            />
          </div>
        </Advanced>
        <Submit label={t("Calculate bags")} />
      </form>
      <Preview length={length} width={width} bed={f.bed} unit={f.dimensionUnit} />
    </div>
  );
}
