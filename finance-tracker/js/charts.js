// Minimal dependency-free SVG chart helpers.
import { el, formatMoney } from "./utils.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

export function lineChart(points, { width = 640, height = 220, currency = "GBP", zeroLine = true, sparkline = false } = {}) {
  const pad = sparkline ? { top: 6, right: 4, bottom: 6, left: 4 } : { top: 16, right: 16, bottom: 28, left: 64 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const svg = svgEl("svg", { viewBox: `0 0 ${width} ${height}`, class: "chart" });

  if (points.length === 0) {
    svg.append(svgEl("text", { x: width / 2, y: height / 2, "text-anchor": "middle", class: "chart-empty" }));
    return svg;
  }

  const values = points.map((p) => p.value);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values, values[0] + 1);
  const range = max - min || 1;

  const x = (i) => pad.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v) => pad.top + innerH - ((v - min) / range) * innerH;

  if (!sparkline) {
    // gridlines + axis labels (min, mid, max)
    [min, (min + max) / 2, max].forEach((v) => {
      const yy = y(v);
      svg.append(svgEl("line", { x1: pad.left, x2: width - pad.right, y1: yy, y2: yy, class: "chart-grid" }));
      const label = svgEl("text", { x: pad.left - 8, y: yy + 4, "text-anchor": "end", class: "chart-axis-label" });
      label.textContent = formatMoney(v, currency);
      svg.append(label);
    });
  }

  if (zeroLine && min < 0 && !sparkline) {
    const yy = y(0);
    svg.append(svgEl("line", { x1: pad.left, x2: width - pad.right, y1: yy, y2: yy, class: "chart-zero" }));
  }

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.value)}`).join(" ");
  const areaPath = `${linePath} L${x(points.length - 1)},${y(min)} L${x(0)},${y(min)} Z`;

  svg.append(svgEl("path", { d: areaPath, class: "chart-area" }));
  svg.append(svgEl("path", { d: linePath, class: "chart-line" }));

  points.forEach((p, i) => {
    const isEnd = i === points.length - 1;
    if (!isEnd && sparkline) return; // sparkline: only mark the current value
    const circle = svgEl("circle", { cx: x(i), cy: y(p.value), r: isEnd ? 3.5 : 3, class: `chart-dot ${isEnd ? "chart-dot--end" : ""}` });
    const title = svgEl("title", {});
    title.textContent = `${p.label}: ${formatMoney(p.value, currency)}`;
    circle.append(title);
    svg.append(circle);
  });

  if (!sparkline) {
    const labelEvery = Math.ceil(points.length / 6) || 1;
    points.forEach((p, i) => {
      if (i % labelEvery !== 0 && i !== points.length - 1) return;
      const label = svgEl("text", { x: x(i), y: height - 6, "text-anchor": "middle", class: "chart-axis-label" });
      label.textContent = p.label;
      svg.append(label);
    });
  }

  return svg;
}

export function progressBar(spent, budgeted, { currency = "GBP" } = {}) {
  const pct = budgeted > 0 ? Math.min(spent / budgeted, 1) : spent > 0 ? 1 : 0;
  const over = budgeted >= 0 && spent > budgeted;
  const wrap = el("div", { class: "progress" });
  const fill = el("div", {
    class: `progress-fill ${over ? "progress-fill--over" : ""}`,
    style: `width:${Math.round(pct * 100)}%`,
  });
  wrap.append(fill);
  return wrap;
}
