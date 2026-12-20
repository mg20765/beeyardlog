import { useState } from "react";
import { PLOT, niceTicks, bandCentre, scaleY } from "../utils/chartScale.js";

const plotWidth = PLOT.width - PLOT.left - PLOT.right;
const plotHeight = PLOT.height - PLOT.top - PLOT.bottom;

// One swatch in the key: a square, a dot or a diamond, in the series' colour.
export function Swatch({ tone, shape = "square" }) {
  return (
    <svg
      className="hive-swatch"
      width="12"
      height="12"
      viewBox="0 0 12 12"
      aria-hidden="true"
    >
      {shape === "dot" && (
        <circle className={`hive-fill-${tone}`} cx="6" cy="6" r="4.5" />
      )}
      {shape === "diamond" && (
        <path
          className={`hive-fill-${tone}`}
          d="M6,0.5 L11.5,6 L6,11.5 L0.5,6 Z"
        />
      )}
      {shape === "square" && (
        <rect
          className={`hive-fill-${tone}`}
          x="1"
          y="1"
          width="10"
          height="10"
          rx="2"
        />
      )}
    </svg>
  );
}

// The frame every Season chart shares: title, key, the drawing with its grid and
// months, a line of text that says what is under your finger, and the same
// numbers as a table. `marks` draws the data once it knows where things go.
export default function MonthChart({
  id,
  title,
  caption,
  months,
  top,
  unit,
  whole = false,
  legend = [],
  empty,
  emptyText,
  readouts,
  tableHead,
  tableRows,
  marks,
  extra,
  hitAreas,
}) {
  const [active, setActive] = useState(null);
  const { max, ticks } = niceTicks(top, { whole });
  const x = (i) => bandCentre(i, months.length, PLOT.left, plotWidth);
  const y = (v) => scaleY(v, max, PLOT.top, plotHeight);
  const bandWidth = plotWidth / months.length;
  const axisY = PLOT.top + plotHeight;

  return (
    <section className="hive-chart" aria-labelledby={`${id}-title`}>
      <h3 className="hive-chart__title" id={`${id}-title`}>
        {title}
      </h3>
      <p className="hive-chart__caption">{caption}</p>

      {empty ? (
        <p className="hive-chart__empty">{emptyText}</p>
      ) : (
        <>
          {legend.length > 0 && (
            <ul className="hive-chart__key">
              {legend.map((item) => (
                <li key={item.label}>
                  <Swatch tone={item.tone} shape={item.shape} /> {item.label}
                </li>
              ))}
            </ul>
          )}

          <svg
            className="hive-chart__svg"
            viewBox={`0 0 ${PLOT.width} ${PLOT.height}`}
            role="group"
            aria-label={title}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  className="hive-chart__grid"
                  x1={PLOT.left}
                  x2={PLOT.width - PLOT.right}
                  y1={y(t)}
                  y2={y(t)}
                />
                <text
                  className="hive-chart__tick"
                  x={PLOT.left - 6}
                  y={y(t) + 4}
                  textAnchor="end"
                >
                  {t}
                </text>
              </g>
            ))}
            {unit && (
              <text
                className="hive-chart__tick"
                x={PLOT.left - 6}
                y={PLOT.top - 3}
                textAnchor="end"
              >
                {unit}
              </text>
            )}
            {months.map((m, i) => (
              <text
                key={m.key}
                className="hive-chart__tick"
                x={x(i)}
                y={axisY + 16}
                textAnchor="middle"
              >
                {m.label}
              </text>
            ))}

            {marks({ x, y, max, active, bandWidth, axisY })}
            {extra?.({ x, y, max, axisY })}

            {(
              hitAreas ??
              months.map((m, i) => ({
                key: m.key,
                cx: x(i),
                width: bandWidth,
                label: readouts[i],
              }))
            ).map((h, i) => (
              <rect
                key={h.key}
                className="hive-chart__hit"
                x={h.cx - h.width / 2}
                y={PLOT.top}
                width={h.width}
                height={plotHeight}
                tabIndex={0}
                role="img"
                aria-label={h.label}
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onClick={() => setActive(i)}
              />
            ))}
          </svg>

          <p className="hive-chart__readout" aria-live="polite">
            {active == null
              ? "Tap or hover a month to see its numbers."
              : (hitAreas?.[active]?.label ?? readouts[active])}
          </p>

          <details className="hive-chart__table">
            <summary>Show as a table</summary>
            <table>
              <thead>
                <tr>
                  {tableHead.map((h) => (
                    <th key={h} scope="col">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row, r) => (
                  <tr key={`${r}-${row[0]}`}>
                    {row.map((cell, i) => (
                      <td key={i}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}
