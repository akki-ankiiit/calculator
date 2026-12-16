import React from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, IconButton } from "../ui.jsx";
import { useT } from "../../lib/i18n.js";
import { AreaField, PresetSelect, LengthField, NumberField, SliderLength, ThicknessSelector } from "./fields.jsx";
import { Size } from "../../screens/business/calc/Workspace.jsx";
import { LENGTH_UNITS } from "../../lib/calculators/index.ts";
import BlockSizeSelector from "./BlockSizeSelector.jsx";
import { BED_OPTIONS_MM, TILE_SIZES, blankZone, changeLengthUnit, measureFrom } from "../../lib/calculatorForm.js";

const seg = (t, label, value, onChange, options) => (
  <PresetSelect label={label} options={options.map(([v]) => v)} value={value} onChange={onChange} format={(o) => t(options.find(([v]) => v === o)[1])} />
);

export default function ProductFields({ config, state, set, errors }) {
  const t = useT();
  const v = state.v;
  const setV = (patch) => set({ v: { ...v, ...patch } });
  const text = (key, label, suffix, hint) => <NumberField label={label} suffix={suffix} hint={hint} value={v[key]} onChange={(val) => setV({ [key]: val })} error={errors[key]} />;
  const len = (key, label, hint) => <LengthField state={state} name={key} label={label} set={set} error={errors[key]} hint={hint} />;
  const rateHint = (has) => has ? undefined : t("From the product data sheet.");
  const cover = state.mode === "cover";

  const tilePicker = (setSize) => (
    <Size
      custom
      sizes={TILE_SIZES}
      units={LENGTH_UNITS}
      value={v.tile === "custom" ? "" : v.tile}
      unit={state.lengthUnit}
      changeUnit={(u) => set(changeLengthUnit(state, u))}
      onChange={(tile) => (tile ? setSize(tile) : setV({ tile: "custom" }))}
    />
  );
  const mmText = (n) => measureFrom(String(n), { ...state, lengthUnit: "mm" }, "length");

  switch (config.kind) {
    case "adhesive":
      return (
        <div className="stack">
          {config.supportedApplications?.length > 1 && (
            <PresetSelect label={t("Where it is used")} options={config.supportedApplications} value={v.application} onChange={(application) => setV({ application })} format={(o) => t(o)} />
          )}
          <ThicknessSelector state={state} name="mm" label={t("Adhesive bed thickness")} options={BED_OPTIONS_MM} set={set} error={errors.mm} hint={t("Use the compressed bed thickness, not the trowel notch size.")} />
          {seg(t, t("Application method"), v.applicationMethod, (applicationMethod) => setV({ applicationMethod }), [["single", "Single side"], ["back-butter", "Back buttering"], ["double", "Both sides"]])}
          {v.applicationMethod !== "single" && len("backButterMm", t("Adhesive on the tile back"))}
          {errors.applicationMethod && (
            <p className="field-msg is-error" role="alert">
              {t(errors.applicationMethod)}
            </p>
          )}
          {config.consumptionKgPerM2PerMm == null && text("kgM2Mm", t("Consumption"), "kg/m²/mm", rateHint(false))}
        </div>
      );

    case "grout":
    case "epoxy": {
      const setSize = (tile) => {
        const [l, w] = tile.split("x");
        setV({ tile, tileLength: mmText(l), tileWidth: mmText(w) });
      };
      return (
        <div className="stack">
          {tilePicker(setSize)}
          {v.tile === "custom" && (
            <div className="pair">
              {len("tileLength", t("Tile length"), undefined)}
              {len("tileWidth", t("Tile width"))}
            </div>
          )}
          <SliderLength
            state={state}
            name="tileThickness"
            label={t("Tile thickness")}
            min={1}
            max={30}
            step={1}
            set={set}
            error={errors.tileThickness}
            measure={v.tileThickness}
            onMeasure={(m) => setV({ tileThickness: m, ...(v.depthEdited ? {} : { jointDepth: m }) })}
          />
          <SliderLength state={state} name="jointWidth" label={t("Joint width")} min={0.5} max={10} step={0.5} set={set} error={errors.jointWidth} />
        </div>
      );
    }

    case "screed":
      return (
        <div className="stack">
          {seg(t, t("Floor"), v.floorShape === "uneven" && cover ? "uniform" : v.floorShape, (floorShape) => setV({ floorShape }), [["uniform", "Even thickness"], ["sloping", "Sloping"], ...(cover ? [] : [["uneven", "Uneven (zones)"]])])}
          {v.floorShape === "uniform" && <ThicknessSelector state={state} name="mm" label={t("Compacted thickness")} options={config.thicknessOptionsMm ?? [25, 30, 40, 50]} set={set} error={errors.mm} />}
          {v.floorShape === "sloping" && (
            <div className="pair">
              {len("mmMin", t("Thinnest point"))}
              {len("mmMax", t("Thickest point"))}
            </div>
          )}
          {v.floorShape === "uneven" && !cover && (
            <div className="stack tight">
              {v.zones.map((z, i) => (
                <div className="row-card" key={z.id}>
                  <div className="row-card-head">
                    <strong>{t("Zone {n}", { n: i + 1 })}</strong>
                    {v.zones.length > 1 && <IconButton icon={Trash2} label={t("Remove")} onClick={() => setV({ zones: v.zones.filter((x) => x.id !== z.id) })} />}
                  </div>
                  <div className="pair">
                    <AreaField state={state} label={t("Area")} measure={z.area} onMeasure={(area) => setV({ zones: v.zones.map((x) => (x.id === z.id ? { ...x, area } : x)) })} error={errors[`zone${i}`]} />
                    <LengthField state={state} label={t("Thickness")} measure={z.thickness} onMeasure={(thickness) => setV({ zones: v.zones.map((x) => (x.id === z.id ? { ...x, thickness } : x)) })} />
                  </div>
                </div>
              ))}
              <Button type="button" variant="secondary" icon={Plus} onClick={() => setV({ zones: [...v.zones, blankZone()] })}>
                {t("Add zone")}
              </Button>
            </div>
          )}
          {seg(t, t("Consumption is given as"), v.screedBasis, (screedBasis) => setV({ screedBasis }), [["rate", "kg per m² per mm"], ["density", "kg per m³"], ["yield", "Litres per bag"]])}
          {v.screedBasis === "rate" && text("kgM2Mm", t("Consumption"), "kg/m²/mm", rateHint(false))}
          {v.screedBasis === "density" && text("kgPerM3", t("Dry material"), "kg/m³", rateHint(false))}
          {v.screedBasis === "yield" && text("yieldLitresPerBag", t("Installed material per bag"), "L", rateHint(false))}
        </div>
      );

    case "plaster": {
      const coats = Number(v.coatCount);
      return (
        <div className="stack">
          {config.supportedApplications?.length > 1 && (
            <PresetSelect label={t("Where it is used")} options={config.supportedApplications} value={v.application} onChange={(application) => setV({ application })} format={(o) => t(o)} />
          )}
          {seg(t, t("Faces to plaster"), v.faces, (faces) => setV({ faces }), [["1", "One side"], ["2", "Both sides"]])}
          {seg(t, t("Thickness"), v.coatMode, (coatMode) => setV({ coatMode }), [["one", "Total thickness"], ["multiple", "Separate coats"]])}
          {v.coatMode === "one" ? (
            <ThicknessSelector state={state} name="mm" label={t("Plaster thickness")} options={config.thicknessOptionsMm ?? [10, 12, 15, 20]} set={set} error={errors.mm} />
          ) : (
            <div className="stack tight">
              {seg(t, t("Number of coats"), v.coatCount, (coatCount) => setV({ coatCount }), [["2", "2"], ["3", "3"]])}
              <div className="pair">
                {[0, 1, 2].slice(0, coats).map((i) => (
                  <LengthField key={i} state={state} name={`coat${i}`} label={t("Coat {n}", { n: i + 1 })} set={set} error={i === 0 ? errors.coats : undefined} />
                ))}
              </div>
            </div>
          )}
          <AreaField state={state} label={t("Reveals to add (optional)")} measure={v.revealsM2} onMeasure={(revealsM2) => setV({ revealsM2 })} error={errors.revealsM2} />
          {text("kgM2Mm", t("Consumption"), "kg/m²/mm", rateHint(false))}
        </div>
      );
    }

    case "aac":
      return (
        <div className="stack">
          <BlockSizeSelector state={state} set={set} errors={errors} />
          <div className="pair">
            {len("horizontalJoint", t("Horizontal joint"))}
            {len("verticalJoint", t("Vertical joint"), t("Use 0 only if vertical joints are left unfilled."))}
          </div>
          {text("litresPerKg", t("Installed mortar per kg"), "L/kg", rateHint(false))}
          <div className="pair">
            {len("firstCourseMm", t("First-course levelling (optional)"))}
            {v.firstCourseMm.canonical !== "" && len("wallLengthMm", t("Wall length for levelling"))}
          </div>
        </div>
      );

    case "cleaner":
      return (
        <div className="stack">
          {text("passes", t("Number of passes"), "")}
          {text("m2PerLitre", t("Coverage per litre"), "m²/L", t("From the product label."))}
          {seg(t, t("Coverage is for"), v.coverageBasis, (coverageBasis) => setV({ coverageBasis }), [["concentrate", "Cleaner as supplied"], ["solution", "Prepared solution"]])}
          {v.coverageBasis === "solution" && text("waterParts", t("Water to 1 part cleaner"), "parts")}
        </div>
      );
    default:
      return null;
  }
}
