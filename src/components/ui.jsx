import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { CircleAlert, ChevronRight } from "lucide-react";
import { img } from "../data/media.js";
import { useT } from "../lib/i18n.js";

/** Translates plain text; anything else (icons, elements) passes through untouched */
const tx = (t, v) => (typeof v === "string" ? t(v) : v);

export function cx(...c) {
  return c.filter(Boolean).join(" ");
}

export function Button({ variant = "primary", size, loading, block, icon: Icon, children, className, disabled, ...rest }) {
  const t = useT();
  return (
    <button
      className={cx("btn", `btn-${variant}`, size && `btn-${size}`, block && "btn-block", loading && "is-loading", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner /> : Icon ? <Icon size={20} strokeWidth={1.75} aria-hidden /> : null}
      <span>{tx(t, children)}</span>
    </button>
  );
}

export function IconButton({ icon: Icon, label, className, size = 20, badge, ...rest }) {
  const t = useT();
  const text = tx(t, label);
  return (
    <button className={cx("icon-btn", className)} aria-label={text} title={text} {...rest}>
      <Icon size={size} strokeWidth={1.75} aria-hidden />
      {badge ? <span className="icon-badge" aria-hidden /> : null}
    </button>
  );
}

export function Spinner({ label }) {
  const t = useT();
  return <span className="spinner" role={label ? "status" : undefined} aria-label={tx(t, label)} />;
}

export function Img({ src, alt = "", className, eager, ratio }) {
  const t = useT();
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = img(src);
  return (
    <span className={cx("img", loaded && "is-loaded", className)} style={ratio ? { aspectRatio: ratio } : undefined}>
      {url && !failed ? (
        <img
          src={url}
          alt={alt ? t(alt) : alt}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
        />
      ) : null}
    </span>
  );
}

/**
 * Pill track with a sliding thumb, for 2–4 fixed views of the same content.
 * The thumb is positioned through CSS variables, so it slides without re-rendering.
 */
export function Segmented({ options, value, onChange, label, size, className }) {
  const t = useT();
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const place = () => {
      const on = el.querySelector('[aria-selected="true"]');
      if (!on) {
        el.style.setProperty("--thumb-o", "0");
        return;
      }
      el.style.setProperty("--thumb-x", `${on.offsetLeft}px`);
      el.style.setProperty("--thumb-w", `${on.offsetWidth}px`);
      el.style.setProperty("--thumb-o", "1");
    };
    place();
    // First placement snaps; later changes slide
    const raf = requestAnimationFrame(() => el.classList.add("is-placed"));
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(place) : null;
    ro?.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [value, options.map((o) => `${o.value}:${o.label}:${o.count ?? ""}`).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  const onKeyDown = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    const edge = { Home: 0, End: options.length - 1 }[e.key];
    if (step == null && edge == null) return;
    e.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const next = edge ?? (i + step + options.length) % options.length;
    onChange(options[next].value);
    ref.current?.querySelectorAll('[role="tab"]')[next]?.focus();
  };

  return (
    <div ref={ref} className={cx("segmented", size && `segmented-${size}`, className)} role="tablist" aria-label={tx(t, label)} onKeyDown={onKeyDown}>
      <span className="segmented-thumb" aria-hidden />
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button key={o.value} type="button" role="tab" aria-selected={on} tabIndex={on ? 0 : -1} className={on ? "is-active" : ""} onClick={() => onChange(o.value)}>
            {tx(t, o.label)}
            {o.count != null ? <span className="seg-count">{o.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, error, prefix, suffix, as = "input", className, ...rest }) {
  const id = useId();
  const t = useT();
  const Comp = as;
  return (
    <div className={cx("field", error && "has-error", className)}>
      {label ? <label htmlFor={id}>{tx(t, label)}</label> : null}
      <div className="field-control">
        {prefix ? <span className="field-prefix">{prefix}</span> : null}
        <Comp id={id} aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${id}-msg` : undefined} {...rest} />
        {suffix ? <span className="field-suffix">{suffix}</span> : null}
      </div>
      {error ? (
        <p className="field-msg is-error" id={`${id}-msg`} role="alert">
          <CircleAlert size={16} aria-hidden /> {tx(t, error)}
        </p>
      ) : hint ? (
        <p className="field-msg" id={`${id}-msg`}>{tx(t, hint)}</p>
      ) : null}
    </div>
  );
}

export function StickyBar({ children, className }) {
  return <div className={cx("sticky-bar", className)}>{children}</div>;
}

export function Disclosure({ title, children, defaultOpen }) {
  const t = useT();
  return (
    <details className="disclosure" open={defaultOpen}>
      <summary>
        <span>{tx(t, title)}</span>
        <ChevronRight size={18} aria-hidden className="disclosure-chev" />
      </summary>
      <div className="disclosure-body">{children}</div>
    </details>
  );
}
