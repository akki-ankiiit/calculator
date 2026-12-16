import type { ProductConfig } from "./productRegistry.ts";
import { EPOXY_CONFIG } from "../lib/calculators/epoxy.ts";

/**
 * Both grouts use the MYK workbook joint formula, as the Adhikar calculator already does.
 * The mass per litre is the figure already in the calculator and pre-fills an editable field.
 */
export const GROUTS: ProductConfig[] = [
  {
    id: "grout",
    name: "Tile Grout",
    brand: "Kamdhenu",
    category: "Cementitious Tile Grout",
    packageType: "Pack",
    packageWeightKg: 1,
    availablePackSizes: [1],
    calculationMethod: "joint-filler",
    kind: "grout",
    materialKgPerLitre: 1.7,
    jointMethod: "mykl",
    formulaVersion: "joint-filler-v2",
    dataStatus: { packaging: "existing", materialKgPerLitre: "existing", jointMethod: "existing" },
  },
  {
    id: "infinity",
    name: "Infinia Epoxy",
    brand: "Kamdhenu",
    category: "Epoxy Grout",
    packageType: "Kit",
    packageWeightKg: EPOXY_CONFIG.packWeightKg,
    availablePackSizes: [EPOXY_CONFIG.packWeightKg, 1],
    calculationMethod: "joint-filler",
    kind: "epoxy",
    materialKgPerLitre: EPOXY_CONFIG.densityKgPerM3 / 1000,
    jointMethod: "mykl",
    formulaVersion: "joint-filler-v2",
    dataStatus: { packaging: "existing", materialKgPerLitre: "existing", jointMethod: "existing" },
  },
];
