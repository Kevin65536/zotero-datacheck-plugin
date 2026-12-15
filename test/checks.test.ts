import { assert } from "chai";
import { checkTables } from "../src/modules/datacheck/checks";
import { encodeTable } from "../src/modules/datacheck/export";
import { parseTableSelection } from "../src/modules/datacheck/parser";
import { buildAuditReport } from "../src/modules/datacheck/audit";
import type { TableSelectionDraft } from "../src/modules/datacheck/types";
function draft(rows: string[][]): TableSelectionDraft {
  return {
    source: "reader-pdf-table-scan",
    attachmentID: 1,
    attachmentKey: "TEST",
    capturedAt: "",
    itemTitle: "Test",
    headerRows: 1,
    structuredRows: rows,
    selectedText: "",
    selectedTextLength: 0,
  };
}

describe("Table review", function () {
  it("groups repeated pairs and compares matching model metrics across tables", function () {
    const a = draft([
      ["Model", "Accuracy"],
      ["Net-A", "75 ± 3"],
      ["Net-B", "75 ± 3"],
    ]);
    const b = draft([
      ["Model", "Accuracy"],
      ["Net-A", "78 ± 3"],
      ["Net-C", "75 ± 3"],
    ]);
    const checks = checkTables([a, b]);
    assert.deepEqual(
      checks.map((c) => c.kind),
      ["cross", "repeat"],
    );
    assert.deepEqual(checks[1].refs, [
      [0, 1, 1],
      [0, 2, 1],
      [1, 2, 1],
    ]);
  });

  it("requires a known denominator, honors rounding and lower-is-better", function () {
    const d = draft([
      ["Arm", "Rate", "RMSE"],
      ["a", "1 (33.3%)", "5"],
      ["b", "2 (65%)", "3"],
      ["c", "100%", "2"],
    ]);
    d.bold = [
      [false, false, false],
      [false, false, true],
    ];
    assert.deepEqual(
      checkTables([d]).map((c) => c.kind),
      ["emphasis"],
    );
    d.sampleSize = 3;
    assert.lengthOf(
      checkTables([d]).filter((c) => c.kind === "fraction"),
      1,
    );
  });

  it("skips narrow and bounded samples, preserves p-value and percent headers", function () {
    const rows = [
      ["ID", "Measurement", "p", "Accuracy (%)"],
      ...Array.from({ length: 22 }, (_, i) => [
        "R" + i,
        String(50 + i),
        "0.003",
        "72.5",
      ]),
    ];
    const table = parseTableSelection(draft(rows));
    assert.equal(table.rows[1].cells[2].parsedNumeric?.kind, "p-value");
    assert.equal(table.rows[1].cells[3].parsedNumeric?.kind, "percentage");
    assert.equal(
      buildAuditReport(table).detectorResults.find(
        (d) => d.detectorId === "benford-deviation",
      )?.applicability,
      "skipped",
    );
  });

  it("quotes CSV formulas and emits a ZIP workbook", function () {
    const rows = [
      ["Title", "Value"],
      ["=1+1", "-3.5"],
    ];
    const bytes = encodeTable(rows, "csv");
    assert.include(String.fromCharCode(...bytes), '"\'=1+1","-3.5"');
    assert.deepEqual(
      Array.from(encodeTable(rows, "xlsx").slice(0, 2)),
      [80, 75],
    );
  });
});
