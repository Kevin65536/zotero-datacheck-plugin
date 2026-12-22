import { assert } from "chai";
import { buildAuditReport } from "../src/modules/datacheck/audit";
import { parseTableSelection } from "../src/modules/datacheck/parser";
import { checkTables } from "../src/modules/datacheck/checks";
import {
  CHECKS,
  priorityOf,
  type AuditDetectorId,
} from "../src/modules/datacheck/detectors";
import {
  getEnabledAuditDetectorIds,
  getEnabledSignals,
  getEnabledChecks,
  saveEnabledChecks,
} from "../src/utils/prefs";
import { collectRisks } from "../src/modules/datacheck/risk";
import { review } from "../src/modules/datacheck/panel";
import type { TableSelectionDraft } from "../src/modules/datacheck/types";

function draft(structuredRows: string[][]): TableSelectionDraft {
  return {
    attachmentID: 1,
    attachmentKey: "TEST",
    source: "reader-pdf-table-scan",
    selectedText: "",
    selectedTextLength: 0,
    itemTitle: "Test",
    capturedAt: "",
    pageNumber: 1,
    structuredRows,
    headerRows: 1,
  };
}
function run(id: AuditDetectorId, rows: string[][]) {
  const t = parseTableSelection(draft(rows));
  return buildAuditReport(t, { enabledDetectorIds: [id] }).detectorResults[0];
}

