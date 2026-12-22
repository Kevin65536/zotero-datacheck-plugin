import { parseNumericValue } from "./parser";
import type { TableSelectionDraft as Draft } from "./types";
import type { SignalKind } from "./detectors";
export type Ref = [number, number, number];
export interface Signal {
  kind: SignalKind;
  refs: Ref[];
  evidence: string;
}
export function heading(d: Draft, c: number) {
  const heads = d.structuredRows!.slice(0, d.headerRows ?? 0);
  return heads
    .map(
      (row, i) =>
        row[c] ||
        (i < heads.length - 1 ? row.slice(0, c).reverse().find(Boolean) : ""),
    )
    .filter(Boolean)
    .join(" / ");
}
const norm = (x: string) => x.toLowerCase().replace(/\s+/g, " ").trim();
export function checkTables(drafts: Draft[], enabled?: readonly SignalKind[]) {
  if (enabled?.length === 0) return [];
  const on = (id: SignalKind) => !enabled || enabled.includes(id);
  const signals: Signal[] = [];
  const first = new Map<string, Ref[]>(),
    models = new Map<string, { ref: Ref; value: string }>();
  drafts.forEach((d, t) => {
    const rows = d.structuredRows ?? [],
      start = d.headerRows ?? 0;
    if (!rows.length) return;
    const names = rows[0].map((_, c) => heading(d, c));
    const highs = new Set<number>(),
      lows = new Set<number>();
    names.forEach((name, c) => {
      if (/↓|rmse|mae\b|mse\b|error|latency|loss\b/i.test(name)) lows.add(c);
      else if (
        /↑|accuracy|\bacc\b|auc|kappa|precision|recall|f1|准确率|精确率/i.test(
          name,
        )
      )
        highs.add(c);
    });
    const body = rows.slice(start).map((row) => row.map(parseNumericValue));
    const keys = new Set<string>();
    const rowLabels = rows.slice(start).map((row) => norm(row[0] ?? ""));
    body.forEach((row, i) =>
      row.forEach((v, c) => {
        if (
          !v ||
          (v.comparator && v.comparator !== "=") ||
          v.kind === "p-value"
        )
          return;
        const r = start + i,
          ref: Ref = [t, r, c],
          value = rows[r][c],
          name = names[c] ?? "";
        if (on("repeat") && v.spread !== undefined) {
          const k = v.value + "±" + v.spread;
          const before = first.get(k);
          if (before) before.push(ref);
          else first.set(k, [ref]);
        }
        if (
          on("interval") &&
          ((v.spread !== undefined && v.spread < 0) ||
            (v.interval && v.interval[0] > v.interval[1]))
        )
          signals.push({ kind: "interval", refs: [ref], evidence: value });
        const n = d.sampleSize ?? Number(name.match(/\bn\s*=\s*(\d+)\b/i)?.[1]);
        const percent =
          v.percentage ??
          ((v.kind === "percentage" || /%/.test(name)) &&
          v.spread === undefined &&
          !v.interval
            ? v.value
            : undefined);
        if (
          on("fraction") &&
          percent !== undefined &&
          Number.isSafeInteger(n) &&
          n > 0
        ) {
          const dp =
            v.precision ?? value.match(/\.(\d+)\s*%?$/)?.[1].length ?? 0;
          const count =
            v.percentage !== undefined
              ? v.value
              : Math.round((n * percent) / 100);
          const expected = (count / n) * 100;
          if (
            count > n ||
            count < 0 ||
            Math.abs(expected - percent) > 0.5 * 10 ** -dp + 1e-9
          )
            signals.push({
              kind: "fraction",
              refs: [ref],
              evidence:
                value +
                " · n=" +
                n +
                " · " +
                count +
                "/" +
                n +
                " ≈ " +
                Number(expected.toFixed(Math.min(6, dp + 2))) +
                "%",
            });
        }
        const label = rowLabels[i],
          metric = norm(name);
        if (
          on("cross") &&
          c > 0 &&
          start > 0 &&
          label &&
          /[a-z\u4e00-\u9fff]/i.test(label) &&
          label.length >= 3 &&
          !/^(total|sum|mean|average|ours|合计|均值)$/.test(label) &&
          metric &&
          names.indexOf(name) === names.lastIndexOf(name) &&
          rowLabels.indexOf(label) === rowLabels.lastIndexOf(label)
        ) {
          const key = JSON.stringify([label, metric, v.kind]);
          const previous = models.get(key),
            num = [v.value, v.spread, v.interval, v.percentage].join("|");
          if (previous && previous.ref[0] !== t && previous.value !== num) {
            const [a, b, k] = previous.ref;
            signals.push({
              kind: "cross",
              refs: [previous.ref, ref],
              evidence:
                rows[r][0] +
                " · " +
                name +
                " · " +
                drafts[a].structuredRows![b][k] +
                " ↔ " +
                value,
            });
          } else if (!previous) models.set(key, { ref, value: num });
        }
        if (
          !on("emphasis") ||
          !d.bold?.[r]?.[c] ||
          (!highs.has(c) && !lows.has(c)) ||
          keys.has(name)
        )
          return;
        const comparable = body
          .map((b, j) => ({ v: b[c], r: start + j }))
          .filter((x) => x.v?.kind === v.kind && !x.v?.comparator);
        if (
          comparable.length < 3 ||
          comparable.filter((x) => d.bold?.[x.r]?.[c]).length !== 1
        )
          return;
        const best = comparable.reduce((a, b) =>
          (lows.has(c) ? a.v!.value < b.v!.value : a.v!.value > b.v!.value)
            ? a
            : b,
        );
        if (best.v!.value !== v.value) {
          signals.push({
            kind: "emphasis",
            refs: [ref, [t, best.r, c]],
            evidence:
              name +
              (lows.has(c) ? " ↓ " : " ↑ ") +
              value +
              " ↔ " +
              rows[best.r][c],
          });
          keys.add(name);
        }
      }),
    );
  });
  for (const [evidence, refs] of first)
    if (refs.length > 1)
      signals.push({
        kind: "repeat",
        refs,
        evidence: evidence + " × " + refs.length,
      });
  return signals;
}
