import { assert } from "chai";
import { config } from "../package.json";
import { getString } from "../src/utils/locale";

describe("startup", function () {
  it("should have plugin instance defined", function () {
    assert.isNotEmpty(Zotero[config.addonInstance]);
  });

  it("should not record startup errors", function () {
    assert.isUndefined(
      Zotero[config.addonInstance].data.startupError,
      Zotero[config.addonInstance].data.startupError,
    );
  });

  it("registers all DataCheck actions once in the Tools menu", function () {
    const doc = Zotero.getMainWindow().document;
    const items = doc.querySelectorAll(
      `#menu_ToolsPopup #${config.addonRef}-tools-menu menuitem`,
    );
    assert.deepEqual(
      Array.from(items, (item) => item.getAttribute("label")),
      [
        getString("contextmenu-analyze-label"),
        getString("contextmenu-analyze-pdf-label"),
        getString("scan-page"),
        getString("scan-box"),
      ],
    );
  });

  it("should resolve localized strings", function () {
    assert.notEqual(
      getString("selection-popup-analyze-label"),
      `${config.addonRef}-selection-popup-analyze-label`,
    );
    assert.notEqual(
      getString("report-dialog-close"),
      `${config.addonRef}-report-dialog-close`,
    );
  });
});
