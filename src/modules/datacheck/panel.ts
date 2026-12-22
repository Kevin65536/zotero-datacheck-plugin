import { getString } from "../../utils/locale";
import { Pickers, picker } from "./picker";
import { collectRisks, riskSummary } from "./risk";
import { CHECKS, priorityOf } from "./detectors";
import { charts, signalsMarkup, signalName, jump } from "./charts";
import { checkTables } from "./checks";
import { version } from "../../../package.json";
import {
  getEnabledAuditDetectorIds,
  getEnabledChecks,
  getEnabledSignals,
  saveEnabledChecks,
} from "../../utils/prefs";
import { buildAuditReport } from "./audit";
import { parseTableSelection, parseNumericValue } from "./parser";
import { scanActiveReaderForTables, type ScanOptions } from "./reader";
import { clearOverlays, drawSelection, focusRegion, viewer } from "./overlay";
import { col, html as h, exportGrid, type Format } from "./export";
import { styles } from "./theme";
import type {
  TableSelectionDraft as Draft,
  ReaderTableScanResult as Result,
} from "./types";

const sessions = new Map<any, Review>();
const tr = (cn: string, en: string) =>
  Zotero.locale.startsWith("zh") ? cn : en;
const btn = (id: string, text: string, cls = "", hint = "") =>
  `<button data-act="${id}" class="${cls}" title="${h(hint || text)}">${h(text)}</button>`;
const pill = (text: string, cls = "") =>
  `<span class="ticket ${cls}">${h(text)}</span>`;
const stat = (title: string, n: number) =>
  `<div class="stat"><small>${title}</small><b>${n}</b></div>`;
