import React from "react";
import { ArrowRight, Check, ChevronRight, Grid2x2, Layers, Pencil, Plus } from "lucide-react";
import { Button, Img, Segmented } from "../../../components/ui.jsx";
import { useT } from "../../../lib/i18n.js";
import { ResultActionRow } from "./CalcKit.jsx";

const MATERIALS = {
  grout: { icon: Grid2x2, packs: ["grout1kg", "bucket"] },
  adhesive: { icon: Layers, packs: ["k90", "k80", "k50"] },
};

export function MaterialHome({ select }) {
  const t = useT();
  return (
    <section className="home">
      <p>{t("Choose a material to estimate how much you need.")}</p>
      <div className="materials">
        {["grout", "adhesive"].map((key) => {
          const grout = key === "grout";
          return (
            <button key={key} className="material" onClick={() => select(key)}>
              <span className="material-art" data-material={key} aria-hidden>
                <span className="material-badge">{React.createElement(MATERIALS[key].icon, { size: 20 })}</span>
                {MATERIALS[key].packs.map((pack) => (
                  <Img key={pack} eager src={pack} className={`pack pack-${pack}`} />
                ))}
              </span>
              <span className="material-copy">
                <strong>{t(grout ? "Grout" : "Tile adhesive")}</strong>
                <span>{t(grout ? "Fill the joints between tiles" : "Fix tiles to floors and walls")}</span>
              </span>
              <span className="forward">
                <ArrowRight size={20} />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Progress({ step }) {
  const t = useT();
  return (
    <ol className="progress">
      {["Product", "Measurements", "Result"].map((label, i) => (
        <li key={label} aria-current={i === step ? "step" : undefined} className={i < step ? "reached" : ""}>
          <span className="sr-only">{t(label)}</span>
        </li>
      ))}
    </ol>
  );
}

export function ProductPicker({ products, product, select, packs, pack, changePack, next, children }) {
  const t = useT();
  return (
    <section className="picker stack">
      <h2>{t("Choose a product")}</h2>
      <div className="products">
        {products.map((p) => (
          <button
            type="button"
            className="product-choice"
            key={p.id}
            aria-pressed={product?.id === p.id}
            onClick={() => select(p)}
          >
            <Img src={p.image} eager />
            <span>
              <strong>{t(p.name)}</strong>
              <span>
                {p.packSizesKg
                  ? p.packSizesKg.map((n) => `${n} kg`).join(" · ") +
                    (p.packSizesKg.length === 1 ? ` ${t(p.packagingLabel)}` : "")
                  : t(p.short)}
              </span>
            </span>
            <span className="radio">{product?.id === p.id && <Check size={16} />}</span>
          </button>
        ))}
      </div>
      {packs.length > 1 && (
        <div className="pack-row">
          <strong>{t("Pack size")}</strong>
          <Segmented
            label={t("Pack size")}
            value={pack}
            onChange={changePack}
            options={packs.map((value) => ({ value, label: `${value} kg` }))}
          />
        </div>
      )}
      <Button block onClick={next} disabled={!product}>
        {t("Continue")} <ArrowRight size={20} />
      </Button>
      {children}
    </section>
  );
}

export function Chosen({ product, pack, change }) {
  const t = useT();
  return (
    <button className="chosen" type="button" onClick={change}>
      <Img src={product.image} eager />
      <strong>
        {t(product.name)} · {pack} kg
      </strong>
      <ChevronRight size={20} />
    </button>
  );
}

export function Estimate({ title, quantity, caption, product, pack, art, items, rows, note, edit, start, children }) {
  const t = useT();
  return (
    <section className="estimate">
      <div className="panel outcome">
        <div className="estimate-hero">
          <div>
            <h2>{t(title)}</h2>
            <strong className="quantity" role="status">
              {quantity}
            </strong>
            <p>{caption}</p>
          </div>
          {art || (product?.image && <Img eager src={product.image} />)}
        </div>
        {product && (
          <div className="estimate-name">
            <strong>{t(product.name)}</strong>
            <span>{pack} kg</span>
          </div>
        )}
        <ResultActionRow items={items} />
      </div>
      <div className="panel breakdown">
        <div className="heading">
          <h2>{t("Project details")}</h2>
          <button className="reset" onClick={edit}>
            <Pencil size={16} />
            {t("Edit")}
          </button>
        </div>
        <dl>
          {rows.map(([name, value]) => (
            <div key={name}>
              <dt>{t(name)}</dt>
              <dd className="tnum">{value}</dd>
            </div>
          ))}
        </dl>
        {children}
        {note && <p className="estimate-note">{note}</p>}
      </div>
      <Button block icon={Plus} onClick={start}>
        {t("New calculation")}
      </Button>
    </section>
  );
}
