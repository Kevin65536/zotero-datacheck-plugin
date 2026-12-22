import { getString } from "../../utils/locale";
import { getAuditDetectorPreferenceDefinition, priorityOf } from "./detectors";
import { matchSequence } from "./rng";
import type {
  TableCell,
  TableDocument,
  DetectorFinding,
  DetectorResult,
} from "./types";

const fmt = (n: number) => String(+n.toPrecision(7));
const total = /^(?:total|sum|grand total|合计|总计|总和)$/i;
const mean = /^(?:mean|average|avg\.?|均值|平均值?)$/i;
const summary =
  /^(?:total|sum|grand total|sub[ -]?total|mean|average|avg\.?|overall|median|合计|小计|总计|总和|均值|平均值?|总体|中位数)$/i;
const plain = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)\s*%?$/;
function scalar(c: TableCell) {
  const v = c.parsedNumeric;
  if (!v || v.kind === "p-value" || !plain.test(c.normalizedText)) return;
  const decimals = c.normalizedText.match(/\.(\d+)/)?.[1].length ?? 0;
  const q = 10 ** -decimals;
  if (decimals > 10 || Math.abs(v.value) / q > 1e13) return;
  return { value: v.value, unit: v.kind, q, decimals };
}
const difference = (x: number, y: number, tol: number) =>
  Math.abs(x - y) >
  tol + Number.EPSILON * 32 * Math.max(1, Math.abs(x), Math.abs(y));
type Add = (cell: TableCell, message?: string, others?: TableCell[]) => void;
type Rule = (t: TableDocument, add: Add) => void;

