import React, { useState } from "react";
import { Button, Disclosure, Field, Segmented } from "../../../components/ui.jsx";
import { useT } from "../../../lib/i18n.js";
import { CalcField, DimensionUnit } from "../calc/CalcKit.jsx";
import { dimensionText, toMm } from "../../../lib/calculators/unitConversions.js";
import { parseDecimal } from "../../../lib/calculators/groutValidation.js";
import { AreaInput, PackSizeSelector, TileDimensionInputs } from "./GroutParts.jsx";
import TileDimensionIllustration from "./TileDimensionIllustration.jsx";

const sizes = ["300x300", "300x600", "600x600", "600x1200", "800x800", "800x1600", "1200x1200", "1200x2400"];
const allowances = [0, 10, 12.5, 15];

export default function GroutMeasurements({ product, form, set, show, touch, onUnit }) {
  const t = useT();
  const [focus, setFocus] = useState(null);
  const unit = form.dimensionUnit ?? "mm";
  // The form stays in mm. Keep drafts so typing a decimal never reformats the active field.
  const drafts = form.drafts ?? {};
  const displayed = {};
  for (const key of ["tileWidth", "tileLength", "tileThickness", "jointWidth"]) {
    displayed[key] = drafts[key] ?? (form[key] ? dimensionText(form[key], unit) : "");
  }
  const edit = (key, text) => {
    const n = parseDecimal(text);
    set({ drafts: { ...drafts, [key]: text }, [key]: Number.isFinite(n) ? String(toMm(n, unit)) : "" });
  };
  const dims = `${form.tileWidth}x${form.tileLength}`;
  const preset = sizes.includes(dims) ? dims : "";
  const chooseSize = (e) => {
    const [tileWidth, tileLength] = e.target.value.split("x");
    set({
      tileWidth,
      tileLength: tileLength || "",
      drafts: { ...drafts, tileWidth: undefined, tileLength: undefined },
    });
  };
  return (
    <>
      <CalcField label={t("Total surface area")} id="gr-area">
        <AreaInput
          area={form.area}
          unit={form.unit}
          onArea={(area) => set({ area, exactArea: null })}
          onUnit={onUnit}
          error={show("area")}
          onBlur={() => touch("area")}
        />
      </CalcField>
      <section className="gr-measure">
        <h2>{t("Tile dimensions")}</h2>
        <DimensionUnit value={unit} onChange={(dimensionUnit) => set({ dimensionUnit, drafts: {} })} />
        <Field as="select" label={t("Width × length")} value={preset} onChange={chooseSize}>
          <option value="">{t("Custom size")}</option>
          {sizes.map((size) => (
            <option key={size} value={size}>
              {size
                .split("x")
                .map((mm) => dimensionText(mm, unit, 2))
                .join(" × ")}{" "}
              {unit}
            </option>
          ))}
        </Field>
        <TileDimensionIllustration
          length={form.tileLength}
          width={form.tileWidth}
          thickness={form.tileThickness}
          joint={form.jointWidth}
          unit={unit}
          focus={focus}
        />
        <TileDimensionInputs
          values={displayed}
          unit={unit}
          errors={{ length: show("length"), width: show("width"), thickness: show("thickness"), joint: show("joint") }}
          onChange={edit}
          onFocus={setFocus}
          onBlur={(key) => {
            setFocus(null);
            touch(key);
          }}
        />
        <p>{t("Use the actual tile thickness. The estimate assumes full-depth joints.")}</p>
      </section>
      {product?.packSizesKg.length > 0 && (
        <CalcField label={t("Pack size")} id="gr-pack">
          {product.packSizesKg.length === 1 ? (
            <strong>{product.packSizesKg[0]} kg</strong>
          ) : (
            <PackSizeSelector
              product={product}
              value={form.packKg}
              onChange={(packKg) => set({ packKg })}
              error={show("pack")}
            />
          )}
        </CalcField>
      )}
      <CalcField label={t("Allow for wastage")} id="gr-waste">
        {form.customWaste == null ? (
          <Segmented
            label={t("Allow for wastage")}
            options={allowances.map((value) => ({ value, label: `${value}%` }))}
            value={form.wastage}
            onChange={(wastage) => set({ wastage })}
          />
        ) : (
          <Field
            label={t("Custom wastage")}
            suffix="%"
            inputMode="decimal"
            value={form.customWaste}
            error={show("wastage")}
            onBlur={() => touch("wastage")}
            onChange={(e) => set({ customWaste: e.target.value, wastage: parseDecimal(e.target.value) })}
          />
        )}
        <p>{t("Allow for grout lost during application, spillage and cleanup.")}</p>
        <Disclosure title={t("How wastage works")}>
          {t(
            "The workbook recommends reducing theoretical coverage by 10–15%. Your selected percentage reduces the area each pack covers.",
          )}
        </Disclosure>
        <Button
          type="button"
          variant="secondary"
          onClick={() =>
            set(form.customWaste == null ? { customWaste: String(form.wastage) } : { customWaste: null, wastage: 10 })
          }
        >
          {form.customWaste == null ? t("Custom wastage") : t("Use standard options")}
        </Button>
      </CalcField>
    </>
  );
}
