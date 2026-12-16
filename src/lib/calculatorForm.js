/**
 * Glue between the calculator screens and the pure engine. It holds the form state shape,
 * unit switching (the canonical value never changes, only the shown text) and the mapping
 * from what the person typed to the engine's input contract. No React in here.
 */
import { calculate, calculateCoverage, editMeasure, emptyMeasure, reunit } from "./calculators/index.ts";
import { EPOXY_CONFIG, EPOXY_DEFAULTS, calculateEpoxy } from "./calculators/epoxy.ts";
import { getProductConfig, packSizesOf } from "../data/productRegistry.ts";

export const isMeasure = (o) => !!o && typeof o === "object" && "canonical" in o;
let uid = 0;
export const nextId = () => `r${(uid += 1)}`;

export const TILE_SIZES = ["300x300", "300x450", "300x600", "600x600", "600x1200", "800x800", "800x1600", "1200x1200", "1200x1800", "1200x2400", "1600x3200"];
export const BED_OPTIONS_MM = [2, 3, 4, 5, 6, 8, 10, 12];
export const AAC_BLOCKS = ["600x200x75", "600x200x100", "600x200x125", "600x200x150", "600x200x200", "600x200x230", "625x240x100", "625x240x150"];
export const WASTAGE_CHOICES = ["0", "5", "10", "15", "custom"];

const mmMeasure = (n) => editMeasure(String(n), "mm", "length");
export const blankRoom = () => ({ id: nextId(), mode: "size", area: emptyMeasure, length: emptyMeasure, width: emptyMeasure });
export const blankOpening = () => ({ id: nextId(), width: emptyMeasure, height: emptyMeasure, count: "1" });
export const blankZone = () => ({ id: nextId(), area: emptyMeasure, thickness: emptyMeasure });

/** Measurements shown in the product's own length unit. Start in mm so presets read naturally */
function defaultsFor(config) {
  const shared = { tile: `${EPOXY_DEFAULTS.tileLengthMm}x${EPOXY_DEFAULTS.tileWidthMm}` };
  switch (config.kind) {
    case "adhesive":
      return {
        application: config.supportedApplications?.[0] ?? "",
        applicationMethod: "single",
        mm: mmMeasure(3),
        backButterMm: mmMeasure(1),
        kgM2Mm: config.consumptionKgPerM2PerMm != null ? String(config.consumptionKgPerM2PerMm) : "",
      };
    case "grout":
    case "epoxy":
      return {
        ...shared,
        tileLength: mmMeasure(EPOXY_DEFAULTS.tileLengthMm),
        tileWidth: mmMeasure(EPOXY_DEFAULTS.tileWidthMm),
        tileThickness: mmMeasure(EPOXY_DEFAULTS.tileThicknessMm),
        jointDepth: mmMeasure(EPOXY_DEFAULTS.tileThicknessMm),
        depthEdited: false,
        jointWidth: mmMeasure(EPOXY_DEFAULTS.jointWidthMm),
        jointMethod: config.jointMethod ?? "mykl",
        kgPerLitre: config.materialKgPerLitre != null ? String(config.materialKgPerLitre) : "",
        colour: "",
      };
    case "screed":
      return { floorShape: "uniform", mm: emptyMeasure, mmMin: emptyMeasure, mmMax: emptyMeasure, screedBasis: "rate", kgM2Mm: "", kgPerM3: "", yieldLitresPerBag: "", zones: [blankZone()] };
    case "plaster":
      return { application: config.supportedApplications?.[0] ?? "", faces: "1", coatMode: "one", mm: emptyMeasure, coat0: emptyMeasure, coat1: emptyMeasure, coat2: emptyMeasure, coatCount: "2", revealsM2: emptyMeasure, kgM2Mm: "" };
    case "aac":
      return { block: "600x200x100", blockLength: mmMeasure(600), blockHeight: mmMeasure(200), blockThickness: mmMeasure(100), horizontalJoint: emptyMeasure, verticalJoint: emptyMeasure, firstCourseMm: emptyMeasure, wallLengthMm: emptyMeasure, litresPerKg: "" };
    case "cleaner":
      return { passes: "1", m2PerLitre: "", coverageBasis: "concentrate", waterParts: "" };
    default:
      return {};
  }
}

export const isJointFill = (config) => config?.kind === "grout" || config?.kind === "epoxy";

