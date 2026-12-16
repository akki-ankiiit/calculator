import type { ProductConfig } from "./productRegistry.ts";

/** Bottle size is the 1 L net quantity printed on the ShineX label. Coverage and dilution are entered by the customer. */
export const CLEANERS: ProductConfig[] = [
  {
    id: "shinex",
    name: "ShineX Tile Cleaner",
    brand: "Kamdhenu",
    category: "Tile Cleaner",
    packageType: "Bottle",
    packageVolumeL: 1,
    availablePackSizes: [1],
    calculationMethod: "cleaner",
    kind: "cleaner",
    formulaVersion: "cleaner-v2",
    dataStatus: { packaging: "approved", coverage: "missing", dilution: "missing", surfaces: "missing" },
  },
];