describe("Default checks and new rules", function () {
  it("registers every rule exactly once and separates panel checks", function () {
    assert.equal(new Set(CHECKS.map((d) => d.prefKey)).size, CHECKS.length);
    const ids = CHECKS.map((d) => d.id);
    const result = buildAuditReport(parseTableSelection(draft([["A"], ["0"]])));
    assert.sameMembers(
      result.detectorResults.map((d) => d.detectorId),
      getEnabledAuditDetectorIds(ids),
    );
    assert.sameMembers(getEnabledSignals(ids), [
      "interval",
      "fraction",
      "emphasis",
      "repeat",
      "cross",
    ]);
    assert.equal(priorityOf("invalid-p-values"), 0);
    assert.equal(priorityOf("benford-deviation"), 2);
    assert.isEmpty(getEnabledAuditDetectorIds([]));
    assert.isEmpty(getEnabledSignals([]));
  });

  it("checks terminal totals in both directions with rounding and missing cells", function () {
    const rows = [
      ["Type", "A", "B", "Total"],
      ["a", "2", "4", "7"],
      ["b", "3", "4", "7"],
      ["Total", "6", "8", "14"],
    ];
    const f = run("total", rows).findings;
    assert.deepEqual(
      f.map((x) => [x.rowIndices?.[0], x.columnIndices?.[0]]),
      [
        [3, 1],
        [1, 3],
      ],
    );
    assert.isEmpty(
      run("total", [
        ["Group", "Rate"],
        ["one", "33.3%"],
        ["two", "66.6%"],
        ["合计", "100.0%"],
      ]).findings,
    );
    assert.equal(
      run("total", [
        ["Group", "N"],
        ["one", "10"],
        ["two", ""],
        ["合计", "3"],
      ]).applicability,
      "skipped",
    );
    assert.equal(
      run("total", [
        ["Group", "N"],
        ["one", "10"],
        ["小计", "10"],
        ["合计", "10"],
      ]).applicability,
      "skipped",
    );
    assert.equal(
      run("average", [
        ["Model", "Score"],
        ["one", "0.20"],
        ["two", "0.60"],
        ["Avg", "0.90"],
      ]).findings.length,
      1,
    );
    assert.equal(
      run("average", [
        ["Model", "Score"],
        ["one", "0.20"],
        ["two", "0.60"],
        ["Overall", "0.90"],
      ]).applicability,
      "skipped",
    );
  });

  it("restricts confidence intervals to explicit CI headers and skips reversed limits", function () {
    const f = run("estimate-range", [
      ["OR (95% CI)", "Other"],
      ["2.1 (0.4–1.9)", "2.1 (0.4–1.9)"],
      ["1.0 (1.0–1.1)", ""],
      ["2.1 (2.8–1.9)", ""],
    ]);
    assert.lengthOf(f.findings, 1);
    assert.deepEqual(f.findings[0].columnIndices, [0]);
  });

  it("accounts for rounding in identities and skips ambiguous headers", function () {
    assert.lengthOf(
      run("mse-root", [
        ["MSE", "RMSE"],
        ["0.12", "0.35"],
        ["4.00", "1.50"],
      ]).findings,
      1,
    );
    assert.lengthOf(
      run("f1-score", [
        ["Precision", "Recall", "F1"],
        ["0.80", "0.60", "0.69"],
        ["0.80", "0.60", "0.79"],
      ]).findings,
      1,
    );
    assert.equal(
      run("f1-score", [
        ["Precision", "Recall", "Macro-F1"],
        ["0.80", "0.60", "0.79"],
      ]).applicability,
      "skipped",
    );
    assert.lengthOf(
      run("binary-accuracy", [
        ["Sensitivity", "Specificity", "Accuracy"],
        ["80%", "92%", "93%"],
        ["80%", "92%", "96%"],
      ]).findings,
      1,
    );
  });

  it("finds fixed or proportional spreads without inferring SD", function () {
    const rows = Array.from({ length: 6 }, (_, i) => [
      String(i + 1) + " ± 0.10",
      String(i + 1) + " ± " + ((i + 1) * 0.05).toFixed(3),
    ]);
    assert.lengthOf(run("spread-pattern", [["A", "B"], ...rows]).findings, 2);
    assert.equal(
      run("spread-pattern", [["A", "B"], ...rows.slice(1)]).applicability,
      "skipped",
    );
  });

  it("replays the published 16-value prefix and rejects missing or sorted values", function () {
    const y =
      "64.8 64.6 63.0 61.6 54.5 60.5 60.9 58.2 62.0 65.4 74.3 64.0 64.5 62.6 51.5 62.8".split(
        " ",
      );
    const rng = (a: string[]) =>
      run("rng-match", [["Row", "Mean age"], ...a.map((v, i) => ["R" + i, v])]);
    const f = rng(y).findings;
    assert.lengthOf(f, 1);
    assert.include(f[0].message, "RandomState(42).normal");
    assert.include(f[0].message, "[96:112]");
    assert.isEmpty(rng(y.slice().sort()).findings);
    assert.equal(rng(y.slice(1)).applicability, "skipped");
    y[7] = "";
    assert.equal(rng(y).applicability, "skipped");
  });

  it("filters individual panel checks and ranks hard conflicts before hints", function () {
    const a = draft([
      ["Model", "Score", "Rate"],
      ["A", "9 ± -1", "3 (80%)"],
      ["B", "9 ± -1", "150%"],
    ]);
    a.sampleSize = 10;
    assert.isEmpty(checkTables([a], []));
    assert.deepEqual(
      checkTables([a], ["fraction"]).map((v) => v.kind),
      ["fraction", "fraction"],
    );
    assert.deepEqual(
      checkTables([a], ["repeat"]).map((v) => v.kind),
      ["repeat"],
    );
    const risks = collectRisks(
      [
        buildAuditReport(parseTableSelection(a), {
          enabledDetectorIds: ["invalid-percentages"],
        }),
      ],
      checkTables([a], ["repeat"]),
    );
    assert.deepEqual(
      risks.items.map((x) => x.priority),
      [0, 2],
    );
  });

  it("persists a preset, respects cancel and restores the recommended set", function () {
    const old = new Set(getEnabledChecks());
    const doc =
      Zotero.getMainWindow().document.implementation.createHTMLDocument(
        "Review",
      );
    const frame = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
    frame.id = "split-view";
    doc.body!.append(frame);
    const reader = {
      _iframeWindow: {
        document: {
          defaultView: doc.defaultView,
          body: doc.body,
          createElement: (name: string) =>
            doc.createElementNS("http://www.w3.org/1999/xhtml", name),
          getElementById: (id: string) => doc.getElementById(id),
        },
      },
    };
    const instance = review(reader);
    const click = (id: string) => {
      const button = instance.root.querySelector<HTMLButtonElement>(
        `[data-act="${id}"]`,
      );
      assert.isOk(button, id);
      button!.click();
    };
    try {
      click("checks");
      assert.lengthOf(
        instance.root.querySelectorAll("[data-check]"),
        CHECKS.length,
      );
      click("preset:none");
      click("cancelChecks");
      assert.sameMembers(getEnabledChecks(), [...old]);
      click("checks");
      click("preset:core");
      click("applyChecks");
      assert.sameMembers(
        getEnabledChecks(),
        CHECKS.filter((d) => d.priority === 0).map((d) => d.id),
      );
      click("checks");
      click("preset:none");
      instance.root
        .querySelector<HTMLInputElement>('[data-check="cross"]')!
        .click();
      assert.include(
        instance.root.querySelector("#checked-count")!.textContent!,
        "1 /",
      );
      click("applyChecks");
      assert.deepEqual(getEnabledChecks(), ["cross"]);
      click("checks");
      click("preset:recommended");
      click("applyChecks");
      assert.sameMembers(
        getEnabledChecks(),
        CHECKS.filter((d) => d.defaultEnabled).map((d) => d.id),
      );
    } finally {
      instance.close();
      saveEnabledChecks(old);
    }
  });
});
