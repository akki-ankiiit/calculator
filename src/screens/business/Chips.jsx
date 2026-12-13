import React from "react";
import { cx } from "../../components/ui.jsx";
import { useT } from "../../lib/i18n.js";

/**
 * A row of pill buttons where one is selected (single choice).
 * `label` names the group for screen readers; set `hideLabel` when a heading above already says it.
 */
export function Chips({ label, options, value, onChange, hideLabel, className }) {
  const t = useT();
  return (
    <div className={cx("cl-group", hideLabel && "is-bare", className)} role="group" aria-label={t(label)}>
      {hideLabel ? null : <p className="cl-group-label">{t(label)}</p>}
      <div className="cl-chips">
        {options.map((o) => (
          <button key={String(o.value)} type="button" aria-pressed={value === o.value} className={cx("cl-chip", value === o.value && "is-selected")} onClick={() => onChange(o.value)}>
            {t(o.label)}
          </button>
        ))}
      </div>
    </div>
  );
}
