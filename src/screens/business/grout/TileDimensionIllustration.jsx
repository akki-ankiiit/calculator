import React from "react";
import { parseDecimal } from "../../../lib/calculators/groutValidation.js";
import { cx } from "../../../components/ui.jsx";
import { useT } from "../../../lib/i18n.js";

import { dimensionText } from "../../../lib/calculators/unitConversions.js";
const ok = (n) => Number.isFinite(n) && n > 0;

/**
 * Two small views of a tile, each in its own zone so labels never share space:
 *   top view  (left)   length across the top, width down the side, joint underneath
 *   side view (right)  thickness
 * Width and thickness labels are stacked on two lines because they sit beside a
 * vertical measure, where a single long line would run into the next label.
 * Tile shapes follow the length:width ratio; the joint is drawn wider than it is.
 *
 */
export default function TileDimensionIllustration({ length, width, thickness, joint, unit = "mm", focus }) {
  const t = useT();
  const L = parseDecimal(length);
  const W = parseDecimal(width);
  const T = parseDecimal(thickness);
  const J = parseDecimal(joint);
  const f = (k) => focus === k;
  const value = (n) => (ok(n) ? `${dimensionText(n, unit, n < 100 ? 5 : 2)} ${unit}` : "");

  // ---- top view: two columns × two rows of tiles, in a 122 × 64 area starting at x = 78
  const area = { x: 78, y: 34, w: 122, h: 64 };
  const gap = 8;
  const aspect = ok(L) && ok(W) ? Math.min(1.6, Math.max(0.4, W / L)) : 0.5;
  let tw = (area.w - gap) / 2;
  let th = tw * aspect;
  if (2 * th + gap > area.h) {
    th = (area.h - gap) / 2;
    tw = th / aspect;
  }
  const gw = 2 * tw + gap;
  const gh = 2 * th + gap;
  const x0 = area.x + (area.w - gw) / 2;
  const y0 = area.y + (area.h - gh) / 2;
  const jointX = x0 + tw + gap / 2;

  // ---- side view: two tiles either side of a grout-filled joint, on the adhesive bed
  const sv = { tile: 26, gap: 6, h: 34 };
  const svW = sv.tile * 2 + sv.gap;
  const svX = 216;
  const svTop = area.y + (area.h - sv.h) / 2;
  const svRight = svX + svW;
  const svMid = svX + svW / 2;

  const name = (key) => t(key);
  const label = (key, n) => `${name(key)} ${value(n)}`.trim();

  return (
    <figure className="tl">
      <svg
        viewBox="0 0 300 142"
        role="img"
        aria-label={t("Tile illustration, not to scale. {length}, {width}, {thickness}, {joint}.", {
          length: label("Length", L),
          width: label("Width", W),
          thickness: label("Thickness", T),
          joint: label("Joint", J),
        })}
      >
        {/* top view: grout shows through the joints */}
        <rect className="tl-grout" x={x0} y={y0} width={gw} height={gh} rx="3" />
        {[0, 1].map((r) =>
          [0, 1].map((c) => (
            <rect
              key={`${r}${c}`}
              className="tl-tile"
              x={x0 + c * (tw + gap)}
              y={y0 + r * (th + gap)}
              width={tw}
              height={th}
              rx="2.5"
            />
          )),
        )}

        {/* length: one line, centred above the first tile */}
        <g className={cx("tl-dim", f("length") && "is-focus")}>
          <path d={`M${x0} ${y0 - 6}H${x0 + tw}M${x0} ${y0 - 10}V${y0 - 2}M${x0 + tw} ${y0 - 10}V${y0 - 2}`} />
          <text x={x0 + tw / 2} y={y0 - 16} textAnchor="middle">
            <tspan className="tl-name">{name("Length")}</tspan>
            {value(L) ? (
              <tspan className="tl-val" dx="5">
                {value(L)}
              </tspan>
            ) : null}
          </text>
        </g>

        {/* width: two stacked lines to the left of the first tile */}
        <g className={cx("tl-dim", f("width") && "is-focus")}>
          <path d={`M${x0 - 8} ${y0}V${y0 + th}M${x0 - 11} ${y0}H${x0 - 5}M${x0 - 11} ${y0 + th}H${x0 - 5}`} />
          <text x={x0 - 18} y={y0 + th / 2 - 3} textAnchor="end" className="tl-name">
            {name("Width")}
          </text>
          {value(W) ? (
            <text x={x0 - 18} y={y0 + th / 2 + 13} textAnchor="end" className="tl-val">
              {value(W)}
            </text>
          ) : null}
        </g>

        {/* joint: a small bracket across the gap, label beneath it */}
        <g className={cx("tl-dim", f("joint") && "is-focus")}>
          <path
            d={`M${x0 + tw} ${y0 + gh + 8}H${x0 + tw + gap}M${x0 + tw} ${y0 + gh + 5}V${y0 + gh + 11}M${x0 + tw + gap} ${y0 + gh + 5}V${y0 + gh + 11}`}
          />
          <text x={jointX} y={y0 + gh + 28} textAnchor="middle">
            <tspan className="tl-name">{name("Joint")}</tspan>
            {value(J) ? (
              <tspan className="tl-val" dx="5">
                {value(J)}
              </tspan>
            ) : null}
          </text>
        </g>

        {/* side view */}
        <rect className="tl-base" x={svX - 4} y={svTop + sv.h} width={svW + 8} height="8" rx="2" />
        <rect className="tl-grout" x={svX + sv.tile} y={svTop} width={sv.gap} height={sv.h} />
        <rect className="tl-tile" x={svX} y={svTop} width={sv.tile} height={sv.h} rx="2.5" />
        <rect className="tl-tile" x={svX + sv.tile + sv.gap} y={svTop} width={sv.tile} height={sv.h} rx="2.5" />
        <g className={cx("tl-dim", f("thickness") && "is-focus")}>
          <path
            d={`M${svRight + 10} ${svTop}V${svTop + sv.h}M${svRight + 7} ${svTop}H${svRight + 13}M${svRight + 7} ${svTop + sv.h}H${svRight + 13}`}
          />
          <text x={svMid} y={svTop + sv.h + 36} textAnchor="middle" className="tl-name">
            {name("Thickness")}
          </text>
          {value(T) ? (
            <text x={svMid} y={svTop + sv.h + 52} textAnchor="middle" className="tl-val">
              {value(T)}
            </text>
          ) : null}
        </g>
      </svg>
    </figure>
  );
}
