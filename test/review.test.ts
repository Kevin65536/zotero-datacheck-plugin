import { assert } from "chai";
import { buildAuditReport } from "../src/modules/datacheck/audit";
import { parseTableSelection } from "../src/modules/datacheck/parser";
import { collectRisks, riskSummary } from "../src/modules/datacheck/risk";
import { picker, Pickers } from "../src/modules/datacheck/picker";
import type { TableSelectionDraft } from "../src/modules/datacheck/types";

describe("Review panel", function () {
  it("combines risk sources, respects disabled detectors and keeps cell coordinates", function () {
    const d: TableSelectionDraft = {
      source: "reader-pdf-table-scan",
      attachmentID: 1,
      attachmentKey: "TEST",
      capturedAt: "",
      itemTitle: "Test",
      pageNumber: 4,
      headerRows: 1,
      structuredRows: [
        ["Arm", "Accuracy (%)"],
        ["a", "165%"],
      ],
      selectedText: "",
      selectedTextLength: 0,
    };
    const table = parseTableSelection(d);
    const risks = collectRisks(
      [buildAuditReport(table)],
      [
        {
          kind: "repeat",
          refs: [
            [0, 1, 1],
            [0, 2, 1],
          ],
          evidence: "<x>",
        },
      ],
    );
    assert.deepEqual(risks.counts, [[1, 0, 1]]);
    assert.deepEqual(risks.items[0].refs, [[0, 1, 1]]);
    const markup = riskSummary([d], risks, []);
    assert.include(markup, 'data-act="cell:0,1,1"');
    assert.include(markup, "&lt;x&gt;");
    assert.isEmpty(
      collectRisks([buildAuditReport(table, { enabledDetectorIds: [] })], [])
        .items,
    );
  });

  it("opens without replacing the panel and dismisses or selects a table", function () {
    const win = Zotero.getMainWindow(),
      doc = win.document.implementation.createHTMLDocument("Picker");
    const host = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
    doc.documentElement.append(host);
    try {
      const root = host.attachShadow({ mode: "open" });
      const markup = picker(
        "jump",
        "Tables",
        [
          { value: 0, text: "A" },
          { value: 1, text: "B" },
        ],
        0,
      );
      const parsed = new win.DOMParser().parseFromString(markup, "text/html");
      root.append(...Array.from(parsed.body.children));
      const changes: number[] = [];
      const menus = new Pickers(root, (_, i) => changes.push(i));
      const button = root.getElementById("jump") as HTMLButtonElement;
      const list = root.getElementById("jump-choices") as HTMLElement;
      assert.isNull(root.querySelector("select"));
      button.click();
      assert.isFalse(list.hidden);
      button.dispatchEvent(
        new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
      assert.isTrue(list.hidden);
      assert.isEmpty(changes);
      button.click();
      (list.querySelector('[data-choice="1"]') as HTMLButtonElement).click();
      assert.deepEqual(changes, [1]);
      assert.isTrue(list.hidden);
      assert.equal(button, root.getElementById("jump"));
      button.click();
      menus.hide();
      assert.equal(button.getAttribute("aria-expanded"), "false");
    } finally {
      host.remove();
    }
  });
});