function aggregate(t: TableDocument, add: Add, average: boolean) {
  const rows = t.rows.slice(t.headerRows ?? 0);
  const label = average ? mean : total;
  function compare(target: TableCell, parts: TableCell[]) {
    if (parts.length < 2) return;
    const actual = scalar(target);
    if (!actual) return;
    let sum = 0,
      epsilon = 0;
    for (const part of parts) {
      const p = scalar(part);
      if (!p || p.unit !== actual.unit) return;
      sum += p.value;
      // Integer counts in explicit totals are treated as exact.
      epsilon += p.decimals || average || p.unit === "percentage" ? p.q / 2 : 0;
    }
    const n = average ? parts.length : 1;
    const tol =
      epsilon / n +
      (actual.decimals || average || actual.unit === "percentage"
        ? actual.q / 2
        : 0);
    add(
      target,
      difference(actual.value, sum / n, tol)
        ? `${target.rawText} ≠ ${average ? "mean" : "sum"} · ${fmt(sum / n)} (n=${parts.length}, ±${fmt(tol)})`
        : undefined,
    );
  }
  const end = rows.at(-1);
  if (!end) return;
  const parts = rows.slice(0, -1);
  if (
    label.test(end.cells[0]?.normalizedText) &&
    parts.every(
      (r) =>
        r.cells[0]?.normalizedText && !summary.test(r.cells[0].normalizedText),
    )
  ) {
    for (let j = 1; j < t.columnCount; j++) {
      const heading = t.header?.[j] ?? "";
      if (/^(?:id|year|rank|编号|年份|排名)$/i.test(heading)) continue;
      if (
        !average &&
        /\b(?:mean|median|average|accuracy|auc|rate|sd|se|f1|rmse|mse)\b|均值|平均|中位数|准确率|标准差/i.test(
          heading,
        )
      )
        continue;
      compare(
        end.cells[j],
        parts.map((r) => r.cells[j]),
      );
    }
  }
  if (t.headerRows !== 1 || !t.header || !label.test(t.header.at(-1) ?? ""))
    return;
  const start =
    rows.every((r) => !r.cells[0].parsedNumeric) ||
    /^(?:id|year|rank|编号|年份|排名)$/i.test(t.header[0])
      ? 1
      : 0;
  if (t.header.slice(start, -1).some((h) => !h || summary.test(h))) return;
  for (const row of rows)
    compare(row.cells.at(-1)!, row.cells.slice(start, -1));
}
function estimate(t: TableDocument, add: Add) {
  for (const row of t.rows.slice(t.headerRows ?? 0))
    for (const c of row.cells) {
      const v = c.parsedNumeric;
      if (
        !v?.interval ||
        v.comparator ||
        v.kind === "p-value" ||
        !/\bCI\b|confidence interval|置信区间/i.test(
          t.header?.[c.columnIndex] ?? "",
        )
      )
        continue;
      const [l, h] = v.interval;
      if (l > h) continue;
      add(c, v.value < l || v.value > h ? c.rawText : undefined);
    }
}
const metrics = {
  "mse-root": [/^mse$/, /^rmse$/],
  "f1-score": [
    /^(?:precision|精确率|查准率)$/,
    /^(?:recall|召回率|查全率)$/,
    /^f1(?:[ -]?score)?$/,
  ],
  "binary-accuracy": [
    /^(?:sensitivity|sens|灵敏度|敏感度)$/,
    /^(?:specificity|spec|特异度)$/,
    /^(?:accuracy|acc|准确率)$/,
  ],
};
type Metric = keyof typeof metrics;
function identities(t: TableDocument, add: Add, id: Metric) {
  if (t.headerRows !== 1 || !t.header) return;
  const names = t.header.map((s) =>
    s
      .toLowerCase()
      .replace(/\s*(?:\(%\)|%|↑|↓)/g, "")
      .trim(),
  );
  const indices = metrics[id].map((re) => names.findIndex((s) => re.test(s)));
  if (
    indices.some(
      (j, k) =>
        j < 0 || names.filter((s) => metrics[id][k].test(s)).length !== 1,
    )
  )
    return;
  for (const row of t.rows.slice(1)) {
    if (
      /macro|micro|weighted|overall|加权|平均|汇总/i.test(row.cells[0].rawText)
    )
      continue;
    const cells = indices.map((j) => row.cells[j]);
    const target = cells.pop()!;
    const [x, y] = cells.map(scalar),
      z = scalar(target);
    if (!x || !z || x.unit !== z.unit || x.value < 0 || z.value < 0) continue;
    let lo: number, hi: number;
    if (id === "mse-root") {
      if (z.unit !== "number") continue;
      lo = Math.sqrt(Math.max(0, x.value - x.q / 2));
      hi = Math.sqrt(x.value + x.q / 2);
    } else {
      if (!y || y.unit !== z.unit || y.value < 0) continue;
      const all = [x, y, z];
      if (
        all.some((p) => p.value > 100) ||
        (x.unit === "number" &&
          all.some((p) => p.value > 1) &&
          all.some((p) => p.value > 0 && p.value <= 1))
      )
        continue;
      if (id === "f1-score") {
        if (!x.value && !y.value) continue;
        const harmonic = (a: number, b: number) =>
          a + b === 0 ? 0 : (2 * a * b) / (a + b);
        lo = harmonic(
          Math.max(0, x.value - x.q / 2),
          Math.max(0, y.value - y.q / 2),
        );
        hi = harmonic(x.value + x.q / 2, y.value + y.q / 2);
      } else {
        lo = Math.min(x.value - x.q / 2, y.value - y.q / 2);
        hi = Math.max(x.value + x.q / 2, y.value + y.q / 2);
      }
    }
    const mismatch =
      z.value + z.q / 2 < lo - 1e-12 || z.value - z.q / 2 > hi + 1e-12;
    add(
      target,
      mismatch
        ? `${target.rawText} ∉ [${fmt(lo)}, ${fmt(hi)}] · ${cells.map((c) => c.rawText).join(", ")}`
        : undefined,
      cells,
    );
  }
}
function spread(t: TableDocument, add: Add) {
  const rows = t.rows.slice(t.headerRows ?? 0);
  if (rows.length < 6) return;
  columns: for (let c = 0; c < t.columnCount; c++) {
    const cells = rows.map((r) => r.cells[c]);
    const means = new Set<number>(),
      errors = new Set<number>();
    let lo = 0,
      hi = Infinity;
    for (const cell of cells) {
      const v = cell.parsedNumeric;
      const match = cell.normalizedText.match(
        /^([+-]?\d+(?:\.\d+)?)\s*(?:±|\+\/-)\s*(\d+(?:\.\d+)?)$/,
      );
      if (
        !match ||
        !v ||
        v.kind !== "number" ||
        v.spread === undefined ||
        v.spread <= 0 ||
        !v.value
      )
        continue columns;
      const e = 0.5 * 10 ** -(match[2].split(".")[1]?.length ?? 0);
      means.add(v.value);
      errors.add(v.spread);
      lo = Math.max(lo, (v.spread - e) / Math.abs(v.value));
      hi = Math.min(hi, (v.spread + e) / Math.abs(v.value));
    }
    if (means.size < 5) continue;
    const message =
      errors.size === 1
        ? `± ${cells[0].parsedNumeric!.spread}`
        : lo <= hi && lo > 0 && hi / lo < 1.1
          ? `± ≈ ${fmt((lo + hi) / 2)} × |x|`
          : undefined;
    add(cells[0], message && `${message} · n=${cells.length}`);
  }
}
function sequences(t: TableDocument, add: Add) {
  const rows = t.rows.slice(t.headerRows ?? 0);
  if (rows.length < 16 || rows.length > 128 || t.columnCount > 80) return;
  let tested = 0;
  for (let c = 0; c < t.columnCount; c++) {
    const column = rows.map((r) => scalar(r.cells[c]));
    const unit = column[0];
    if (
      !unit ||
      unit.unit !== "number" ||
      unit.decimals < 1 ||
      unit.decimals > 6 ||
      column.some((v) => v?.unit !== "number" || v.q !== unit.q)
    )
      continue;
    const y = column.map((x) => x!.value);
    if (
      new Set(y).size < 12 ||
      Math.max(...y) - Math.min(...y) < 30 * unit.q ||
      Math.max(...y.map(Math.abs)) / unit.q > 1e12
    )
      continue;
    if (++tested > 4) break;
    const r = matchSequence(y, unit.q);
    add(
      rows[0].cells[c],
      r
        ? `NumPy ${r.api}(${r.seed}).${r.dist} · [${r.offset}:${r.offset + y.length}] · ${y.length}/${y.length} · y ≈ ${fmt(r.a)}x + (${fmt(r.b)}) · max |Δ| ≈ ${fmt(r.error)}`
        : undefined,
    );
  }
}

