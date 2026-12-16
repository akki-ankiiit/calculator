import React from "react";
import { ArrowRight, Check, ChevronRight, Grid2x2, Layers, Pencil, Plus, SprayCan, Package } from "lucide-react";
import { Button, Img, Segmented } from "../../../components/ui.jsx";
import { useT } from "../../../lib/i18n.js";
import { ResultActionRow } from "./CalcKit.jsx";
import ProductViewer from "../../../components/ProductViewer.jsx";
import { img, modelUrl } from "../../../data/media.js";

const MATERIALS = {
  grout: { icon: Grid2x2, model: "infinia", packs: ["grout1kg", "bucket"], title: "Grout/Epoxy", sub: "Fill the joints between tiles" },
  adhesive: { icon: Layers, model: "k90-white", packs: ["k90", "k80", "k50"], title: "Tile adhesive", sub: "Fix tiles to floors and walls" },
  bondure: {
    icon: Package,
    model: "bondure-plaster",
    packs: ["bondure-screed", "bondure-aac", "bondure-plaster"],
    title: "Bondure",
    sub: "AAC mortar, plaster and screed",
  },
  cleaner: { icon: SprayCan, packs: ["shinex"], title: "Tile cleaner", sub: "Clean tiles after fixing and grouting" },
};

export function MaterialHome({ select }) {
  const t = useT();
  return (
    <section className="home">
      <div className="materials">
        {Object.entries(MATERIALS).map(([key, m]) => (
          <button key={key} className="material" onClick={() => select(key)}>
            <span className="material-art" data-material={key} aria-hidden>
              {m.model ? (
                <ProductViewer className="material-3d" model={modelUrl(m.model)} fallback={img(m.packs[0])} label={m.title} hold interactive={false} />
              ) : m.packs.length ? (
                m.packs.map((pack) => <Img key={pack} eager src={pack} className={`pack pack-${pack}`} />)
              ) : (
                <span className="material-icon">{React.createElement(m.icon, { size: 56, strokeWidth: 1.25 })}</span>
              )}
            </span>
            <span className="material-copy">
              <strong>{t(m.title)}</strong>
              <span>{t(m.sub)}</span>
            </span>
            <span className="forward">
              <ChevronRight size={20} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function Progress({ step, onBack }) {
  const t = useT();
  return (
    <ol className="progress">
      {["Product", "Details", "Result"].map((label, i) => (
        <li key={label} aria-current={i === step ? "step" : undefined} className={i < step ? "reached" : ""}>
          {i < step ? (
            <button type="button" aria-label={t(label)} onClick={() => onBack(i)} />
          ) : (
            <span className="sr-only">{t(label)}</span>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Pack photo, or an icon for a product that has no photo yet */
export function Thumb({ product }) {
  if (product.image) return <Img src={product.image} eager />;
  const Icon = product.calc === "cleaner" ? SprayCan : Package;
  return (
    <span className="img product-icon" aria-hidden>
      <Icon size={32} strokeWidth={1.5} />
    </span>
  );
}

export function ProductPicker({ products, product, select, packs = [], pack, packUnit = "kg", changePack, next, notice, children }) {
  const t = useT();
  return (
    <section className="picker">
      <div className="products" role="group" aria-label={t("Choose a product")}>
        {products.map((p) => {
          const selected = product?.id === p.id;
          return (
            <button type="button" className="product-choice" key={p.id} aria-pressed={selected} onClick={() => select(p)}>
              <span className="product-thumb">
                <Thumb product={p} />
              </span>
              <span className="product-copy">
                <strong>{t(p.name)}</strong>
                {p.calc === "adhesive" && p.standard && <span className="product-short">{t(p.short)}</span>}
                {p.calc === "grout" && <span className="product-short">{t(p.short)}</span>}
              </span>
              <span className="product-check" aria-hidden><Check size={16} /></span>
            </button>
          );
        })}
      </div>
      <div className="picker-side">
        {packs?.length > 1 && (
          <div className="pack-row">
            <strong>{t("Pack size")}</strong>
            <Segmented label={t("Pack size")} value={pack} onChange={changePack} options={packs.map((value) => ({ value, label: `${value} ${packUnit}` }))} />
          </div>
        )}
        {notice && (
          <p className="estimate-note" role="status">
            {notice}
          </p>
        )}
        <div className="picker-cta">
          <Button onClick={next} disabled={!product}>
            {t("Continue")} <ArrowRight size={18} />
          </Button>
        </div>
      </div>
      {children}
    </section>
  );
}

export function Chosen({ product, pack, change, unit = "kg" }) {
  const t = useT();
  return (
    <button className="chosen" type="button" onClick={change}>
      <Thumb product={product} />
      <strong>
        {t(product.name)}
        {pack ? ` · ${pack} ${unit}` : ""}
      </strong>
      <ChevronRight size={20} />
    </button>
  );
}

export function Estimate({ title, quantity, caption, product, pack, unit = "kg", art, items, rows, note, edit, start, children }) {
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
            <span>{pack} {unit}</span>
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
