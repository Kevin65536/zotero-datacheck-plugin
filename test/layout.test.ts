import { assert } from "chai";
import { detectGrids } from "../src/modules/datacheck/layout";
import { parseNumericValue } from "../src/modules/datacheck/parser";
import type { Geometry } from "../src/modules/datacheck/geometry";

describe("DataCheck region detection", function () {
  const page: Geometry = {
    w: 500,
    h: 650,
    lines: [
      [245, 470, 81],
      [245, 470, 100],
      [245, 470, 155],
    ],
    words: [
      ["Table 7", 25, 79, 65, 90, 1],
      ["Outcomes", 70, 79, 190, 90, 0],
      ["Group", 250, 85, 281, 95, 0],
      ["Rate", 375, 85, 402, 95, 0],
      ["X", 250, 109, 261, 119, 0],
      ["64", 375, 109, 385, 119, 0],
      [".", 385, 109, 388, 119, 0],
      ["95", 388, 109, 399, 119, 0],
      ["±", 402, 109, 408, 119, 0],
      ["8.65", 411, 109, 430, 119, 1],
      ["Y", 250, 130, 261, 140, 0],
      ["32 (64%)", 375, 130, 425, 140, 0],
    ],
  };

  it("keeps a side caption outside the grid and joins split digits", function () {
    const [g] = detectGrids(page);
    assert.deepEqual(g.structuredRows, [
      ["Group", "Rate"],
      ["X", "64.95 ± 8.65"],
      ["Y", "32 (64%)"],
    ]);
    assert.isTrue(g.bold[1][1]);
    assert.equal(g.headerRows, 1);
  });

  it("accepts a manual region without a caption", function () {
    const p = { ...page, lines: [], words: page.words.slice(2) };
    assert.lengthOf(detectGrids(p), 0);
    assert.equal(
      detectGrids(p, [0.48, 0.12, 0.95, 0.24])[0].confidence,
      "manual",
    );
  });

  it("retains statistical qualifiers without guessing missing values", function () {
    assert.include(parseNumericValue("64 . 95 ± 8.65∗∗"), {
      value: 64.95,
      spread: 8.65,
      stars: 2,
    });
    assert.deepEqual(
      parseNumericValue("0.85 (0.79–0.91)")?.interval,
      [0.79, 0.91],
    );
    assert.include(parseNumericValue("32 (64%)"), {
      value: 32,
      percentage: 64,
    });
    assert.equal(parseNumericValue("p ≤ 0.001")?.comparator, "<=");
    for (const value of ["—", "n/a", "1,23", "x + y"])
      assert.isUndefined(parseNumericValue(value));
  });
});