export function initialState(productId, packSize) {
  const config = getProductConfig(productId);
  const sizes = config ? packSizesOf(config) : [];
  const jointFill = isJointFill(config);
  return {
    productId,
    mode: "need",
    areaUnit: "sqft",
    lengthUnit: "mm",
    areaMethod: "total",
    area: jointFill ? editMeasure(String(EPOXY_DEFAULTS.areaSqFt), "sqft", "area") : emptyMeasure,
    length: emptyMeasure,
    width: emptyMeasure,
    rooms: [blankRoom()],
    openings: [],
    excluded: emptyMeasure,
    wastage: jointFill ? "0" : "5",
    customWastage: "",
    packSize: packSize ?? sizes[0] ?? null,
    packages: "1",
    v: config ? defaultsFor(config) : {},
  };
}

/* ---------- unit switching ---------- */

const mapMeasures = (obj, fn) => Object.fromEntries(Object.entries(obj).map(([k, val]) => [k, isMeasure(val) ? fn(val, k) : val]));
const AREA_KEYS = new Set(["revealsM2"]);

export function changeLengthUnit(state, unit) {
  if (unit === state.lengthUnit) return state;
  const l = (m) => reunit(m, unit, "length");
  return {
    ...state,
    lengthUnit: unit,
    length: l(state.length),
    width: l(state.width),
    rooms: state.rooms.map((r) => ({ ...r, length: l(r.length), width: l(r.width) })),
    openings: state.openings.map((o) => ({ ...o, width: l(o.width), height: l(o.height) })),
    v: {
      ...mapMeasures(state.v, (m, k) => (AREA_KEYS.has(k) ? m : l(m))),
      ...(state.v.zones ? { zones: state.v.zones.map((z) => ({ ...z, thickness: l(z.thickness) })) } : {}),
    },
  };
}

export function changeAreaUnit(state, unit) {
  if (unit === state.areaUnit) return state;
  const a = (m) => reunit(m, unit, "area");
  return {
    ...state,
    areaUnit: unit,
    area: a(state.area),
    excluded: a(state.excluded),
    rooms: state.rooms.map((r) => ({ ...r, area: a(r.area) })),
    v: {
      ...mapMeasures(state.v, (m, k) => (AREA_KEYS.has(k) ? a(m) : m)),
      ...(state.v.zones ? { zones: state.v.zones.map((z) => ({ ...z, area: a(z.area) })) } : {}),
    },
  };
}

export const measureFrom = (text, state, kind) => editMeasure(text, kind === "area" ? state.areaUnit : state.lengthUnit, kind);

/* ---------- state → engine input ---------- */

const canon = (m) => (isMeasure(m) ? m.canonical : m ?? "");

export function wastagePercentOf(state) {
  return state.wastage === "custom" ? state.customWastage : state.wastage;
}

export function areaSpecOf(state) {
  const spec = {
    method: state.areaMethod,
    area: canon(state.area),
    length: canon(state.length),
    width: canon(state.width),
    rooms: state.rooms.map((r) => ({ mode: r.mode, area: canon(r.area), length: canon(r.length), width: canon(r.width) })),
    openings: state.openings.map((o) => ({ width: canon(o.width), height: canon(o.height), count: o.count })),
    excluded: canon(state.excluded),
  };
  return spec;
}

