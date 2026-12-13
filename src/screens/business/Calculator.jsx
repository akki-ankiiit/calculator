import React, { useEffect, useState } from "react";
import { Button, Disclosure, Field, Segmented, StickyBar, cx } from "../../components/ui.jsx";
import { BED_OPTIONS, SQFT_TO_SQM, TILE_SIZES, estimateBags, isValidArea } from "../../lib/calc.js";
import { formatNumber } from "../../lib/format.js";
import { useT } from "../../lib/i18n.js";
import { Chips } from "./Chips.jsx";
import CalcHero from "./CalcHero.jsx";
import { Package, Share2 } from "lucide-react";
import { CalcField, DimensionUnit, ProductGrid, ProductStage, ResultActionRow, WastageField } from "./calc/CalcKit.jsx";
import { dimensionText } from "../../lib/calculators/unitConversions.js";

const fmtArea = (n) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);
const brandOf = (p) => p.brand || (/^bondure\b/i.test(p.name) ? "Bondure" : "Kamdhenu");
const weights = (p) =>
  (p.packSizes || [])
    .filter((s) => /^\d+(\.\d+)?\s*kg$/i.test(s))
    .map(parseFloat)
    .filter((n) => n > 0 && Number.isFinite(n));
const fresh = (product = null) => ({
  product,
  area: "",
  unit: "sqft",
  tile: "600x600",
  bed: 4,
  dimensionUnit: "mm",
  wastage: 0,
});

