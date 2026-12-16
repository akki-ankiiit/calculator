import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-500.css";
import "@fontsource/dm-sans/latin-600.css";
import { ArrowLeft, Moon, Sun, Globe } from "lucide-react";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-devanagari/devanagari-500.css";
import "@fontsource/noto-sans-devanagari/devanagari-600.css";
import { Button, Img } from "./components/ui.jsx";
import { MaterialHome, Progress } from "./screens/business/calc/Flow.jsx";
import { PRODUCTS } from "./data/products.js";
import { LangContext, setLanguage, translate } from "./lib/i18n.js";
import CalculatorScreen from "./screens/business/CalculatorScreen.jsx";
import "./styles/tokens.css";
import "./styles/app.css";
import "./styles/flow.css";
import "./styles/details.css";

const GROUPS = {
  grout: ["grout", "infinity"],
  adhesive: ["k50", "k60", "k80", "k90", "kamdhenu-x"],
  bondure: ["bondure-screed", "bondure-aac", "bondure-plaster"],
  cleaner: ["shinex"],
};
const TITLES = { grout: "Grout", adhesive: "Tile adhesive", bondure: "Bondure", cleaner: "Tile cleaner" };

// Public calculator entry: use catalogue data directly, without a partner session.
export default function ProductCalculator({ catalogue = PRODUCTS }) {
  const readMode = () => (["grout", "adhesive", "bondure", "cleaner"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "");
  const [mode, setMode] = useState(readMode);
  const [step, setStep] = useState(0);
  const title = useRef(null);
  const [message, setMessage] = useState(null);
  const [product, setProduct] = useState(null);
  const dialog = useRef(null);
  const [lang, setLang] = useState(new URLSearchParams(location.search).get("lang") === "hi" ? "hi" : "en");
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem("adhikar.theme") === "dark";
    } catch {
      return false;
    }
  });
  React.useLayoutEffect(() => {
    const theme = dark ? "dark" : "light";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("adhikar.theme", theme);
    } catch {
      /* session only */
    }
  }, [dark]);
  const t = (key) => translate(lang, key);

  useEffect(() => {
    setLanguage(lang);
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 2600);
    return () => clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    const sync = () => {
      setMode(readMode());
      setStep(0);
      setMessage(null);
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    title.current.focus({ preventScroll: true });
  }, [mode, step]);
  const select = (value) => {
    location.hash = value;
  };
  const showProduct = (id) => {
    const item = catalogue.find((p) => p.id === id);
    if (item) {
      setProduct(item);
      dialog.current.showModal();
    }
  };

  const props = {
    catalogue,
    showProduct,
    step,
    setStep,
    home: () => select(""),
    toast: (text) => setMessage({ text }),
  };
  return (
    <LangContext.Provider value={lang}>
      <div className="app-stage">
        <header className="mast">
          <div className="wrap">
            {mode && (
              <button className="icon-btn" title={t("Back")} onClick={() => (step ? setStep(step - 1) : select(""))}>
                <ArrowLeft size={20} />
              </button>
            )}
            <h1 ref={title} tabIndex={-1} className={mode ? undefined : "mast-title"}>
              {t(TITLES[mode] || "Material calculator")}
            </h1>
            <label className="language icon-btn" title={t("Language")}>
              <Globe size={20} />
              <select
                aria-label={t("Language")}
                value={lang}
                onChange={(e) => {
                  const url = new URL(location.href);
                  url.searchParams.set("lang", e.target.value);
                  history.replaceState(null, "", url);
                  setLang(e.target.value);
                }}
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>
            <button className="icon-btn" title={t(dark ? "Light mode" : "Dark mode")} onClick={() => setDark(!dark)}>
              {dark ? <Sun size={20} /> : <Moon size={20} />}
            </button>
          </div>
        </header>
        <main className="wrap">
          {!mode ? (
            <MaterialHome select={select} />
          ) : (
            <>
              <Progress step={step} onBack={setStep} />
              <CalculatorScreen key={mode} {...props} ids={GROUPS[mode]} />
            </>
          )}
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
