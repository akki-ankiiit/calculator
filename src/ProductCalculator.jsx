import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-500.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
import { Button, Img, Segmented } from "./components/ui.jsx";
import { PRODUCTS } from "./data/products.js";
import { LangContext, setLanguage, translate } from "./lib/i18n.js";
import GroutCalculator from "./screens/business/GroutCalculator.jsx";
import Calculator from "./screens/business/Calculator.jsx";
import "./styles/tokens.css";
import "./styles/app.css";

// Public calculator entry: use catalogue data directly, without a partner session.
export default function ProductCalculator({ catalogue = PRODUCTS }) {
  const [mode, setMode] = useState(location.hash === "#adhesive" ? "adhesive" : "grout");
  const [message, setMessage] = useState(null);
  const [product, setProduct] = useState(null);
  const dialog = useRef(null);
  const lang = new URLSearchParams(location.search).get("lang") === "hi" ? "hi" : "en";
  const t = (key) => translate(lang, key);

  useEffect(() => {
    setLanguage(lang);
    document.documentElement.lang = lang;
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const theme = () => {
      document.documentElement.dataset.theme = scheme.matches ? "dark" : "light";
    };
    theme();
    scheme.addEventListener("change", theme);
    return () => scheme.removeEventListener("change", theme);
  }, [lang]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [message]);

  const select = (value) => {
    history.replaceState(null, "", `#${value}`);
    setMode(value);
    setMessage(null);
  };
  const showProduct = (id) => {
    const item = catalogue.find((p) => p.id === id);
    if (item) {
      setProduct(item);
      dialog.current.showModal();
    }
  };

  const props = { catalogue, showProduct, toast: (text) => setMessage({ text }) };
  return (
    <LangContext.Provider value={lang}>
      <div className="app-stage">
        <main className="app">
          <div className="app-scroll">
            <div className="calculator-switch">
              <Segmented
                label={t("Material calculator")}
                value={mode}
                onChange={select}
                options={[
                  { value: "grout", label: t("Grout") },
                  { value: "adhesive", label: t("Tile adhesive") },
                ]}
              />
            </div>
            {mode === "grout" ? <GroutCalculator {...props} /> : <Calculator {...props} back={() => select("grout")} />}
          </div>
          <div className="toasts" role="status">
            {message && <div className="toast">{message.text}</div>}
          </div>
          <dialog ref={dialog} aria-labelledby="calculator-product" className="calculator-product">
            {product && (
              <>
                <Img src={product.image} className="cl-thumb" />
                <h2 id="calculator-product">{t(product.fullName || product.name)}</h2>
                <p>{t(product.description || product.short)}</p>
                <p>{product.packSizes?.join(" · ")}</p>
              </>
            )}
            <Button block onClick={() => dialog.current.close()}>
              {t("Close")}
            </Button>
          </dialog>
        </main>
      </div>
    </LangContext.Provider>
  );
}

const root = document.getElementById("calculator-root");
if (root) createRoot(root).render(<ProductCalculator />);
