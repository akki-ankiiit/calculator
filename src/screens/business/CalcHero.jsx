import React from "react";
import { ArrowLeft } from "lucide-react";
import { IconButton, cx } from "../../components/ui.jsx";
import { useT } from "../../lib/i18n.js";

export const CALC_STEPS = [
  ["product", "Product"],
  ["size", "Measurements"],
  ["result", "Result"],
];

/** Peach header shared by both calculators: back, title, step dots, then the step's own content. */
export default function CalcHero({ title, step, onBack, children }) {
  const t = useT();
  const at = CALC_STEPS.findIndex(([k]) => k === step);
  return (
    <section className={cx("rd-hero", `is-${step}`)}>
      <header className="rd-bar">
        <IconButton icon={ArrowLeft} label={t("Back")} onClick={onBack} />
        <h1>{title}</h1>
        <ol className="rd-dots" aria-label={t("Step {n} of {total}: {name}", { n: at + 1, total: CALC_STEPS.length, name: t(CALC_STEPS[at][1]) })}>
          {CALC_STEPS.map(([k, label], i) => (
            <li key={k} className={cx(i === at && "is-current", i < at && "is-done")} aria-current={i === at ? "step" : undefined}>
              <span className="sr-only">{t(label)}</span>
            </li>
          ))}
        </ol>
      </header>
      {children}
    </section>
  );
}
