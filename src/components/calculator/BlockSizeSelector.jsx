import React from "react";
import { useT } from "../../lib/i18n.js";
import { AAC_BLOCKS, measureFrom } from "../../lib/calculatorForm.js";
import { PresetSelect, LengthField } from "./fields.jsx";

/** AAC block presets (length × height × thickness, mm). All three stay editable */
export default function BlockSizeSelector({ state, set, errors }) {
  const t = useT();
  const v = state.v;
  const choose = (block) => {
    if (block === "custom") return set({ v: { ...v, block } });
    const [l, h, b] = block.split("x");
    const mm = (n) => measureFrom(n, { ...state, lengthUnit: "mm" }, "length");
    set({ v: { ...v, block, blockLength: mm(l), blockHeight: mm(h), blockThickness: mm(b) } });
  };
  return (
    <PresetSelect label={t("Block size (mm)")} options={AAC_BLOCKS} value={v.block} onChange={choose} format={(o) => o.replaceAll("x", " × ")} custom>
      <div className="trio">
        <LengthField state={state} name="blockLength" label={t("Block length")} set={(p) => set({ ...p, v: { ...p.v, block: "custom" } })} error={errors.blockLength} />
        <LengthField state={state} name="blockHeight" label={t("Block height")} set={(p) => set({ ...p, v: { ...p.v, block: "custom" } })} error={errors.blockHeight} />
        <LengthField state={state} name="blockThickness" label={t("Block thickness")} set={(p) => set({ ...p, v: { ...p.v, block: "custom" } })} error={errors.blockThickness} />
      </div>
    </PresetSelect>
  );
}
