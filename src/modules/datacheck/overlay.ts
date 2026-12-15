import type { Box } from "./types";
import { getString } from "../../utils/locale";

export function viewer(reader: any) {
  return (reader?._iframeWindow?.wrappedJSObject ?? reader?._iframeWindow)
    ?.PDFViewerApplication?.pdfViewer;
}
const cleaners = new Set<() => void>();
export function clearOverlays() {
  for (const stop of cleaners) stop();
}
export function drawSelection(
  reader: any,
  done: (page: number, box: Box) => void,
) {
  clearOverlays();
  const v = viewer(reader),
    page = v?.currentPageNumber;
  const div = v?.getPageView(page - 1)?.div as HTMLElement;
  if (!div) return false;
  const doc = div.ownerDocument!,
    layer = doc.createElement("div"),
    rect = doc.createElement("div"),
    tip = doc.createElement("button");
  layer.className = "dc-select";
  layer.style.cssText =
    "position:absolute;inset:0;z-index:1000;background:#1559ac16;cursor:crosshair;touch-action:none;user-select:none";
  rect.style.cssText =
    "position:absolute;background:#2381ff25;border:2px solid #2379e8;pointer-events:none;display:none";
  tip.textContent = getString("draw-hint");
  tip.style.cssText =
    "position:sticky;top:6px;left:12px;padding:7px 13px;border:0;border-radius:14px;background:#164987;color:white;cursor:pointer;font:13px system-ui";
  layer.append(rect, tip);
  div.append(layer);
  let start: number[] = [];
  function close() {
    doc.removeEventListener("keydown", key, true);
    layer.remove();
    cleaners.delete(close);
  }
  function key(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    }
  }
  cleaners.add(close);
  doc.addEventListener("keydown", key, true);
  const point = (e: PointerEvent) => {
    const b = layer.getBoundingClientRect();
    return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height].map(
      (x) => Math.min(1, Math.max(0, x)),
    );
  };
  const box = (e: PointerEvent): Box => {
    const [x, y] = point(e);
    return [
      Math.min(start[0], x),
      Math.min(start[1], y),
      Math.max(start[0], x),
      Math.max(start[1], y),
    ];
  };
  tip.addEventListener("click", close);
  layer.addEventListener("pointerdown", (event) => {
    const e = event as PointerEvent;
    if (e.target === tip || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    start = point(e);
    layer.setPointerCapture(e.pointerId);
  });
  layer.addEventListener("pointermove", (event) => {
    const e = event as PointerEvent;
    if (!start.length) return;
    const [l, t, r, b] = box(e);
    Object.assign(rect.style, {
      display: "block",
      left: l * 100 + "%",
      top: t * 100 + "%",
      width: (r - l) * 100 + "%",
      height: (b - t) * 100 + "%",
    });
  });
  layer.addEventListener("pointercancel", close);
  layer.addEventListener("pointerup", (event) => {
    const e = event as PointerEvent;
    if (!start.length) return;
    e.stopPropagation();
    const area = box(e);
    close();
    if (area[2] - area[0] > 0.015 && area[3] - area[1] > 0.01) done(page, area);
  });
  return true;
}

export function focusRegion(reader: any, page: number, region?: Box) {
  clearOverlays();
  const v = viewer(reader);
  if (!v) return;
  v.currentPageNumber = page;
  const div = v.getPageView(page - 1)?.div as HTMLElement;
  if (!div || !region) return;
  const [x, y, r, b] = region;
  const hit = div.ownerDocument!.createElement("div");
  hit.className = "dc-highlight";
  hit.style.cssText =
    "position:absolute;z-index:40;pointer-events:none;outline:2px solid #047dbe;box-shadow:0 0 0 4px #00bde830;border-radius:3px;background:#29b6eb25;left:" +
    x * 100 +
    "%;top:" +
    y * 100 +
    "%;width:" +
    (r - x) * 100 +
    "%;height:" +
    (b - y) * 100 +
    "%";
  div.append(hit);
  hit.scrollIntoView({ block: "center", inline: "nearest" });
  const close = () => {
    hit.remove();
    cleaners.delete(close);
  };
  cleaners.add(close);
  setTimeout(close, 4700);
}
