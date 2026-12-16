import type { ProductConfig } from "./productRegistry.ts";

const base = {
  brand: "Kamdhenu" as const,
  category: "Tile Adhesive",
  packageType: "Bag" as const,
  packageWeightKg: 20,
  availablePackSizes: [20],
  calculationMethod: "linear-rate" as const,
  kind: "adhesive" as const,
  formulaVersion: "adhesive-v2",
};

/**
 * Consumption for K50 to K90 is the figure already used in the Adhikar calculator. It
 * pre-fills an editable field. Kamdhenu X has no figure yet, so the customer enters it.
 * Supported applications follow each pack's own listed uses.
 */
export const ADHESIVES: ProductConfig[] = [
  {
    ...base,
    id: "k50",
    name: "K50",
    consumptionKgPerM2PerMm: 1.5,
    supportedApplications: ["Internal floor", "Internal wall"],
    dataStatus: { packaging: "approved", consumption: "existing", applications: "existing" },
  },
  {
    ...base,
    id: "k60",
    name: "K60 Superior",
    consumptionKgPerM2PerMm: 1.5,
    supportedApplications: ["Internal floor", "Internal wall", "External wall"],
    dataStatus: { packaging: "approved", consumption: "existing", applications: "existing" },
  },
  {
    ...base,
    id: "k80",
    name: "K80 Superior",
    consumptionKgPerM2PerMm: 1.6,
    supportedApplications: ["Internal floor", "Internal wall", "Tile-on-tile", "Natural stone"],
    dataStatus: { packaging: "approved", consumption: "existing", applications: "existing" },
  },
  {
    ...base,
    id: "k90",
    name: "K90 Paramount",
    consumptionKgPerM2PerMm: 1.6,
    supportedApplications: ["External wall", "External floor", "Elevation", "Natural stone"],
    dataStatus: { packaging: "approved", consumption: "existing", applications: "existing" },
  },
  {
    ...base,
    id: "kamdhenu-x",
    name: "Kamdhenu X",
    category: "Deformable Tile Adhesive",
    supportedApplications: ["Internal floor", "Internal wall", "External wall", "External floor", "Elevation", "Natural stone"],
    dataStatus: { packaging: "approved", consumption: "missing", applications: "existing" },
  },
];
