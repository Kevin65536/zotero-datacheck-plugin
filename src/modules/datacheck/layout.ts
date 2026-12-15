import type { Geometry } from "./geometry";
import type { Box, TableSelectionDraft } from "./types";
import { cleanNumberText, parseNumericValue } from "./parser";

type Word = Geometry["words"][number];
type Row = Word[];
type Line = Geometry["lines"][number];
export interface Grid {
  caption: string;
  region: Box;
  cellBoxes: (Box | null)[][];
  bold: boolean[][];
  structuredRows: string[][];
  headerRows: number;
  confidence: NonNullable<TableSelectionDraft["confidence"]>;
}
const cx = (a: Word) => (a[1] + a[3]) / 2;
const cy = (a: Word) => (a[2] + a[4]) / 2;
function median(ns: number[]) {
  const sorted = ns.slice().sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] || 0;
}
function rowsOf(words: Row) {
  const rows: Row[] = [];
  const tolerance = Math.max(1.8, median(words.map((a) => a[4] - a[2])) * 0.55);
  for (const a of words.slice().sort((u, v) => cy(u) - cy(v))) {
    const row = rows.at(-1);
    if (
      !row ||
      Math.abs(cy(a) - cy(row[Math.floor(row.length / 2)])) > tolerance
    )
      rows.push([a]);
    else row.push(a);
  }
  return rows.map((row) => row.sort((a, b) => a[1] - b[1]));
}
function cells(row: Row) {
  const h = median(row.map((a) => a[4] - a[2]));
  const out: Row = [];
  for (const a of row) {
    const prev = out.at(-1);
    const gap = prev ? a[1] - prev[3] : Infinity;
    const join =
      /^(?:[±.,%*∗)\]]|[-+]\s*$)/.test(a[0]) ||
      /[±(<>=.,]$/.test(prev?.[0] ?? "");
    if (prev && gap < Math.max(1.6, h * (join ? 0.86 : 0.44))) {
      const sep = gap > h * 0.14 ? " " : "";
      prev[0] = cleanNumberText(prev[0] + sep + a[0]);
      prev[2] = Math.min(prev[2], a[2]);
      prev[3] = Math.max(prev[3], a[3]);
      prev[4] = Math.max(prev[4], a[4]);
      prev[5] = Math.max(prev[5], a[5]);
    } else out.push([...a]);
  }
  return out;
}
const marker =
  /^(?:tab(?:le)?\.?\s*(?:[A-Z]?\d+(?:\.\d+)*|[IVXL]+)|表\s*[A-Z]?\d+)(?=[.:\s：、(]|$|[\u4e00-\u9fff])/i;
function captions(rows: Row[]) {
  const found: Word[] = [];
  for (const row of rows)
    row.forEach((w, i) => {
      let name = w[0];
      if (/^(table|tab\.?|表)$/i.test(name))
        name += " " + (row[i + 1]?.[0] ?? "");
      if (
        !marker.test(name) ||
        /^(?:table\s*\w+)\s+(?:show|give|summar|list|report|illustrat|present|compare|provid|describe|is |and |in |of |to )/i.test(
          name,
        )
      )
        return;
      if (i > 0 && w[1] - row[i - 1][3] < 12) return;
      found.push([name, ...w.slice(1)] as Word);
    });
  return found;
}
function bounds(words: Row): Box {
  let l = Infinity,
    r = -Infinity,
    t = Infinity,
    b = -Infinity;
  for (const w of words) {
    l = Math.min(l, w[1]);
    t = Math.min(t, w[2]);
    r = Math.max(r, w[3]);
    b = Math.max(b, w[4]);
  }
  return [l, t, r, b];
}
function relative(g: Geometry, [l, t, r, b]: Box): Box {
  return [l / g.w, t / g.h, r / g.w, b / g.h].map((x) =>
    Math.max(0, Math.min(x, 1)),
  ) as Box;
}
function inside(w: Word, [l, t, r, b]: Box) {
  return cx(w) >= l && cx(w) <= r && cy(w) >= t && cy(w) <= b;
}
function columnGuide(rows: Row[], heads: number) {
  // Vote for a repeated column count. A single fragmented formula should not dictate the grid.
  const counts = new Map<number, number>();
  rows.forEach((row, i) => {
    if (row.length < 2) return;
    counts.set(
      row.length,
      (counts.get(row.length) || 0) + (i < heads ? 1.4 : 1),
    );
  });
  const k = [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 1;
  const header = rows
    .slice(0, heads)
    .find((r) => r.length > k && r.length <= k + 2);
  const complete = rows.filter((r) => r.length === k);
  if (
    header &&
    complete.length &&
    median(complete.map((r) => cx(r[0]))) > header[header.length - k][1] - 6
  )
    return header;
  return (
    complete.find((r) => r.some((w) => parseNumericValue(w[0]))) ??
    complete[0] ??
    rows[0]
  );
}
function makeGrid(
  g: Geometry,
  words: Row,
  box: Box,
  title: string,
  headerBottom?: number,
  manual = false,
): Grid | undefined {
  if (words.length < 2 || words.length > 15000) return;
  const rows = rowsOf(words)
    .map(cells)
    .filter((r) => r.length);
  if (rows.length < 2 || rows.length > 600) return;
  const heads =
    headerBottom === undefined
      ? rows[0].some((w) => parseNumericValue(w[0]))
        ? 0
        : 1
      : rows.filter((r) => cy(r[0]) < headerBottom).length;
  const guide = columnGuide(rows, heads);
  if (guide.length < 2 || guide.length > 80 || heads >= rows.length) return;
  const grid: Word[][][] = rows.map((r) => {
    const slots: Word[][] = guide.map(() => []);
    let last = 0;
    for (const w of r) {
      let best = last,
        dist = Infinity;
      for (let j = last; j < guide.length; j++) {
        const a = guide[j];
        const d = Math.min(
          Math.abs(cx(a) - cx(w)),
          Math.abs(a[1] - w[1]) + 1,
          Math.abs(a[3] - w[3]) + 1,
        );
        if (d < dist) {
          best = j;
          dist = d;
        }
      }
      slots[best].push(w);
      last = best;
    }
    return slots;
  });
  const structuredRows = grid.map((r) =>
    r.map((group) => cleanNumberText(group.map((w) => w[0]).join(" "))),
  );
  const body = structuredRows.slice(heads);
  const numeric = body.filter((r) =>
    r.some((s) => parseNumericValue(s) || /^[\d.]+\s*\/\s*[\d.]+$/.test(s)),
  ).length;
  const complete = body.filter(
    (r) => r.filter(Boolean).length >= Math.max(2, guide.length * 0.65),
  ).length;
  if (
    !manual &&
    (numeric < Math.min(2, body.length) || complete < body.length * 0.28)
  )
    return;
  return {
    caption: title,
    region: relative(g, box),
    structuredRows,
    headerRows: heads,
    cellBoxes: grid.map((row) =>
      row.map((group) => (group.length ? relative(g, bounds(group)) : null)),
    ),
    bold: grid.map((row) => row.map((group) => group.some((w) => !!w[5]))),
    confidence: manual
      ? "manual"
      : headerBottom &&
          complete >= body.length * 0.8 &&
          numeric >= body.length * 0.7
        ? "high"
        : "review",
  };
}
function triples(g: Geometry) {
  const lines = g.lines.filter(([l, r]) => r - l >= g.w * 0.22).slice(0, 850);
  const triples: [Line, Line, Line][] = [];
  for (const [i, a] of lines.entries()) {
    const match = lines
      .slice(i + 1)
      .filter(
        (b) =>
          Math.abs(a[0] - b[0]) < 4 &&
          Math.abs(a[1] - b[1]) < 4 &&
          b[2] - a[2] > 4,
      );
    const mid = match[0];
    if (!mid || mid[2] - a[2] > 52) continue;
    let bottom = match.find((b) => b[2] - mid[2] > 14);
    // Keep grouped rows below an internal separator, stopping at prose or another caption.
    if (bottom) {
      for (const next of match.slice(
        match.indexOf(bottom) + 1,
        match.indexOf(bottom) + 12,
      )) {
        if (next[2] - bottom[2] < 5) continue;
        const span: Box = [a[0] - 1, bottom[2], a[1] + 1, next[2]];
        const between = g.words.filter((w) => inside(w, span));
        if (
          between.some((w) => marker.test(w[0]) || w[0].length > 54) ||
          between.filter((w) => parseNumericValue(w[0])).length < 2
        )
          break;
        bottom = next;
      }
    }
    if (bottom) triples.push([a, mid, bottom]);
  }
  return triples;
}
function geometryBlock(
  g: Geometry,
  caption: Word,
  rows: Row[],
  limit: number,
  above = false,
) {
  const half = g.w / 2,
    right = caption[1] > half;
  const valid = rows.filter((r) =>
    above
      ? cy(r[0]) < cy(caption) - 3 && cy(r[0]) > limit
      : cy(r[0]) > cy(caption) + 3 && cy(r[0]) < limit,
  );
  if (above) valid.reverse();
  const across =
    valid
      .slice(0, 9)
      .filter((r) =>
        r.some((w) => cx(w) > half && /\d/.test(w[0]) && w[0].length < 25),
      ).length >= 2;
  const block: Row[] = [];
  for (const row of valid) {
    const part = row.filter((w) =>
      right ? cx(w) > half : across || cx(w) < half,
    );
    if (!part.length) continue;
    const c = cells(part),
      prev = block.at(-1);
    if (!prev && Math.abs(cy(c[0]) - cy(caption)) > (above ? 38 : 110)) break;
    if (
      prev &&
      Math.abs(cy(c[0]) - cy(prev[0])) >
        Math.max(20, (prev[0][4] - prev[0][2]) * 2.8)
    )
      break;
    if (c.length === 1 && c[0][0].length < 24 && block.length) continue;
    if (c.length < 2 || c.some((w) => w[0].length > 65)) {
      if (block.length >= 3) break;
      block.length = 0;
      continue;
    }
    block.push(c);
  }
  if (
    block.length < 3 ||
    block.filter((r) => r.some((w) => parseNumericValue(w[0]))).length < 2
  )
    return;
  const words = block.flat();
  return makeGrid(g, words, bounds(words), caption[0]);
}
export function detectGrids(g: Geometry, manual?: Box): Grid[] {
  if (!g.w || !g.h || !g.words.length || g.words.length > 30000) return [];
  if (manual) {
    const box: Box = [
      manual[0] * g.w,
      manual[1] * g.h,
      manual[2] * g.w,
      manual[3] * g.h,
    ];
    const grid = makeGrid(
      g,
      g.words.filter((w) => inside(w, box)),
      box,
      "",
      undefined,
      true,
    );
    return grid ? [grid] : [];
  }
  const rows = rowsOf(g.words),
    caps = captions(rows);
  if (!caps.length) return [];
  const candidates = triples(g);
  const grids: Grid[] = [];
  for (const cap of caps.slice(0, 30)) {
    const previous = caps
      .filter((a) => cy(a) < cy(cap) - 15 && Math.abs(a[1] - cap[1]) < 100)
      .at(-1);
    const limit = caps.find(
      (next) => cy(next) > cy(cap) + 15 && Math.abs(next[1] - cap[1]) < 100,
    );
    const near = candidates
      .filter(([[l, r, y]]) => {
        const dy = y - cy(cap);
        return (
          ((dy >= -3 && dy < 90 && cx(cap) >= l - 15 && cx(cap) <= r + 15) ||
            (Math.abs(dy) < 13 && cap[1] < l)) &&
          y < (limit ? cy(limit) : g.h)
        );
      })
      .sort(
        (a, b) => Math.abs(a[0][2] - cy(cap)) - Math.abs(b[0][2] - cy(cap)),
      );
    let grid: Grid | undefined;
    for (const [[l, r, t], mid, end] of near.slice(0, 4)) {
      const box: Box = [l - 1, t, r + 1, end[2]];
      grid = makeGrid(
        g,
        g.words.filter((w) => inside(w, box)),
        box,
        cap[0],
        mid[2],
      );
      if (grid) break;
    }
    const prior = geometryBlock(
      g,
      cap,
      rows,
      previous ? cy(previous) : 0,
      true,
    );
    grid ??= geometryBlock(g, cap, rows, limit ? cy(limit) : g.h);
    if (
      prior &&
      !grid &&
      !grids.some(
        (a) =>
          prior.region[1] < a.region[3] &&
          prior.region[3] > a.region[1] &&
          prior.region[0] < a.region[2] &&
          prior.region[2] > a.region[0],
      )
    )
      grid = prior;
    if (
      !grid ||
      grids.some(
        (a) =>
          Math.abs(a.region[1] - grid!.region[1]) < 0.012 &&
          Math.abs(a.region[0] - grid!.region[0]) < 0.05,
      )
    )
      continue;
    grids.push(grid);
  }
  return grids;
}