const label = (d: Draft, index: number) =>
  d.caption || tr("表格 ", "Table ") + (index + 1);
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const count = (d: Draft) => parseTableSelection(d).numericCellCount;
const pct = (x: number) => Math.round(x * 100) + "%";
const logo = `<svg width="30" height="30" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="#175fc9"/><path d="M7 22V15M13 22V9M19 17V12" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="m17 22 3 3 6-7" stroke="#75f5d2" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export function closeReviews() {
  for (const s of sessions.values()) s.close();
}
export function review(reader: any) {
  let s = sessions.get(reader);
  if (!s) {
    s = new Review(reader);
    sessions.set(reader, s);
  }
  return s;
}
class Review {
  private pickers: Pickers;
  private configuring = false;
  private reports = new WeakMap<
    Draft,
    { key: string; report: ReturnType<typeof buildAuditReport> }
  >();
  private reportFor(
    d: Draft,
    enabledDetectorIds = getEnabledAuditDetectorIds(),
  ) {
    const key = enabledDetectorIds.join(",");
    const cached = this.reports.get(d);
    if (cached?.key === key) return cached.report;
    const report = buildAuditReport(parseTableSelection(d), {
      enabledDetectorIds,
    });
    this.reports.set(d, { key, report });
    return report;
  }

  host: HTMLElement;
  root: ShadowRoot;
  frame: HTMLElement;
  original: string;
  wide = false;
  metric = -1;
  job = 0;
  result?: Result;
  history: Draft[] = [];
  tab = "list";
  at = 0;
  row = 0;
  column = 0;
  progress = "";
  message = "";
  edited = false;
  reader: any;
  constructor(reader: any) {
    this.reader = reader;
    const doc = reader._iframeWindow.document as Document;
    this.host = doc.createElement("div");
    this.host.id = "datacheck-review";
    this.frame = doc.getElementById("split-view") as HTMLElement;
    this.original = this.frame.style.marginRight;
    this.host.style.cssText =
      "position:fixed;right:0;bottom:0;z-index:999;display:block;text-align:left;";
    this.root = this.host.attachShadow({ mode: "open" });
    this.pickers = new Pickers(this.root, (id, value) => {
      const d = this.current;
      if (!d) return;
      if (id === "jump") {
        if (value !== this.at) this.open(value, this.tab);
        return;
      }
      if (id === "metric") this.metric = value;
      else if (value !== (d.headerRows ?? 0)) {
        this.record();
        d.headerRows = value;
        this.changed();
      } else return;
      this.paint();
    });
    doc.body!.appendChild(this.host);
    this.resize();
    doc.defaultView?.addEventListener("resize", this.resize);
    doc.defaultView?.addEventListener("pagehide", this.close, { once: true });
    this.root.addEventListener("click", (e: Event) => {
      const target = (e.target as Element).closest(
        "[data-act]",
      ) as HTMLElement | null;
      if (target)
        void this.action(target.dataset.act!).catch((e) =>
          this.notify(String(e)),
        );
    });
    this.root.addEventListener("keydown", (e: Event) => {
      e.stopPropagation();
      if (this.configuring && (e as KeyboardEvent).key === "Escape")
        void this.action("cancelChecks");
    });
    this.root.addEventListener("focusin", (e: Event) => {
      const input = e.target as HTMLInputElement;
      if (!input.dataset.cell) return;
      [this.row, this.column] = input.dataset.cell.split(",").map(Number);
      this.root.querySelector(".focus")?.classList.remove("focus");
      input.parentElement?.classList.add("focus");
      const addr = this.root.querySelector(".addr");
      if (addr) addr.textContent = col(this.column) + (this.row + 1);
    });
    this.root.addEventListener("change", (e: Event) => {
      const target = e.target as HTMLInputElement,
        d = this.current;
      if (target.dataset.check) {
        this.updateCheckCount();
        return;
      }
      if (!d) return;
      if (target.dataset.cell) {
        const [r, c] = target.dataset.cell.split(",").map(Number);
        this.record();
        d.structuredRows![r][c] = target.value;
        this.changed();
      }
    });
    this.paint();
  }
  resize = () => {
    this.pickers.hide();
    const w = this.host.ownerDocument!.defaultView?.innerWidth ?? 1024;
    const width = Math.min(
      w,
      Math.max(
        340,
        Math.min(this.wide ? 850 : 455, w * (this.wide ? 0.72 : 0.39)),
      ),
    );
    this.host.style.width = width + "px";
    this.host.style.top =
      Math.max(0, this.frame.getBoundingClientRect().top) + "px";
    this.frame.style.marginRight = (w - width > 310 ? width : 0) + "px";
  };
  close = () => {
    this.pickers.hide();
    this.job++;
    this.host.ownerDocument?.defaultView?.removeEventListener(
      "resize",
      this.resize,
    );
    this.host.ownerDocument?.defaultView?.removeEventListener(
      "pagehide",
      this.close,
    );
    this.frame.style.marginRight = this.original;
    this.host.remove();
    sessions.delete(this.reader);
    clearOverlays();
  };
  get current() {
    return this.result?.tableDrafts[this.at];
  }
  get drafts() {
    return this.result?.tableDrafts ?? [];
  }
  get path() {
    return PathUtils.join(
      PathUtils.profileDir,
      "datacheck-reviews",
      String(this.reader.itemID) + ".json",
    );
  }
  notify(msg: string) {
    this.message = msg;
    const box = this.root.querySelector<HTMLElement>(".msg");
    if (box) {
      box.hidden = !msg;
      box.textContent = msg;
    }
  }
  changed() {
    this.edited = true;
    const d = this.current;
    if (d?.structuredRows) {
      this.reports.delete(d);
      d.selectedText = d.structuredRows.map((row) => row.join("\t")).join("\n");
      d.selectedTextLength = d.selectedText.length;
    }
    this.notify(
      tr(
        "修改仅在本次会话中，点击保存可供下次打开。",
        "Edits are in memory. Save to reopen later.",
      ),
    );
  }
  record() {
    if (this.current) this.history.push(copy(this.current));
    if (this.history.length > 20) this.history.shift();
  }
  async scan(options: ScanOptions = {}) {
    if (!options.box && this.edited && !this.discard()) return;
    const job = ++this.job;
    this.progress = tr("正在读取 PDF…", "Reading PDF…");
    this.message = "";
    this.paint();
    try {
      const res = await scanActiveReaderForTables(this.reader, {
        ...options,
        cancel: () => job !== this.job,
        progress: (i, n) => {
          this.progress = tr("正在扫描 ", "Scanning ") + i + " / " + n;
          const el = this.root.querySelector("progress");
          if (el) {
            el.max = n;
            el.value = i;
            this.root.querySelector(".status")!.textContent = this.progress;
          }
        },
      });
      if (job !== this.job) return;
      if (res) {
        if (options.box && this.result && this.drafts.length) {
          if (res.tableDrafts.length) {
            this.result.tableDrafts.push(...res.tableDrafts);
            this.at = this.drafts.length - 1;
            this.tab = "grid";
            this.edited = true;
          } else
            this.message = tr(
              "该区域未重建出表格，请框入表头和至少两行数据。",
              "No grid. Include a header and two rows.",
            );
        } else {
          this.result = res;
          this.at = 0;
          this.tab = options.box && this.current ? "grid" : "list";
          this.edited = false;
        }
        this.history = [];
        this.column = this.row = 0;
      } else this.message = tr("请先打开 PDF", "Open a PDF first");
    } catch (e) {
      this.message = String(e);
    } finally {
      if (job === this.job) {
        this.progress = "";
        this.paint();
      }
    }
  }
  open(i: number, tab = "grid") {
    if (this.at !== i) this.history = [];
    this.metric = -1;
    this.at = i;
    this.tab = tab;
    this.row = this.column = 0;
    const d = this.current;
    if (d) focusRegion(this.reader, d.pageNumber!, d.region);
    this.paint();
  }
  discard() {
    return Zotero.getMainWindow().confirm(
      tr("放弃未保存的表格修改？", "Discard unsaved edits?"),
    );
  }
  async action(act: string): Promise<void> {
    const [key, arg] = act.split(":");
    const d = this.current,
      rows = d?.structuredRows;
    const r = this.row,
      c = this.column;
    this.notify("");
    if (this.progress && !["cancel", "close", "wide"].includes(key)) return;
    if (key === "close") {
      if (this.edited && !this.discard()) return;
      this.close();
      return;
    }
    if (key === "wide") {
      this.wide = !this.wide;
      this.resize();
      return;
    }
    if (key === "checks") {
      this.configuring = true;
      this.paint();
      this.root
        .querySelector<HTMLButtonElement>('[data-act="preset:recommended"]')
        ?.focus();
      return;
    }
    if (key === "preset") {
      for (const input of this.root.querySelectorAll<HTMLInputElement>(
        "input[data-check]",
      )) {
        const def = CHECKS.find((v) => v.id === input.dataset.check)!;
        input.checked =
          arg === "all" ||
          (arg === "core" && def.priority === 0) ||
          (arg === "recommended" && def.defaultEnabled);
      }
      this.updateCheckCount();
      return;
    }
    if (key === "applyChecks" || key === "cancelChecks") {
      if (key === "applyChecks") {
        if (
          this.root.querySelectorAll("input[data-check]").length !==
          CHECKS.length
        ) {
          this.notify(
            tr(
              "检查项未完整加载，设置未更改。",
              "Incomplete check list. Settings unchanged.",
            ),
          );
          return;
        }
        const ids = new Set<string>();
        for (const input of this.root.querySelectorAll<HTMLInputElement>(
          "input[data-check]:checked",
        ))
          ids.add(input.dataset.check!);
        saveEnabledChecks(ids);
        this.notify(
          tr("已保存默认检查项，已启用 ", "Default checks saved. Enabled ") +
            ids.size +
            " / " +
            CHECKS.length,
        );
      }
      this.configuring = false;
      this.paint();
      this.root
        .querySelector<HTMLButtonElement>('[data-act="checks"]')
        ?.focus();
      return;
    }
    if (key === "cancel") {
      this.job++;
      this.progress = "";
      this.paint();
      return;
    }
    if (
      ["load"].includes(key) &&
      this.edited &&
      !Zotero.getMainWindow().confirm(
        tr("放弃未保存的表格修改？", "Discard unsaved edits?"),
      )
    )
      return;
    if (key === "all" || key === "page")
      return this.scan(
        key === "all" ? {} : { page: viewer(this.reader).currentPageNumber },
      );
    if (key === "draw") {
      const ok = drawSelection(
        this.reader,
        (page, box) => void this.scan({ page, box }),
      );
      if (!ok) this.notify(tr("请先打开 PDF", "Open a PDF first"));
      return;
    }
    if (key === "tab") {
      this.tab = arg;
      this.paint();
      return;
    }
    if (key === "detail") {
      this.open(Number(arg), "audit");
      return;
    }
    if (key === "go") {
      this.open(Number(arg));
      return;
    }
    if (key === "pageAt") {
      focusRegion(this.reader, Number(arg));
      return;
    }
    if (key === "save" && this.result) {
      await IOUtils.makeDirectory(PathUtils.parent(this.path)!, {
        ignoreExisting: true,
      });
      await IOUtils.writeUTF8(this.path, JSON.stringify(this.result), {
        tmpPath: this.path + ".tmp",
      });
      this.edited = false;
      this.notify(
        tr("已保存到本机 Zotero 配置。", "Saved to the local Zotero profile."),
      );
      return;
    }
    if (key === "load") {
      if (!(await IOUtils.exists(this.path))) {
        this.notify(
          tr("这篇文献没有本地记录。", "No local review for this paper."),
        );
        return;
      }
      const saved = JSON.parse(await IOUtils.readUTF8(this.path)) as Result;
      if (
        saved.attachmentKey !==
        (await Zotero.Items.getAsync(this.reader.itemID)).key
      )
        throw Error("Attachment mismatch");
      this.result = saved;
      this.at = 0;
      this.tab = "list";
      this.edited = false;
      this.history = [];
      this.paint();
      this.notify(
        tr(
          "已打开本地记录，请确认原 PDF 未变更。",
          "Loaded local review. Verify that the PDF is unchanged.",
        ),
      );
      return;
    }
    if (!d || !rows) return;
    if (key === "sample") {
      const raw = (this.root.querySelector("#denom") as HTMLInputElement).value;
      if (raw && (!Number.isSafeInteger(Number(raw)) || Number(raw) < 1))
        return this.notify(tr("样本量应为正整数", "Use a positive integer"));
      this.record();
      d.sampleSize = raw ? Number(raw) : undefined;
      this.changed();
      this.paint();
      return;
    }
    if (key === "note") return this.saveNote(d);
    if (key === "cell") {
      const [t, ri, ci] = arg.split(",").map(Number);
      if (!this.drafts[t]?.structuredRows?.[ri]) return;
      this.open(t);
      this.row = ri;
      this.column = ci;
      const cell = this.root.querySelector(
        'input[data-cell="' + ri + "," + ci + '"]',
      ) as HTMLInputElement | null;
      cell?.focus();
      cell?.scrollIntoView({ block: "nearest", inline: "center" });
      return this.action("locate");
    }
    if (key === "locate") {
      focusRegion(
        this.reader,
        d.pageNumber!,
        d.cellBoxes?.[r]?.[c] ?? d.region,
      );
      return;
    }
    if (key === "export") {
      if (await exportGrid(rows, arg as Format, d.pageNumber!))
        this.notify(tr("已导出当前表格", "Table exported"));
      return;
    }
    if (key === "undo") {
      const old = this.history.pop();
      if (old) this.drafts[this.at] = old;
      else return;
    } else if (key === "delete" && rows.length > 2) {
      this.record();
      rows.splice(r, 1);
      d.bold?.splice(r, 1);
      d.cellBoxes?.splice(r, 1);
      if (r < (d.headerRows ?? 0)) d.headerRows!--;
    } else if (
      key === "merge" &&
      c + 1 < rows[0].length &&
      rows[0].length > 2
    ) {
      this.record();
      rows.forEach((row, j) => {
        row.splice(
          c,
          2,
          row
            .slice(c, c + 2)
            .filter(Boolean)
            .join(" "),
        );
        const boxes = d.cellBoxes?.[j],
          a = boxes?.[c],
          b = boxes?.[c + 1];
        boxes?.splice(
          c,
          2,
          a && b
            ? [
                Math.min(a[0], b[0]),
                Math.min(a[1], b[1]),
                Math.max(a[2], b[2]),
                Math.max(a[3], b[3]),
              ]
            : (a ?? b ?? null),
        );
        d.bold?.[j].splice(c, 2, !!(d.bold[j][c] || d.bold[j][c + 1]));
      });
    } else if (key === "split") {
      this.record();
      rows.forEach((row, j) => {
        const [a, ...rest] = row[c].split(/\s+/);
        row.splice(c, 1, a, rest.join(" "));
        d.cellBoxes?.[j].splice(c + 1, 0, d.cellBoxes[j][c] ?? null);
        d.bold?.[j].splice(c + 1, 0, false);
      });
    } else {
      this.notify(
        tr(
          "选择可合并的相邻列，或保留至少两行两列。",
          "Select adjacent columns and retain at least two rows and columns.",
        ),
      );
      return;
    }
    this.row = this.column = 0;
    this.changed();
    this.paint();
  }
  updateCheckCount() {
    const counter = this.root.querySelector("#checked-count");
    if (counter)
      counter.textContent =
        this.root.querySelectorAll("input[data-check]:checked").length +
        " / " +
        CHECKS.length;
  }
  checkOptions() {
    const enabled = new Set(getEnabledChecks());
    const groups = [
      [
        tr("优先核对", "Priority"),
        tr(
          "核对取值范围、分母和明确标注的合计。",
          "Verify ranges, denominators and explicit totals.",
        ),
      ],
      [
        tr("条件核对", "Context"),
        tr(
          "确认各行使用相同定义和汇总方式。序列匹配也可能来自已披露的模拟。",
          "Check definitions and aggregation. Simulations can legitimately match a sequence.",
        ),
      ],
      [
        tr("辅助线索", "Exploratory"),
        tr(
          "小样本、舍入或共用基线都可能触发提示。",
          "Small samples, rounding or shared baselines can trigger these signals.",
        ),
      ],
    ];
    return `<style>${styles}</style><section class="app">
    <header><b class="grow">${tr("默认检查项", "Default checks")}</b><span class="ticket" id="checked-count" aria-live="polite">${enabled.size} / ${CHECKS.length}</span></header>
    <div class="actions">${btn("preset:recommended", tr("恢复推荐", "Recommended"))}${btn("preset:core", tr("仅 P0", "P0 only"))}${btn("preset:all", tr("全选", "All"))}${btn("preset:none", tr("清空", "None"))}</div>
    <main class="check-options"><p class="sub">${tr("保存后对当前结果和后续文献生效。标有「面板」的项目不用于文本选区快速报告。", "Applies to this review and future papers. Panel checks are excluded from quick text reports.")}</p>
    ${groups
      .map(
        ([title, desc], p) =>
          `<section class="card"><div class="line"><h3>P${p} · ${title}</h3></div><p class="sub">${desc}</p>${CHECKS.filter(
            (d) => d.priority === p,
          )
            .map(
              (d) =>
                `<label class="check-option"><input type="checkbox" data-check="${d.id}" ${enabled.has(d.id) ? "checked" : ""}><span>${h(getString(d.titleL10nId))}</span>${d.panelOnly ? `<small>${tr("面板", "Panel")}</small>` : ""}</label>`,
            )
            .join("")}</section>`,
      )
      .join("")}
    </main><div class="msg" hidden></div><footer class="check-actions">${btn("cancelChecks", tr("取消", "Cancel"))}${btn("applyChecks", tr("保存为默认", "Save defaults"), "primary")}</footer></section>`;
  }
  private renderPanel(markup: string) {
    // Privileged Zotero documents can strip form controls from innerHTML.
    // Parse the escaped markup as an inert document before adopting it.
    const Parser =
      this.host.ownerDocument?.defaultView?.DOMParser ??
      Zotero.getMainWindow().DOMParser;
    const parsed: Document = new Parser().parseFromString(markup, "text/html");
    this.root.replaceChildren(
      ...Array.from(parsed.head!.children),
      ...Array.from(parsed.body!.children),
    );
  }
  paint() {
    this.pickers.hide();
    if (this.configuring) {
      this.renderPanel(this.checkOptions());
      return;
    }
    const t = this.tab,
      d = this.current;
    this.renderPanel(`<style>${styles}</style><section class="app">
 <header>${logo}<b>DataCheck</b><span class="micro">v${version}</span><span class="grow"></span>${this.progress ? "" : btn("checks", tr("检查项", "Checks"))}${btn("wide", this.wide ? "↙" : "↗", "icon", tr("调整面板宽度", "Resize"))}${btn("close", "×", "icon", tr("关闭", "Close"))}</header>
 <div class="actions">${this.progress ? `<span class="status">${this.progress}</span><progress class="grow"></progress>${btn("cancel", tr("取消", "Cancel"))}` : btn("all", tr("扫描全文", "Scan PDF"), "primary") + btn("page", tr("当前页", "Page")) + btn("draw", tr("框选表格", "Draw region"))}</div>
 <nav>${[
   ["list", tr("概览", "Overview")],
   ["grid", tr("表格校对", "Edit")],
   ["plots", tr("图表", "Charts")],
   ["audit", tr("统计复核", "Review")],
 ]
   .filter((_, i) => !i || d)
   .map(([key, label]) => btn("tab:" + key, label, t === key ? "active" : ""))
   .join("")}</nav>
 <div class="msg" ${this.message ? "" : "hidden"}>${h(this.message)}</div>
 <main ${this.progress ? "inert" : ""}>${t === "list" || !d ? this.overview() : this.picker(d) + (t === "grid" ? this.editor(d) : t === "plots" ? charts(d, parseTableSelection(d), this.at, this.metric, this.reportFor(d)) : this.audit(d))}</main>
 <footer>${btn("load", tr("打开记录", "Load"))}${d ? btn("save", tr("保存", "Save")) : ""}<span class="grow"></span>${d ? ["CSV", "XLSX", "MD"].map((f) => btn("export:" + f.toLowerCase(), f, "", tr("导出当前表格", "Export this table"))).join("") : ""}</footer></section>`);
  }
  overview() {
    const r = this.result,
      ds = this.drafts;
    const diag = r?.diagnostics.length
      ? `<details class="card"><summary>${tr("提取提示", "Extraction notes")} · ${r.diagnostics.length}</summary>${r.diagnostics.map((s) => `<p>${h(s)}</p>`).join("")}</details>`
      : "";
    if (!r || !ds.length)
      return `<div class="card empty">${logo}<h3>${this.progress ? tr("正在分析页面", "Reading pages") : r ? tr("没有找到数值表格", "No numeric tables found") : tr("在原文旁校对数据", "Review tables beside your PDF")}</h3><p>${tr("可直接框选含表头的区域。纯图片表格没有可提取的文本。", "Draw around a table including its header. Image-only tables have no selectable text.")}</p></div>${diag}`;
    const values = ds.map(count);
    const enabled = getEnabledChecks();
    const auditIds = getEnabledAuditDetectorIds(enabled);
    const risks = collectRisks(
      ds.map((d) => this.reportFor(d, auditIds)),
      checkTables(ds, getEnabledSignals(enabled)),
    );
    const rails = Array.from({ length: Math.min(80, r.pageCount) }, (_, i) =>
      r.pageCount === 1 ? ds[0].pageNumber! : i + 1,
    );
    const max = Math.max(...values, 1);
    return `${riskSummary(
      ds,
      risks,
      CHECKS.filter((d) => !enabled.includes(d.id)).map((d) =>
        getString(d.titleL10nId),
      ),
    )}<div class="stats">${stat(tr("扫描页数", "Pages"), r.pageCount)}${stat(tr("候选表格", "Tables"), ds.length)}${stat(
      tr("数值单元格", "Numeric cells"),
      values.reduce((a, b) => a + b, 0),
    )}</div>
 <div class="card"><div class="row"><h4>${tr("表格分布", "Table locations")}</h4><small class="end">${tr("点击页码定位", "Click to navigate")}</small></div>
 <div class="rail">${rails
   .map((p) => {
     const list = ds.filter((d) => d.pageNumber === p);
     return `<button data-act="pageAt:${p}" title="P.${p} · ${list.length}"><i style="height:${Math.min(100, list.length * 48)}%"></i></button>`;
   })
   .join("")}</div>
 <div class="row micro">P.${rails[0]}<span class="end">P.${rails.at(-1)}</span></div></div>
 <div class="line"><h4>${tr("逐表校对", "Review tables")}</h4><small>${tr("条长表示数值数量", "Bar shows numeric cells")}</small></div>
 ${ds
   .map(
     (
       d,
       i,
     ) => `<button class="tile" data-act="go:${i}"><div class="row">${pill("P." + d.pageNumber)}<span class="title grow">${h(label(d, i))}</span>${d.confidence === "high" ? pill(tr("结构清晰", "Structured"), "good") : pill(d.confidence === "manual" ? tr("框选", "Manual") : tr("待校对", "Check"), "warn")}</div>
 <div class="row sub" style="margin-top:8px">${risks.counts[i][0] + risks.counts[i][1] ? pill(tr("待复核 ", "Review ") + (risks.counts[i][0] + risks.counts[i][1]), "warn") : risks.counts[i][2] ? pill(tr("线索 ", "Hints ") + risks.counts[i][2]) : ""}${d.structuredRows?.length} × ${d.structuredRows?.[0].length} <span class="end">${values[i]} ${tr("个数值", "numbers")} ›</span></div><div class="track"><i style="width:${pct(values[i] / max)}"></i></div></button>`,
   )
   .join("")}${diag}`;
  }
  picker(d: Draft) {
    return `<div class="line">${picker(
      "jump",
      tr("切换表格", "Switch table"),
      this.drafts.map((a, i) => ({
        value: i,
        text: "P." + a.pageNumber + " · " + label(a, i),
      })),
      this.drafts.indexOf(d),
    )}${btn("locate", tr("定位原文", "Locate"))}</div>`;
  }
  editor(d: Draft) {
    const rows = d.structuredRows!,
      n = d.headerRows ?? 0;
    const width = rows[0].map((_, i) =>
      Math.min(270, Math.max(78, ...rows.map((r) => r[i].length * 8 + 22))),
    );
    return `<div class="card"><div class="line"><h3>${tr("重建预览", "Reconstructed grid")}</h3>${pill(rows.length + " × " + rows[0].length)}</div>
 <div class="sub">${tr("单击单元格编辑。选中后可定位原文或调整整列。", "Select a cell to edit, locate or reshape its column.")}</div>
 <div class="tools">${tr("表头行", "Headers")}${picker(
   "heads",
   tr("表头行", "Headers"),
   rows.slice(0, 6).map((_, i) => ({ value: i, text: String(i) })),
   n,
 )}
 ${btn("merge", tr("向右合并", "Merge →"))}${btn("split", tr("按空格拆列", "Split spaces"))}${btn("delete", tr("删行", "Drop row"))}${btn("undo", "↶", "", tr("撤销", "Undo"))}</div>
 <div class="sheet"><table><thead><tr><th class="addr">${col(this.column)}${this.row + 1}</th>${rows[0].map((_, i) => `<th>${col(i)}</th>`).join("")}</tr></thead><tbody>${rows.map((row, j) => `<tr><th>${j + 1}</th>${row.map((s, i) => `<td class="${j < n ? "head" : ""} ${j === this.row && i === this.column ? "focus" : ""}"><input value="${h(s)}" data-cell="${j},${i}" aria-label="${col(i)}${j + 1}" style="width:${width[i]}px;font-weight:${d.bold?.[j]?.[i] ? 700 : 400};color:${j >= n && parseNumericValue(s) ? "var(--blue)" : "inherit"}"></td>`).join("")}</tr>`).join("")}</tbody></table></div>
 <div class="row" style="margin-top:10px"><small>${tr("蓝色为可解析数值", "Blue = numeric")}</small><span class="end"></span>${btn("tab:audit", tr("复核数据 →", "Review →"), "primary")}</div></div>`;
  }
  audit(d: Draft) {
    const report = this.reportFor(d);
    const ds = this.drafts,
      signals = checkTables(ds, getEnabledSignals())
        .sort((a, b) => priorityOf(a.kind) - priorityOf(b.kind))
        .filter((s) => s.refs.some(([t]) => t === this.at));
    const active = report.detectorResults.filter(
      (r) => r.applicability === "applied",
    );
    const details = report.detectorResults
      .slice()
      .sort(
        (a, b) =>
          Number(!!b.findings.length) - Number(!!a.findings.length) ||
          priorityOf(a.detectorId) - priorityOf(b.detectorId) ||
          b.findings.length - a.findings.length,
      )
      .map(
        (v) =>
          `<details class="card" ${v.findings.length ? "open" : ""}><summary>${h(v.summary)}</summary>${v.findings
            .map((f) => {
              const r = f.rowIndices?.[0],
                c = f.columnIndices?.[0];
              return `<p>${h(f.message)}</p>${r !== undefined && c !== undefined ? jump(ds, [this.at, r, c]) : ""}`;
            })
            .join("")}</details>`,
      )
      .join("");
    return `<div class="stats">${stat(tr("适用单表项", "Applied table checks"), active.length)}${stat(tr("常规提示", "Signals"), report.findingCount)}${stat(tr("一致性提示", "Consistency"), signals.length)}</div>
 <article class="card"><div class="line"><h3>${tr("一致性复核", "Consistency")}</h3>${btn("note", tr("写入笔记", "Save note"))}</div>
 <p class="sub">${tr("重复值可能来自共同基线。同名指标可能使用不同数据集，需核对实验条件。", "Shared baselines may repeat. Check datasets and conditions before comparing matching labels.")}</p>
 <div class="tools"><label for="denom">${tr("本表样本量", "Denominator")}</label><input id="denom" type="number" min="1" step="1" value="${d.sampleSize ?? ""}" placeholder="n" style="border:1px solid var(--line);border-radius:5px;background:var(--bg);padding:5px;width:76px">${btn("sample", tr("应用", "Apply"))}</div>
 <small>${tr("仅用于分母相同的计数百分比。未填写时仅使用列名中明确的 n。", "Use only for proportions sharing one denominator. Otherwise only explicit column n is used.")}</small>
 ${signalsMarkup(ds, signals) || `<p>${tr("暂无可报告的匹配差异。", "No matching differences to report.")}</p>`}</article>
 <div class="line"><h4>${tr("单表检测", "Table checks")}</h4>${pill(tr("跳过 ", "Skipped ") + (report.detectorResults.length - active.length))}</div>
 <p class="sub" style="margin-bottom:9px">${tr("限于已解析的数值。复合值、百分比与常见有界指标不参与数字分布检验。", "Digit tests exclude compound estimates, percentages and recognized bounded metrics.")}</p>${details}`;
  }
  async saveNote(d: Draft) {
    const attachment = await Zotero.Items.getAsync(this.reader.itemID);
    if (
      !attachment ||
      !Zotero.getMainWindow().confirm(
        tr(
          "将当前表格的复核摘要保存为新的 Zotero 笔记？",
          "Create a new Zotero note for this table?",
        ),
      )
    )
      return;
    const note = new Zotero.Item("note");
    note.libraryID = attachment.libraryID;
    if (attachment.parentID) note.parentID = attachment.parentID;
    const report = this.reportFor(d);
    const signals = checkTables(this.drafts, getEnabledSignals()).filter((s) =>
      s.refs.some(([t]) => t === this.at),
    );
    const lines = signals.map(
      (s) =>
        signalName(s.kind) +
        " · " +
        s.evidence +
        " (" +
        s.refs
          .map(
            ([t, r, c]) =>
              "P." + this.drafts[t].pageNumber + " " + col(c) + (r + 1),
          )
          .join(", ") +
        ")",
    );
    lines.push(
      ...report.detectorResults.flatMap((r) =>
        r.findings.map((f) => f.message),
      ),
    );
    note.setNote(
      `<h2>DataCheck · ${h(label(d, this.at))} · P.${d.pageNumber}</h2><p>${h(d.itemTitle)}</p><p>${h(report.summary)}</p><p>${tr("仅供复核，需与原文和实验条件核对。", "Screening only. Check the source and conditions.")}</p><ul>${lines.map((s) => "<li>" + h(s) + "</li>").join("")}</ul>`,
    );
    await note.saveTx();
    this.notify(tr("已新建复核笔记", "Review note created"));
  }
}
