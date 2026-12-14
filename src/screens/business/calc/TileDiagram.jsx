import React, { useId } from "react";
import { dimensionText } from "../../../lib/calculators/unitConversions.js";
import { useT } from "../../../lib/i18n.js";

// Project the tile plane onto two sloping axes. Exaggerate the joint and
// vertical edges so they remain readable at phone sizes.
export default function TileDiagram({ length, width, thickness, joint, unit, bed, cover }) {
  const id = useId();
  const t = useT();
  const paint = (name) => `url(#${id}-${name})`;
  const label = (n) => (Number(n) > 0 ? `${dimensionText(n, unit, unit === "ft" ? 4 : 2)} ${unit}` : "—");
  const ratio = Math.max(0.6, Math.min(1.67, Number(width) / Number(length) || 1));
  const a = 182 / (1 + ratio),
    b = 182 - a;
  const gap = bed ? 2 : Math.min(13, 3 + Number(joint));
  const depth = bed ? 10 : Math.min(22, 6 + Number(thickness) * 0.8);
  const base = bed ? Math.min(17, Number(bed) * 2) : 0;
  const x = 234 - a + b,
    y = 157 - 91;
  const face = (u, v, w, h, z, d, left, right) => (
    <g transform={`translate(${x + u - v} ${y + (u + v) / 2 + z})`}>
      <path fill={left} d={`M${-h} ${h / 2}l${w} ${w / 2}v${d}l${-w} ${-w / 2}Z`} />
      <path fill={right} d={`M${w} ${w / 2}l${-h} ${h / 2}v${d}l${h} ${-h / 2}Z`} />
    </g>
  );
  const dimension = (sign, size, text) => (
    <g
      transform={`translate(${x + 2 * a - 2 * b + sign * 19} ${y + 182 + depth + base + 12}) rotate(${sign * -26.565})`}
    >
      <path stroke="currentColor" fill="none" d={`M0 -5v10M0 0h${sign * size * 1.118}m0 -5v10`} />
      <text textAnchor="middle" x={sign * size * 0.559} y="18">
        {label(text)}
      </text>
    </g>
  );
  const dotX = bed ? x + 2 * a - b : 234,
    dotY = bed ? y + a + b / 2 + depth + base / 2 : 157;
  return (
    <svg
      className="diagram"
      viewBox={cover ? "22 26 424 282" : "0 0 468 320"}
      role="img"
      aria-label={`${t("Tile size")}: ${label(width)} × ${label(length)}, ${t(bed ? "Adhesive bed" : "Joint width")}: ${label(bed || joint)}`}
    >
      <defs>
        <linearGradient id={`${id}-stone`} x2=".45" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#e6e5df" />
        </linearGradient>
        <linearGradient id={`${id}-edge`}>
          <stop stopColor="#bdbcb5" />
          <stop offset="1" stopColor="#989791" />
        </linearGradient>
        <filter id={`${id}-shadow`} x="-50%" y="-50%" width="200%" height="220%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency=".036 .074" numOctaves="5" seed="19" />
          <feColorMatrix values="0 0 0 0 .38  0 0 0 0 .37  0 0 0 0 .34  1 0 0 0 0" />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0 .02 .04 .08 .1 .32 .45 .6" />
          </feComponentTransfer>
        </filter>
      </defs>
      <path
        transform={`translate(${x} ${y + depth + base + 8})`}
        d={`M0 0l${2 * a} ${a}l${-2 * b} ${b}l${-2 * a} ${-a}Z`}
        fill="#403c32"
        opacity=".24"
        filter={paint("shadow")}
      />
      {face(0, 0, 2 * a, 2 * b, depth, base, "var(--brand)", "var(--action)")}
      {face(0, 0, 2 * a, 2 * b, 1, depth - 1, "var(--action)", "var(--action-pressed)")}
      <g transform={`matrix(1 .5 -1 .5 ${x} ${y + 1})`}>
        <rect width={2 * a} height={2 * b} fill={bed ? "#93938e" : "var(--brand)"} />
      </g>
      {[0, 1, 2, 3].map((i) => {
        const u = i % 2 ? a + gap / 2 : 0,
          v = i > 1 ? b + gap / 2 : 0;
        const w = a - gap / 2,
          h = b - gap / 2;
        return (
          <g key={i}>
            {face(u, v, w, h, 0, depth, "#cfcec8", paint("edge"))}
            <g transform={`matrix(1 .5 -1 .5 ${x + u - v} ${y + (u + v) / 2})`}>
              <rect width={w} height={h} fill={paint("stone")} rx="1" stroke="#bfbbb2" strokeWidth="1.2" />
              <rect x="1" y="1" width={w - 2} height={h - 2} stroke="white" fill="none" />
              <svg width={w} height={h} overflow="hidden">
                <rect x={-i * 31} width="220" height="130" filter={paint("grain")} />
              </svg>
            </g>
          </g>
        );
      })}
      {!bed && (
        <g transform={`matrix(1 .5 -1 .5 ${x} ${y + 1})`} fill="var(--brand)">
          <rect x={a - gap / 2} width={gap} height={2 * b} />
          <rect y={b - gap / 2} height={gap} width={2 * a} />
        </g>
      )}
      {!cover && (
        <>
          {dimension(-1, a - gap / 2, width)}
          {dimension(1, b - gap / 2, length)}
          <g className="annotation">
            <path
              d={`M${dotX} ${dotY}V56${bed ? "l-15 -15h-29" : "l15 -15h29"}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <circle cx={dotX} cy={dotY} r="5" fill="currentColor" stroke="white" strokeWidth="2" />
            <g textAnchor={bed ? "end" : "start"} transform={`translate(${dotX + (bed ? -50 : 50)} 0)`}>
              <text y="37">{t(bed ? "Adhesive bed" : "Joint width")}</text>
              <text y="55">{label(bed || joint)}</text>
            </g>
          </g>
        </>
      )}
    </svg>
  );
}
