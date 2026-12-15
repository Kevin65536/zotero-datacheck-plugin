import { html } from "./export";
export type PickerID = "jump" | "metric" | "heads";
export function picker(
  id: PickerID,
  label: string,
  items: { value: number; text: string }[],
  current: number,
) {
  const text = items.find((i) => i.value === current)?.text ?? "";
  return `<button type="button" class="chooser" id="${id}" aria-label="${html(label + " · " + text)}" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-choices" data-picker="${id}"><span>${html(text)}</span><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="m3 5 4 4 4-4" stroke="currentColor" stroke-width="1.6" fill="none"/></svg></button><div class="choices" role="listbox" aria-label="${html(label)}" id="${id}-choices" hidden>${items.map((i) => `<button type="button" role="option" aria-selected="${i.value === current}" tabindex="-1" data-choice="${i.value}">${html(i.text)}</button>`).join("")}</div>`;
}
// Native select popups in the embedded PDF reader can stall the host.
// Keep a single, keyboard-accessible list in the reader's shadow tree.
export class Pickers {
  private trigger?: HTMLButtonElement;
  private list?: HTMLElement;
  constructor(
    private root: ShadowRoot,
    private choose: (id: PickerID, value: number) => void,
  ) {
    root.addEventListener("click", (event: Event) => {
      const target = event.target as Element;
      const button = target.closest(
        "[data-picker]",
      ) as HTMLButtonElement | null;
      const option = target.closest(
        "[data-choice]",
      ) as HTMLButtonElement | null;
      if (button || option) {
        event.preventDefault();
        event.stopPropagation();
      }
      if (button) {
        if (button === this.trigger) this.hide(true);
        else this.show(button);
      } else if (option && this.trigger) {
        const id = this.trigger.id as PickerID;
        this.hide(true);
        this.choose(id, Number(option.dataset.choice));
        (root.getElementById(id) as HTMLElement | null)?.focus({
          preventScroll: true,
        });
      } else this.hide();
    });
    root.addEventListener("keydown", (e: Event) =>
      this.key(e as KeyboardEvent),
    );
  }
  private outside = (e: Event) => {
    const path = e.composedPath();
    if (!path.includes(this.trigger!) && !path.includes(this.list!))
      this.hide();
  };
  private blur = () => this.hide();
  private scroll = (e: Event) => {
    if (e.target !== this.list) this.hide();
  };
  hide(restore = false) {
    if (!this.trigger) return;
    const btn = this.trigger,
      doc = btn.ownerDocument!;
    this.list!.hidden = true;
    btn.setAttribute("aria-expanded", "false");
    this.trigger = undefined;
    this.list = undefined;
    doc.removeEventListener("pointerdown", this.outside, true);
    doc.defaultView?.removeEventListener("blur", this.blur);
    this.root.removeEventListener("scroll", this.scroll, true);
    if (restore) btn.focus({ preventScroll: true });
  }
  private show(btn: HTMLButtonElement) {
    this.hide();
    const doc = btn.ownerDocument!,
      menu = this.root.getElementById(btn.id + "-choices") as HTMLElement;
    const anchor = btn.getBoundingClientRect(),
      frame = this.root.host.getBoundingClientRect();
    const below = frame.bottom - anchor.bottom - 8,
      above = anchor.top - frame.top - 8,
      up = below < 155 && above > below;
    const width = Math.min(
      Math.max(anchor.width, btn.id === "heads" ? 88 : 225),
      frame.width - 16,
    );
    const left = Math.min(anchor.left, frame.right - width - 8);
    this.trigger = btn;
    this.list = menu;
    btn.setAttribute("aria-expanded", "true");
    menu.hidden = false;
    menu.style.cssText = `width:${width}px;left:${left}px;max-height:${Math.min(305, Math.max(65, up ? above : below))}px;${up ? "bottom:" + (doc.defaultView!.innerHeight - anchor.top + 4) : "top:" + (anchor.bottom + 4)}px`;
    doc.addEventListener("pointerdown", this.outside, true);
    doc.defaultView?.addEventListener("blur", this.blur);
    this.root.addEventListener("scroll", this.scroll, true);
    const selected = menu.querySelector(
      '[aria-selected="true"]',
    ) as HTMLElement | null;
    if (selected) {
      selected.focus({ preventScroll: true });
      menu.scrollTop = Math.max(0, selected.offsetTop - menu.clientHeight / 2);
    }
  }
  private key(e: KeyboardEvent) {
    const target = e.target as HTMLButtonElement;
    if (!this.list) {
      if (
        target.hasAttribute("data-picker") &&
        ["ArrowDown", "ArrowUp"].includes(e.key)
      ) {
        e.preventDefault();
        this.show(target);
      }
      return;
    }
    if (e.key === "Tab") {
      this.hide(true);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      this.hide(true);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const buttons = Array.from(
      this.list.querySelectorAll("button"),
    ) as HTMLButtonElement[];
    const i = buttons.indexOf(target);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? buttons.length - 1
          : i + (e.key === "ArrowUp" ? -1 : 1);
    buttons[(next + buttons.length) % buttons.length]?.focus();
  }
}
