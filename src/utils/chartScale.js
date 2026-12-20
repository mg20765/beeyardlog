// Small helpers for drawing the Season graphs as SVG: tidy numbers up the side,
// where things sit across and up the chart, and the shape of a column.

// The size every Season chart is drawn at (it scales to the width of the phone).
export const PLOT = {
  width: 360,
  height: 210,
  left: 34,
  right: 8,
  top: 12,
  bottom: 28,
};

const round = (n) => Number(n.toFixed(10));

// A tidy top for the chart and the numbers to mark up the side (about four or
// five steps, each 1, 2 or 5 times a power of ten; `whole` keeps every step a whole number, for counts). Nothing to draw gives 0 to 1.
export function niceTicks(maxValue, { whole = false } = {}) {
  if (!Number.isFinite(maxValue) || maxValue <= 0)
    return { max: 1, ticks: [0, 1] };
  const start = Math.floor(Math.log10(maxValue)) - 2;
  for (let exp = start; ; exp += 1) {
    for (const m of [1, 2, 5]) {
      const step = m * 10 ** exp;
      if (whole && step < 1) continue;
      const steps = Math.ceil(maxValue / step - 1e-9);
      if (steps <= 5) {
        return {
          max: round(steps * step),
          ticks: Array.from({ length: steps + 1 }, (_, i) => round(i * step)),
        };
      }
    }
  }
}

// The middle of the nth of `count` equal bands that start at `left` and are
// `width` wide altogether.
export const bandCentre = (index, count, left, width) =>
  left + (index + 0.5) * (width / count);

// Turns a value into a position down the page: 0 at the bottom of the plot,
// `max` at the top. `top` and `height` describe the plot area.
export const scaleY = (value, max, top, height) =>
  top + height - (value / max) * height;

// A column standing on its baseline (y + height) with the top corners rounded.
export function columnPath(x, y, width, height, radius) {
  if (!(height > 0) || !(width > 0)) return "";
  const r = Math.min(radius, height, width / 2);
  const base = y + height;
  const right = x + width;
  return `M${x},${base} L${x},${y + r} Q${x},${y} ${x + r},${y} L${right - r},${y} Q${right},${y} ${right},${y + r} L${right},${base} Z`;
}

// How far along the season a date falls: 0 on 1 July, 1 on 30 June, or null when
// the date isn't in that season.
export function dayPosition(date, seasonYear) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date ?? "").trim());
  if (!m) return null;
  const t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const start = Date.UTC(seasonYear, 6, 1);
  const end = Date.UTC(seasonYear + 1, 5, 30);
  if (t < start || t > end) return null;
  return (t - start) / (end - start);
}