export default function Calculator({ catalogue: products, back, toast, showProduct }) {
  const t = useT();
  const [step, setStep] = useState("product");
  const [f, setF] = useState(fresh);
  const [touched, setTouched] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    document.querySelector(".app-scroll")?.scrollTo({ top: 0 });
  }, [step]);

  const usable = products.filter(
    (p) =>
      !p.groutConfig &&
      Number.isFinite(p.coverage?.kgPerSqmPerMm) &&
      p.coverage.kgPerSqmPerMm > 0 &&
      weights(p).length &&
      (brandOf(p) !== "Bondure" || p.coverage.verified),
  );
  const product = usable.find((p) => p.id === f.product) || null;
  const brand = product ? brandOf(product) : f.brand || "Kamdhenu";
  const brands = [...new Set(["Kamdhenu", "Bondure", ...usable.map(brandOf)])];
  const choices = usable.filter((p) => brandOf(p) === brand);
  const at = product ? step : "product";
  const bags = product ? weights(product) : [];
  const bagKg = bags.includes(f.bagKg) ? f.bagKg : bags[0];
  const areaOk = isValidArea(f.area);
  const est = product
    ? estimateBags({
        area: f.exactArea ?? f.area,
        unit: f.unit,
        bedMm: f.bed,
        wastagePct: f.wastage,
        kgPerSqmPerMm: product.coverage.kgPerSqmPerMm,
        bagKg,
      })
    : null;
  const changeUnit = (unit) => {
    if (unit === f.unit || !areaOk) return set("unit")(unit);
    const value = f.exactArea ?? Number(f.area);
    const exactArea = unit === "sqm" ? value * SQFT_TO_SQM : value / SQFT_TO_SQM;
    setF({ ...f, unit, exactArea, area: String(Number(exactArea.toFixed(5)) || exactArea) });
  };
  const areaError = touched && !areaOk ? (Number(f.area) > 0 ? t("That's too large") : t("Enter an area")) : null;
  const sizes = TILE_SIZES.map((size) => ({
    ...size,
    label: size.value
      .split("x")
      .map((mm) => dimensionText(mm, f.dimensionUnit, 2))
      .join(" × "),
  }));
  const tile = `${sizes.find((x) => x.value === f.tile).label} ${f.dimensionUnit}`;
  const bedLabel = (mm) => dimensionText(mm, f.dimensionUnit, 4);
  const bed = `${bedLabel(f.bed)} ${f.dimensionUnit}`;
  const unitLabel = f.unit === "sqft" ? t("sq ft") : t("sq m");

  const share = async () => {
    const text = [
      t("Tile adhesive estimate (Adhikar)"),
      `${t(product.name)}: ${est.bags} ${est.bags === 1 ? t("bag") : t("bags")}, ${bagKg} kg each`,
      `${t("Area")}: ${fmtArea(Number(f.area))} ${unitLabel}, ${tile}, ${bed}`,
      t("Wastage: {percent}%", { percent: f.wastage }),
      ...(!product.coverage.verified ? [t("Provisional estimate. Confirm the coverage rate before ordering.")] : []),
    ].join("\n");
    if (navigator.share) return navigator.share({ title: t("Tile adhesive"), text }).catch(() => {});
    try {
      await navigator.clipboard.writeText(text);
      toast(t("Copied"));
    } catch {
      toast(t("Couldn't copy"), "error");
    }
  };

  const goBack = () => {
    if (at === "product") back();
    else setStep(at === "result" ? "size" : "product");
  };
  const startOver = () => {
    setF(fresh());
    setTouched(false);
    setStep("product");
  };
  const calculate = () => {
    setTouched(true);
    if (areaOk) setStep("result");
  };

  return (
    <div className="screen has-sticky rd ck material-page">
      <CalcHero title={t("Tile adhesive")} step={at} onBack={goBack}>
        {at === "product" ? (
          <div className="cl-head">
            <h2>{t("Choose a product")}</h2>
          </div>
        ) : null}
        {at === "size" ? <ProductStage product={product} onChange={() => setStep("product")} /> : null}
        {at === "result" ? (
          <div className="ck-answer" aria-live="polite">
            <ProductStage product={product} compact />
            <p className="ck-answer-count tnum">
              <strong>{formatNumber(est.bags)}</strong>
              <span>{est.bags === 1 ? t("bag") : t("bags")}</span>
            </p>
            <p className="ck-answer-sub tnum">{t("of {name}, {kg} kg each", { name: t(product.name), kg: bagKg })}</p>
          </div>
        ) : null}
      </CalcHero>

      <div className={cx("rd-body ck-body cl-step", at === "result" && "is-result")} key={at}>
        {at === "product" ? (
          <>
            <Segmented
              label={t("Brand")}
              value={brand}
              options={brands.map((value) => ({ value, label: value }))}
              onChange={(brand) => setF({ ...f, brand, product: null, bagKg: null })}
            />
            {choices.length ? (
              <ProductGrid
                products={choices}
                value={f.product}
                onChange={(id) => setF({ ...f, product: id, bagKg: null })}
                sub={(p) => t(p.short)}
                label={t("Product")}
              />
            ) : (
              <p role="status">{t("No approved adhesive coverage or bag sizes are available for this brand yet.")}</p>
            )}
          </>
        ) : null}

        {at === "size" ? (
          <>
            <CalcField label={t("Area")} id="ck-area">
              <div className="ck-area">
                <Field
                  label={t("Area")}
                  type="text"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  value={f.area}
                  maxLength={9}
                  error={areaError}
                  onChange={(e) => setF({ ...f, area: e.target.value, exactArea: null })}
                  onBlur={() => f.area && setTouched(true)}
                />
                <Segmented
                  label={t("Unit")}
                  value={f.unit}
                  onChange={changeUnit}
                  options={[
                    { value: "sqft", label: t("sq ft") },
                    { value: "sqm", label: t("sq m") },
                  ]}
                />
              </div>
            </CalcField>
            <CalcField label={t("Tile size")} id="ck-tile">
              <DimensionUnit value={f.dimensionUnit} onChange={set("dimensionUnit")} />
              <Chips
                label={t("Tile size")}
                hideLabel
                className="gr-presets"
                options={sizes}
                value={f.tile}
                onChange={(v) => setF((x) => ({ ...x, tile: v, bed: TILE_SIZES.find((s) => s.value === v).bed }))}
              />
            </CalcField>
            <CalcField label={`${t("Adhesive bed")} (${f.dimensionUnit})`} id="ck-bed">
              <Chips
                hideLabel
                label={t("Adhesive bed")}
                value={f.bed}
                onChange={set("bed")}
                options={BED_OPTIONS.map((n) => ({ value: n, label: bedLabel(n) }))}
              />
            </CalcField>
            <WastageField value={f.wastage} onChange={set("wastage")} />
            {bags.length > 1 && (
              <CalcField label={t("Pack size")} id="adh-pack">
                <Segmented
                  label={t("Pack size")}
                  value={bagKg}
                  onChange={set("bagKg")}
                  options={bags.map((value) => ({ value, label: `${value} kg` }))}
                />
              </CalcField>
            )}
          </>
        ) : null}

        {at === "result" ? (
          <>
            <ResultActionRow
              items={[
                { key: "share", label: t("Share"), icon: Share2, onClick: share },
                { key: "product", label: t("Product"), icon: Package, onClick: () => showProduct(product.id) },
              ]}
            />
            <dl className="ck-rows">
              {!product.coverage.verified && (
                <div>
                  <dt>{t("Provisional estimate. Confirm the coverage rate before ordering.")}</dt>
                </div>
              )}
              <div>
                <dt>{t("Total purchase weight")}</dt>
                <dd className="tnum">{fmtArea(est.bags * bagKg)} kg</dd>
              </div>
              <div>
                <dt>{t("Area")}</dt>
                <dd className="tnum">
                  {fmtArea(Number(f.area))} {unitLabel}
                </dd>
              </div>
              <div>
                <dt>{t("Tile size")}</dt>
                <dd className="tnum">{tile}</dd>
              </div>
              <div>
                <dt>{t("Wastage")}</dt>
                <dd className="tnum">{f.wastage}%</dd>
              </div>
              <div>
                <dt>{t("Material")}</dt>
                <dd className="tnum">≈ {formatNumber(est.kg)} kg</dd>
              </div>
            </dl>
            <Disclosure title={t("Details")}>
              <dl className="ck-rows is-quiet">
                <div>
                  <dt>{t("Adhesive bed")}</dt>
                  <dd className="tnum">{bed}</dd>
                </div>
                <div>
                  <dt>{t("Rate")}</dt>
                  <dd className="tnum">
                    {product.coverage.kgPerSqmPerMm} kg/m²/mm{product.coverage.verified ? "" : ` · ${t("placeholder")}`}
                  </dd>
                </div>
              </dl>
            </Disclosure>
          </>
        ) : null}
      </div>

      <StickyBar className={cx(at === "result" && "cl-bar")}>
        {at === "product" ? (
          <Button block disabled={!product} onClick={() => setStep("size")}>
            {t("Continue")}
          </Button>
        ) : at === "size" ? (
          <Button block onClick={calculate}>
            {t("Calculate bags")}
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={() => setStep("size")}>
              {t("Edit")}
            </Button>
            <Button onClick={startOver}>{t("New calculation")}</Button>
          </>
        )}
      </StickyBar>
    </div>
  );
}
