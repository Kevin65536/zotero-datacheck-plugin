import { picker } from "./picker";
import { buildBenfordProfile, buildTerminalDigitProfile } from "./audit";
import { heading, type Signal, type Ref } from "./checks";
import type {
  TableSelectionDraft as Draft,
  TableDocument,
  AuditReport,
} from "./types";
import { html as h, col } from "./export";

export const tr = (cn: string, en: string) =>
  Zotero.locale.startsWith("zh") ? cn : en;
export function signalName(k: Signal["kind"]) {
  return {
    cross: tr("同名指标有差异", "Same metric, different values"),
    repeat: tr("重复的数值与离散量", "Repeated estimate and spread"),
    fraction: tr("计数与比例待核对", "Verify count and percentage"),
    emphasis: tr("加粗值与最优值不一致", "Bold value differs from optimum"),
    interval: tr("区间或离散量待核对", "Check range or spread"),
  }[k];
}
export function jump(ds: Draft[], [t, r, c]: Ref) {
  return `<button class="ref" data-act="cell:${t},${r},${c}">P.${ds[t].pageNumber}${ds.filter((d) => d.pageNumber === ds[t].pageNumber).length > 1 ? " · " + h(ds[t].caption?.match(/^(?:table|表)\s*[A-Z0-9]+/i)?.[0] || "#" + (t + 1)) : ""} · ${col(c)}${r + 1} ↗</button>`;
}
export function signalsMarkup(ds: Draft[], signals: Signal[]) {
  return (
    signals
      .slice(0, 60)
      .map(
        (s) =>
          `<div class="signal"><b>${signalName(s.kind)}</b><p>${h(s.evidence)}</p><div class="tools">${s.refs.map((ref) => jump(ds, ref)).join("")}</div></div>`,
      )
      .join("") +
    (signals.length > 60 ? tr("仅显示前 60 项", "First 60 shown") : "")
  );
}
const fmt = (v: number) => String(+v.toPrecision(5));
export function charts(
  d: Draft,
  t: TableDocument,
  at: number,
  metric: number,
  report: AuditReport,
) {
  const start = t.headerRows ?? 0;
  const rows = t.rows.slice(start);
  const options = Array.from({ length: t.columnCount }, (_, i) => ({
    i,
    name: heading(d, i) || col(i),
    values: rows.map((r) => r.cells[i]?.parsedNumeric),
  })).filter((c) => c.values.some(Boolean));
  if (!options.length)
    return `<div class="card">${tr("未解析到数值，请先校对单元格。", "No parsed values. Check the grid.")}</div>`;
  const active =
    options.find((o) => o.i === metric) ??
    options.find((o) => o.values.some((v) => v?.spread !== undefined)) ??
    options[0];
  const points = active.values.flatMap((v, j) => {
    if (!v || (v.comparator && v.comparator !== "=")) return [];
    const radius = Math.abs(v.spread ?? 0);
    const [lo, hi] = v.interval ?? [v.value - radius, v.value + radius];
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return [];
    return [{ value: v.value, lo, hi, r: j + start }];
  });
  const low = Math.min(...points.map((p) => Math.min(p.lo, p.value))),
    high = Math.max(...points.map((p) => Math.max(p.hi, p.value)));
  const x = (v: number) =>
    high === low ? 50 : 3 + 94 * ((v - low) / (high - low));
  const bars = points
    .slice(0, 100)
    .map((p) => {
      const raw = d.structuredRows![p.r];
      const name =
        raw
          .slice(0, active.i)
          .filter((a, i) => a && !t.rows[p.r].cells[i]?.parsedNumeric)
          .join(" · ") || "#" + (p.r + 1);
      return `<button data-act="cell:${at},${p.r},${active.i}" class="point" title="${h(name + " · " + raw[active.i])}"><label>${h(name)}</label><span><i style="left:${x(Math.min(p.lo, p.hi))}%;width:${Math.abs(x(p.hi) - x(p.lo))}%"></i><b style="left:${x(p.value)}%"></b></span><strong>${h(fmt(p.value))}</strong></button>`;
    })
    .join("");
  const extent = options.map((o) => {
    const vs = o.values.flatMap((v) => (v ? [v.value] : []));
    return [Math.min(...vs), Math.max(...vs)];
  });
  const matrix = rows
    .slice(0, 60)
    .map(
      (r, j) =>
        `<div class="mrow"><span>${r.index + 1}</span>${options
          .map((o, k) => {
            const v = o.values[j],
              [a, b] = extent[k];
            const level = v ? (a === b ? 0.5 : (v.value - a) / (b - a)) : 0;
            return `<button title="${h(col(o.i) + (r.index + 1) + " · " + o.name + " · " + r.cells[o.i]?.rawText)}" style="background:${v ? "rgba(32,144,192," + (0.14 + level * 0.86) + ")" : "var(--shade)"}" data-act="cell:${at},${r.index},${o.i}"></button>`;
          })
          .join("")}</div>`,
    )
    .join("");
  const numbers = `<div class="card"><div class="line"><h3>${tr("列间对照", "Column map")}</h3><small>${tr("低  ░▒▓  高", "Low  ░▒▓  High")}</small></div><div class="matrix"><div class="mrow"><span></span>${options.map((o) => `<label title="${h(o.name)}">${col(o.i)}</label>`).join("")}</div>${matrix}</div><p class="sub">${tr("每列独立归一化，灰色为未解析。点击色块回到单元格。", "Scaled per column. Grey means unparsed. Click a square to locate it.")}${rows.length > 60 ? tr(" 显示前 60 行。", " First 60 rows.") : ""}</p></div>`;
  const digit = (benford: boolean) => {
    if (
      !report.detectorResults.some(
        (r) =>
          r.detectorId ===
          (benford ? "benford-deviation" : "terminal-digit-preference"),
      )
    )
      return "";
    const profile = benford
      ? buildBenfordProfile(t)
      : buildTerminalDigitProfile(t);
    if (!profile.sampleCount) return "";
    const applied =
      report.detectorResults.find(
        (v) =>
          v.detectorId ===
          (benford ? "benford-deviation" : "terminal-digit-preference"),
      )?.applicability === "applied";
    const max = Math.max(
      0.12,
      ...profile.bins.map((b) =>
        Math.max(applied ? b.expectedRatio : 0, b.observedRatio),
      ),
    );
    return `<h4>${benford ? tr("首位数字", "Leading digits") : tr("末位数字", "Terminal digits")} · n = ${profile.sampleCount}</h4><svg class="chart" viewBox="0 0 320 105">${profile.bins
      .map((b, i) => {
        const left = 8 + (i * 306) / profile.bins.length,
          height = (62 * b.observedRatio) / max;
        return `<rect x="${left}" y="${80 - height}" width="19" height="${height}" rx="3" fill="var(--blue)"/><text text-anchor="middle" x="${left + 9}" y="${74 - height}">${b.observedCount}</text><text text-anchor="middle" x="${left + 9}" y="97">${b.digit}</text>${applied ? `<path d="M${left - 1},${80 - (62 * b.expectedRatio) / max}h21" stroke="#df8d29" stroke-width="2.6"/>` : ""}`;
      })
      .join("")}</svg>`;
  };
  const digits = digit(true) + digit(false);
  return `<div class="card"><div class="line"><h3>${tr("数值与区间", "Estimates")}</h3>${picker(
    "metric",
    tr("指标", "Metric"),
    options.map((o) => ({ value: o.i, text: col(o.i) + " · " + o.name })),
    active.i,
  )}</div>
 ${bars ? `<div class="axis"><span>${fmt(low)}</span><span>${fmt(high)}</span></div>${bars}` : ""}
 <p class="sub">${tr("点为主值，线为原表的 ± 范围或区间。不绘制不等式。", "Dots show estimates. Lines show reported ± ranges or intervals. Inequalities omitted.")}${points.length > 100 ? tr(" 前 100 行。", " First 100 rows.") : ""}</p></div>${numbers}${digits ? `<div class="card"><div class="line"><h3>${tr("数字分布", "Digit frequencies")}</h3></div>${digits}<small>${tr("柱高为次数。仅在检验适用时显示橙色参考线。", "Counts. Orange reference marks appear only for applicable tests.")}</small></div>` : ""}`;
}
