import type {
  ParsedNumericValue,
  TableCell,
  TableDocument,
  TableRow,
  TableSelectionDraft,
} from "./types";
import { getString } from "../../utils/locale";

interface DelimiterCandidate {
  name: string;
  split: (line: string) => string[];
}

const DELIMITER_CANDIDATES: DelimiterCandidate[] = [
  {
    name: "tab",
    split: (line) => line.split(/\t+/),
  },
  {
    name: "pipe",
    split: (line) => line.split("|"),
  },
  {
    name: "semicolon",
    split: (line) => line.split(/\s*;\s*/),
  },
  {
    name: "multi-space",
    split: (line) => line.split(/\s{2,}/),
  },
];

export function parseTableSelection(draft: TableSelectionDraft): TableDocument {
  const structuredRows = normalizeStructuredRows(draft.structuredRows);
  if (structuredRows.length) {
    const rawText = structuredRows.map((row) => row.join("\t")).join("\n");
    const reconstructionWarnings = [...(draft.extractionDiagnostics ?? [])];
    return buildTableDocumentFromRows(
      draft,
      rawText,
      structuredRows,
      reconstructionWarnings,
    );
  }

  const rawText = draft.selectedText.replace(/\r\n?/g, "\n");
  const lines = rawText
    .split("\n")
    .map((line) => line.replace(/\u00a0/g, " ").trim())
    .filter(Boolean);
  const reconstructionWarnings: string[] = [
    ...(draft.extractionDiagnostics ?? []),
  ];

  if (lines.length < 2) {
    reconstructionWarnings.push(getString("parser-warning-too-few-lines"));
  }

  const delimiter = chooseDelimiter(lines);
  if (!delimiter) {
    reconstructionWarnings.push(getString("parser-warning-no-delimiter"));
  }

  const rawRows = lines.map((line) => splitLine(line, delimiter));
  const columnCount = Math.max(1, ...rawRows.map((row) => row.length));

  if (columnCount < 2) {
    reconstructionWarnings.push(getString("parser-warning-single-column"));
  }

  const paddedRows = rawRows.map((row) => {
    const nextRow = [...row];
    while (nextRow.length < columnCount) {
      nextRow.push("");
    }
    return nextRow;
  });

  if (paddedRows.some((row) => row.some((cell) => cell.length === 0))) {
    reconstructionWarnings.push(getString("parser-warning-missing-cells"));
  }

  return buildTableDocumentFromRows(
    draft,
    rawText,
    paddedRows,
    reconstructionWarnings,
  );
}

function buildTableDocumentFromRows(
  draft: TableSelectionDraft,
  rawText: string,
  paddedRows: string[][],
  reconstructionWarnings: string[],
): TableDocument {
  const columnCount = Math.max(1, ...paddedRows.map((row) => row.length));

  const normalizedRows = paddedRows.map((row) => {
    const nextRow = [...row];
    while (nextRow.length < columnCount) {
      nextRow.push("");
    }
    return nextRow;
  });

  const headerRows =
    draft.headerRows ?? (inferHeaderRowIndex(normalizedRows) === 0 ? 1 : 0);
  const headerRowIndex = headerRows ? headerRows - 1 : undefined;
  const header =
    headerRowIndex === undefined
      ? undefined
      : [...normalizedRows[headerRowIndex]];

  const rows = normalizedRows.map<TableRow>((row, rowIndex) => ({
    index: rowIndex,
    cells: row.map<TableCell>((rawCell, columnIndex) => {
      const normalizedText = normalizeCellText(rawCell);
      return {
        rawText: rawCell,
        normalizedText,
        rowIndex,
        columnIndex,
        parsedNumeric: parseWithHeader(
          normalizedText,
          header?.[columnIndex] ?? "",
        ),
      };
    }),
  }));

  const numericCellCount = rows
    .flatMap((row) => row.cells)
    .filter((cell) => {
      return cell.rowIndex >= headerRows && cell.parsedNumeric !== undefined;
    }).length;

  return {
    source: draft.source,
    attachmentID: draft.attachmentID,
    attachmentKey: draft.attachmentKey,
    itemTitle: draft.itemTitle,
    pageNumber: draft.pageNumber,
    capturedAt: draft.capturedAt,
    rawText,
    selectionRectCount: draft.selectionRectCount,
    header,
    headerRowIndex,
    headerRows,
    rows,
    rowCount: rows.length,
    columnCount,
    numericCellCount,
    reconstructionWarnings,
  };
}

function normalizeStructuredRows(rows: string[][] | undefined): string[][] {
  if (!rows?.length) {
    return [];
  }

  return rows
    .map((row) => row.map((cell) => normalizeCellText(cell)))
    .filter((row) => row.some((cell) => cell.length > 0));
}

