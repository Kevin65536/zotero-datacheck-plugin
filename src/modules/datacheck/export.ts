import { FilePickerHelper } from "zotero-plugin-toolkit";
import { strToU8, zipSync } from "fflate";
export type Format = "csv" | "xlsx" | "md";
export function html(s: unknown) {
  return String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
export function col(n: number): string {
  return (
    (n >= 26 ? col(Math.floor(n / 26) - 1) : "") +
    String.fromCharCode(65 + (n % 26))
  );
}
function xml(text: string) {
  return strToU8(
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text,
  );
}
function xlsx(rows: string[][]) {
  const ns = "http://schemas.openxmlformats.org/",
    s = ns + "spreadsheetml/2006/main",
    o = ns + "officeDocument/2006/relationships",
    r = ns + "package/2006/relationships";
  const content =
    "application/vnd.openxmlformats-officedocument.spreadsheetml.";
  const data = rows
    .map(
      (row, i) =>
        '<row r="' +
        (i + 1) +
        '">' +
        row
          .map((value, j) => {
            const ref = col(j) + (i + 1);
            if (
              /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value) &&
              value.length <= 15
            )
              return '<c r="' + ref + '"><v>' + value + "</v></c>";
            return (
              '<c r="' +
              ref +
              '" t="inlineStr"><is><t xml:space="preserve">' +
              html(
                Array.from(value)
                  .filter((c) => c >= " " || "\t\n\r".includes(c))
                  .join(""),
              ) +
              "</t></is></c>"
            );
          })
          .join("") +
        "</row>",
    )
    .join("");
  return zipSync({
    "[Content_Types].xml": xml(
      '<Types xmlns="' +
        ns +
        'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
        content +
        'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' +
        content +
        'worksheet+xml"/></Types>',
    ),
    "_rels/.rels": xml(
      '<Relationships xmlns="' +
        r +
        '"><Relationship Id="rId1" Type="' +
        o +
        '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    "xl/workbook.xml": xml(
      '<workbook xmlns="' +
        s +
        '" xmlns:r="' +
        o +
        '"><sheets><sheet name="DataCheck" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": xml(
      '<Relationships xmlns="' +
        r +
        '"><Relationship Id="rId1" Type="' +
        o +
        '/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    ),
    "xl/worksheets/sheet1.xml": xml(
      '<worksheet xmlns="' +
        s +
        '"><cols><col min="1" max="' +
        rows[0].length +
        '" width="22" customWidth="1"/></cols><sheetData>' +
        data +
        "</sheetData></worksheet>",
    ),
  });
}
export function encodeTable(rows: string[][], format: Format) {
  if (format === "xlsx") return xlsx(rows);
  if (format === "csv")
    return strToU8(
      "\uFEFF" +
        rows
          .map((row) =>
            row
              .map((x) => {
                const safe =
                  /^\s*[=+@-]/.test(x) && !/^[-+]?\d+(?:\.\d+)?$/.test(x)
                    ? "'" + x
                    : x;
                return '"' + safe.replaceAll('"', '""') + '"';
              })
              .join(","),
          )
          .join("\r\n"),
    );
  const lines = rows.map(
    (row) =>
      "| " +
      row
        .map((x) =>
          html(x)
            .replaceAll("\\", "\\\\")
            .replaceAll("|", "\\|")
            .replace(/\r?\n/g, "<br>"),
        )
        .join(" | ") +
      " |",
  );
  lines.splice(1, 0, "| " + "--- | ".repeat(rows[0].length));
  return strToU8(lines.join("\n"));
}
export async function exportGrid(
  rows: string[][],
  format: Format,
  page: number,
) {
  const path = await new FilePickerHelper(
    "DataCheck",
    "save",
    [[format.toUpperCase(), "*." + format]],
    "DataCheck-p" + page + "." + format,
    Zotero.getMainWindow(),
  ).open();
  if (!path) return false;
  await IOUtils.write(path, encodeTable(rows, format));
  return true;
}
