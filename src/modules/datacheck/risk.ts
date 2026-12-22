import { getString } from "../../utils/locale";
import {
  CHECKS,
  priorityOf,
  getAuditDetectorPreferenceDefinition,
} from "./detectors";
import { tr, jump, signalName } from "./charts";
import { html as h } from "./export";
import type { Signal, Ref } from "./checks";
import type { AuditReport, TableSelectionDraft as Draft } from "./types";

interface Finding {
  priority: 0 | 1 | 2;
  title: string;
  detail: string;
  tables: number[];
  refs: Ref[];
}
export function collectRisks(reports: AuditReport[], signals: Signal[]) {
  const items: Finding[] = [];
  for (const s of signals) {
    items.push({
      priority: priorityOf(s.kind),
      title: signalName(s.kind),
      detail: s.evidence,
      tables: [...new Set(s.refs.map((x) => x[0]))],
      refs: s.refs,
    });
  }
  reports.forEach((report, t) => {
    for (const detector of report.detectorResults) {
      const id = detector.detectorId,
        def = getAuditDetectorPreferenceDefinition(id);
      for (const f of detector.findings) {
        const rows = f.rowIndices ?? [],
          cols = f.columnIndices ?? [];
        const refs: Ref[] =
          rows.length === 1 && cols.length > 1
            ? cols.map((c) => [t, rows[0], c])
            : rows.map((r) => [t, r, cols[0] ?? 0]);
        if (!refs.length) for (const c of cols) refs.push([t, 0, c]);
        items.push({
          priority: priorityOf(id),
          title: def ? getString(def.titleL10nId) : id,
          detail: f.message.replaceAll("␟", " · "),
          tables: [t],
          refs,
        });
      }
    }
  });
  const counts = reports.map(() => [0, 0, 0]);
  items.forEach((item) =>
    item.tables.forEach((t) => counts[t][item.priority]++),
  );
  return { items: items.sort((a, b) => a.priority - b.priority), counts };
}
export function riskSummary(
  ds: Draft[],
  risks: ReturnType<typeof collectRisks>,
  disabled: string[],
) {
  const { items } = risks;
  const labels = [
    tr("优先核对", "Priority"),
    tr("条件核对", "Context"),
    tr("辅助线索", "Exploratory"),
  ];
  const levels = labels.map((_, i) => items.filter((v) => v.priority === i));
  const render = (v: Finding) => {
    const t = v.tables[0],
      d = ds[t];
    return `<div class="finding level${v.priority}"><div class="row"><b class="grow">${h(v.title)}</b><button class="ref" data-act="detail:${t}">P.${d.pageNumber} · ${h((d.caption || tr("表 ", "Table ") + (t + 1)).slice(0, 22))} ›</button></div><p>${h(v.detail)}</p>${
      v.refs.length
        ? `<div class="tools">${v.refs
            .slice(0, 10)
            .map((ref) => jump(ds, ref))
            .join("")}</div>`
        : ""
    }</div>`;
  };
  const alerts = [...levels[0], ...levels[1]];
  const top = alerts.length ? alerts : levels[2];
  return `<section class="card risks"><div class="line"><h3>${tr("风险概览", "Risk overview")}</h3><small>${tr("涉及表格", "Tables")} ${risks.counts.filter((row) => row.some(Boolean)).length} / ${ds.length}</small></div>
 <div class="levels">${levels.map((a, i) => `<div class="level${i}"><strong>${a.length}</strong>${labels[i]}</div>`).join("")}</div>
 <p class="sub">${tr("同一数据可能触发多条规则。重复组合可能来自共用基线。", "Rules can overlap. Repeated pairs may be shared baselines.")}</p>${disabled.length ? `<details class="sub"><summary>${tr("未启用的检测项", "Disabled tests")} · ${disabled.length}</summary>${h(disabled.join(" · "))}</details>` : ""}
 ${top.length ? top.slice(0, 3).map(render).join("") : `<p>${disabled.length === CHECKS.length ? tr("检查项已全部关闭。", "All checks are off.") : tr("已启用的规则未命中，请确认表格是否提取完整。", "No matches. Verify extraction completeness.")}</p>`}
 ${top.length > 3 ? `<details><summary>${tr("其余提示", "More signals")} · ${top.length - 3}</summary>${top.slice(3).map(render).join("")}</details>` : ""}
 ${alerts.length && levels[2].length ? `<details><summary>${labels[2]} · ${levels[2].length}</summary>${levels[2].map(render).join("")}</details>` : ""}</section>`;
}
