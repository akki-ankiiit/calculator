import { getLanguage, tr } from "./i18n.js";

export const TIME_ZONE = "Asia/Kolkata";

const intFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatNumber(value) {
  if (value == null || Number.isNaN(value)) return "—";
  return intFormat.format(Math.round(value));
}

const formatters = {};
function dateFmt(kind) {
  const locale = getLanguage() === "hi" ? "hi-IN" : "en-IN";
  const key = `${locale}:${kind}`;
  if (!formatters[key]) {
    const options = {
      date: { day: "numeric", month: "short", year: "numeric" },
      short: { day: "numeric", month: "short" },
      time: { hour: "numeric", minute: "2-digit" },
    }[kind];
    formatters[key] = new Intl.DateTimeFormat(locale, { ...options, timeZone: TIME_ZONE });
  }
  return formatters[key];
}

export function formatDate(iso, { short = false } = {}) {
  if (!iso) return "—";
  return dateFmt(short ? "short" : "date").format(new Date(iso));
}

/** Indian-grouped number with a fixed number of decimals, e.g. formatDecimal(13.981, 2) → "13.98" */
export function formatDecimal(value, dp = 2) {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-IN", { minimumFractionDigits: dp, maximumFractionDigits: dp }).format(value);
}