/** The product family inputs, with every length in canonical mm */
export function inputOf(state, config, displayName) {
  const v = state.v;
  const x = { packSize: state.packSize == null ? "" : String(state.packSize), wastagePercent: wastagePercentOf(state), packages: state.packages };
  const L = (k) => canon(v[k]);
  switch (config.kind) {
    case "adhesive":
      Object.assign(x, { mm: L("mm"), kgM2Mm: v.kgM2Mm, applicationMethod: v.applicationMethod, backButterMm: v.applicationMethod === "single" ? "" : L("backButterMm") });
      break;
    case "grout":
    case "epoxy":
      // Joint depth is the tile thickness and the density is the product's own, as in the workbook.
      Object.assign(x, { tileLength: L("tileLength"), tileWidth: L("tileWidth"), tileThickness: L("tileThickness"), jointDepth: L("tileThickness"), jointWidth: L("jointWidth"), jointMethod: "mykl", kgPerLitre: String(densityOf(config) / 1000) });
      break;
    case "screed": {
      Object.assign(x, { floorShape: v.floorShape === "uneven" ? "uniform" : v.floorShape, screedBasis: v.screedBasis, mm: L("mm"), mmMin: L("mmMin"), mmMax: L("mmMax"), kgM2Mm: v.kgM2Mm, kgPerM3: v.kgPerM3, yieldLitresPerBag: v.yieldLitresPerBag });
      break;
    }
    case "plaster": {
      const coats = v.coatMode === "multiple" ? [v.coat0, v.coat1, v.coat2].slice(0, Number(v.coatCount)).map(canon).join(",") : "";
      Object.assign(x, { mm: L("mm"), coats, faces: v.faces, revealsM2: L("revealsM2"), kgM2Mm: v.kgM2Mm });
      break;
    }
    case "aac":
      Object.assign(x, { blockLength: L("blockLength"), blockHeight: L("blockHeight"), blockThickness: L("blockThickness"), horizontalJoint: L("horizontalJoint"), verticalJoint: L("verticalJoint"), firstCourseMm: L("firstCourseMm"), wallLengthMm: L("wallLengthMm"), litresPerKg: v.litresPerKg });
      break;
    case "cleaner":
      Object.assign(x, { passes: v.passes, m2PerLitre: v.m2PerLitre, coverageBasis: v.coverageBasis, waterParts: v.coverageBasis === "solution" ? v.waterParts : "" });
      break;
  }
  const product = { id: config.id, name: displayName ?? config.name, kind: config.kind, packageType: config.packageType };
  const opts = { area: areaSpecOf(state) };
  // The wastage choice is a reduction in coverage, never an addition to the material.
  if (isJointFill(config)) opts.policy = "loss";
  if (config.kind === "screed" && v.floorShape === "uneven") opts.zones = v.zones.map((z) => ({ area: canon(z.area), thickness: canon(z.thickness) }));
  return { product, x, opts };
}

export const densityOf = (config) => (config.kind === "epoxy" ? EPOXY_CONFIG.densityKgPerM3 : Math.round(config.materialKgPerLitre * 1000));

/** Replaces the engine's joint-filler figures with calculateEpoxy, the single source of truth */
function withJointFill(outcome, state, config, x) {
  if (!outcome.ok || state.mode === "cover" || !isJointFill(config)) return outcome;
  const r = outcome.result;
  const sqm = state.areaUnit === "sqm";
  const base = {
    area: sqm ? r.netAreaM2 : r.netAreaSqFt,
    areaUnit: sqm ? "sqm" : "sqft",
    tileWidthMm: Number(x.tileWidth),
    tileLengthMm: Number(x.tileLength),
    tileThicknessMm: Number(x.tileThickness),
    jointWidthMm: Number(x.jointWidth),
    packWeightKg: Number(x.packSize),
    densityKgPerM3: densityOf(config),
  };
  const percent = Number(x.wastagePercent === "" ? 0 : x.wastagePercent);
  let c, none;
  try {
    c = calculateEpoxy({ ...base, coverageReductionPercent: percent });
    none = calculateEpoxy({ ...base, coverageReductionPercent: 0 });
  } catch {
    return { ok: false, errors: { product: "Check the tile and joint measurements." } };
  }
  return {
    ok: true,
    result: {
      ...r,
      consumptionPerM2: none.consumptionKgPerSqM,
      baseMaterial: none.requiredEpoxyKg,
      additionalMaterial: c.requiredEpoxyKg - none.requiredEpoxyKg,
      totalMaterial: c.requiredEpoxyKg,
      packagesRequired: c.requiredPacks,
      purchasedMaterial: c.purchaseQuantityKg,
      remainingMaterial: c.remainingMaterialKg,
      coveragePerPackageM2: none.theoreticalCoverageSqM,
      coveragePerPackageSqFt: none.theoreticalCoverageSqFt,
      effectiveCoveragePerPackageM2: c.effectiveCoverageSqM,
      runningMetresPerPack: c.coverageRunningMeter,
      runningFeetPerPack: c.coverageRunningFeet,
      range: null,
      jointFill: {
        theoreticalCoverageSqFt: c.theoreticalCoverageSqFt,
        theoreticalCoverageSqM: c.theoreticalCoverageSqM,
        effectiveCoverageSqFt: c.effectiveCoverageSqFt,
        effectiveCoverageSqM: c.effectiveCoverageSqM,
        consumptionKgPerSqM: c.consumptionKgPerSqM,
        runningMetres: c.coverageRunningMeter,
        runningFeet: c.coverageRunningFeet,
      },
    },
  };
}

export function run(state, displayName) {
  const config = getProductConfig(state.productId);
  if (!config) return { ok: false, errors: { product: "Choose a product." } };
  const { product, x, opts } = inputOf(state, config, displayName);
  if (state.mode === "cover") return calculateCoverage(product, x, opts);
  return withJointFill(calculate(product, x, opts), state, config, x);
}
