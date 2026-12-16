import React from "react";
import { useT } from "../../lib/i18n.js";
import { packNoun } from "../../lib/estimates.js";

const num = (n, dp = 2) => new Intl.NumberFormat("en-IN", { maximumFractionDigits: dp }).format(n);

/** The customer's own numbers, step by step, in plain words. A row with a third item of true is a headline row, shown before "View all" */
export function breakdownRows(t, { result, coverage, areaUnit }) {
  const sq = (m2, sqft) => (areaUnit === "sqm" ? `${num(m2)} ${t("sq m")}` : `${num(sqft)} ${t("sq ft")}`);
  const rows = [];
  if (coverage) {
    const c = coverage;
    rows.push(
      [t("Packs available"), `${c.packages} × ${num(c.packageSize)} ${c.materialUnit}`],
      [t("Total material"), `${num(c.availableMaterial)} ${c.materialUnit}`],
      [t("Usable after additional material"), `${num(c.usableMaterial)} ${c.materialUnit}`],
    );
    return { rows, total: [t("Area you can cover"), sq(c.coverableAreaM2, c.coverableAreaSqFt)] };
  }
  const r = result;
  rows.push([t("Application area"), sq(r.netAreaM2, r.netAreaSqFt), true]);
  if (r.excludedAreaM2 > 0) rows.push([t("Deducted openings"), `${num(r.excludedAreaM2)} ${t("sq m")}`]);
  if (r.thicknessMm != null) rows.push([t("Effective thickness"), `${num(r.thicknessMm, 3)} mm`]);
  const jf = r.jointFill;
  if (jf) {
    rows.push(
      [t("Coverage per pack"), sq(jf.effectiveCoverageSqM, jf.effectiveCoverageSqFt), true],
      [t("Theoretical coverage per pack"), sq(jf.theoreticalCoverageSqM, jf.theoreticalCoverageSqFt)],
      [t("Consumption per square metre"), `${num(jf.consumptionKgPerSqM)} ${r.materialUnit}/m²`],
    );
  }
  if (r.volumePerM2 != null && !jf) rows.push([t("Material volume per square metre"), `${num(r.volumePerM2, 3)} L/m²`]);
  if (r.blocks != null) rows.push([t("Approximate blocks"), num(r.blocks, 0)]);
  rows.push(
    [t("Material before allowance"), `${num(r.baseMaterial)} ${r.materialUnit}`],
    [`${t("Additional material")} (${num(r.wastagePercent)}%)`, `${num(r.additionalMaterial)} ${r.materialUnit}`],
    [t("Total material requirement"), `${num(r.totalMaterial)} ${r.materialUnit}`, true],
    [t("Package size"), `${num(r.packageSize)} ${r.materialUnit}`],
    [t("Total purchased quantity"), `${num(r.purchasedMaterial)} ${r.materialUnit}`, true],
    [t("Remaining material"), `${num(r.remainingMaterial)} ${r.materialUnit}`],
  );
  if (r.runningMetresPerPack != null) rows.push([t("Joint length per pack"), `${num(r.runningMetresPerPack, jf ? 2 : 1)} m · ${num(r.runningFeetPerPack, jf ? 2 : 1)} ft`]);
  if (r.range) rows.push([t("Quantity range"), `${r.range.low.packagesRequired}–${r.range.high.packagesRequired} ${packNoun(r.packageType, 2)}`]);
  return { rows, total: [t("Required packages"), `${r.packagesRequired} ${packNoun(r.packageType, r.packagesRequired)}`] };
}