export const consistencyRules = {
  total: (t, add) => aggregate(t, add, false),
  average: (t, add) => aggregate(t, add, true),
  "estimate-range": estimate,
  "mse-root": (t, add) => identities(t, add, "mse-root"),
  "f1-score": (t, add) => identities(t, add, "f1-score"),
  "binary-accuracy": (t, add) => identities(t, add, "binary-accuracy"),
  "spread-pattern": spread,
  "rng-match": sequences,
} satisfies Record<string, Rule>;
export function consistencyResult(
  id: keyof typeof consistencyRules,
  t: TableDocument,
): DetectorResult {
  let applied = 0;
  const findings: DetectorFinding[] = [];
  const title = getString(
    getAuditDetectorPreferenceDefinition(id)!.titleL10nId,
  );
  consistencyRules[id](t, (cell, message, others = []) => {
    applied++;
    if (!message) return;
    findings.push({
      message: `${title} · R${cell.rowIndex + 1}C${cell.columnIndex + 1} · ${message}`,
      rowIndices: [cell.rowIndex],
      columnIndices: [cell, ...others].map((c) => c.columnIndex),
    });
  });
  const reason = id === "rng-match" ? getString("rng-scope") : "";
  const status = applied
    ? getString("consistency-summary", {
        args: { applied, count: findings.length },
      })
    : getString("consistency-skipped");
  return {
    detectorId: id,
    applicability: applied ? "applied" : "skipped",
    severity: priorityOf(id) === 0 && findings.length ? "warning" : "info",
    summary: [title, status, reason].filter(Boolean).join(" · "),
    findings,
  };
}