function parseWithHeader(text: string, header: string) {
  const parsed = parseNumericValue(text);
  if (!parsed || parsed.kind !== "number" || parsed.percentage !== undefined)
    return parsed;
  if (/^p(?:[- ]?value)?[.*]?$/i.test(header.trim())) parsed.kind = "p-value";
  else if (/%/.test(header) && !/(?:count|^n\s*\(|频数)/i.test(header))
    parsed.kind = "percentage";
  return parsed;
}
export function cleanNumberText(s: string) {
  return s
    .trim()
    .replace(/[−–]/g, "-")
    .replace(/[∗⋆]/g, "*")
    .replace(/≤/g, "<=")
    .replace(/≥/g, ">=")
    .replace(/(\d)\s*\.\s*(?=\d)/g, "$1.")
    .replace(/(\d)\s*,\s*(?=\d{3}\b)/g, "$1,")
    .replace(/\s+/g, " ");
}
export function parseNumericValue(
  rawText: string,
): ParsedNumericValue | undefined {
  const text = cleanNumberText(rawText);
  const stars = text.match(/\s*(\*{1,4})$/);
  const core = stars ? text.slice(0, stars.index).trim() : text;
  const value = parseScalar(core);
  if (value) return stars ? { ...value, stars: stars[1].length } : value;
  const parts = core.match(/^(.+?)\s*(?:±|\+\/-)\s*(.+)$/);
  const range = core.match(
    /^(.+?)\s*[([]\s*([+-]?[\d.]+)\s*(?:-|,|to|—)\s*([+-]?[\d.]+)\s*[)\]]$/i,
  );
  const pair = core.match(/^(\d+)\s*\(\s*([\d.]+)\s*%\s*\)$/);
  const match = parts ?? range ?? pair;
  if (!match) return;
  const primary = parseScalar(match[1].trim());
  const second = parseScalar(match[2].trim());
  if (!primary || !second || primary.kind === "p-value") return;
  if (parts) primary.spread = second.value;
  if (range) {
    const end = parseScalar(range[3]);
    if (!end) return;
    primary.interval = [second.value, end.value];
  }
  if (pair) {
    primary.percentage = second.value;
    primary.precision = pair[2].split(".")[1]?.length ?? 0;
  }
  if (stars) primary.stars = stars[1].length;
  return primary;
}
function parseScalar(rawText: string): ParsedNumericValue | undefined {
  const normalized = rawText.trim().replace(/[−–]/g, "-").replace(/\s+/g, " ");
  if (!normalized) {
    return undefined;
  }

  const pValueMatch = normalized.match(
    /^p\s*(<=|>=|=|<|>)?\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?)$/i,
  );
  if (pValueMatch) {
    const value = Number(pValueMatch[2]);
    if (!Number.isFinite(value)) {
      return undefined;
    }
    const comparator = pValueMatch[1] as ParsedNumericValue["comparator"];
    return {
      value,
      kind: "p-value",
      comparator,
      normalizedText: comparator ? `p ${comparator} ${value}` : `p ${value}`,
    };
  }

  const comparatorMatch = normalized.match(/^(<=|>=|=|<|>)\s*(.+)$/);
  const comparator = comparatorMatch?.[1] as ParsedNumericValue["comparator"];
  let valueText = comparatorMatch?.[2] ?? normalized;
  let kind: ParsedNumericValue["kind"] = "number";

  if (valueText.endsWith("%")) {
    kind = "percentage";
    valueText = valueText.slice(0, -1).trim();
  }

  if (
    valueText.includes(",") &&
    !/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(valueText)
  )
    return;
  valueText = valueText.replace(/,/g, "");
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(valueText)) {
    return undefined;
  }

  const value = Number(valueText);
  if (!Number.isFinite(value)) {
    return undefined;
  }

  return {
    value,
    kind,
    comparator,
    normalizedText: kind === "percentage" ? `${value}%` : String(value),
  };
}

function chooseDelimiter(lines: string[]): DelimiterCandidate | undefined {
  if (lines.length === 0) {
    return undefined;
  }

  for (const candidate of DELIMITER_CANDIDATES) {
    const parsedRows = lines.map((line) => splitLine(line, candidate));
    const multiColumnRows = parsedRows.filter((row) => row.length >= 2).length;
    if (multiColumnRows >= Math.max(2, Math.ceil(lines.length / 2))) {
      return candidate;
    }
  }

  return undefined;
}

function splitLine(
  line: string,
  delimiter: DelimiterCandidate | undefined,
): string[] {
  if (!delimiter) {
    return [normalizeCellText(line)];
  }

  return delimiter
    .split(line)
    .map((cell) => normalizeCellText(cell))
    .filter((cell, index, row) => {
      return !(cell === "" && row.length > 1 && index === row.length - 1);
    });
}

function inferHeaderRowIndex(rows: string[][]): number | undefined {
  if (rows.length < 2) {
    return undefined;
  }

  const [firstRow, secondRow] = rows;
  const firstNumericCount = firstRow.filter((cell) =>
    parseNumericValue(cell),
  ).length;
  const secondNumericCount = secondRow.filter((cell) =>
    parseNumericValue(cell),
  ).length;
  const firstHasLabels = firstRow.some((cell) =>
    /[A-Za-z\u4e00-\u9fff]/.test(cell),
  );

  if (firstHasLabels && secondNumericCount >= firstNumericCount) {
    return 0;
  }

  return undefined;
}

function normalizeCellText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}
