import { useLayoutEffect, useRef } from "react";

export type MenuAction = "up" | "down" | "left" | "right" | "accept" | "back";
type PadState = Pick<Gamepad, "buttons" | "axes">;
export function getPad(): Gamepad | null {
  try {
    return Array.from(navigator.getGamepads?.() || []).find(g => g?.connected) || null;
  } catch {
    return null;
  }
}
export function gamepadAction(pad: PadState | null): MenuAction | null {
  if (!pad) return null;
  const on = (index: number) => Boolean(pad.buttons[index]?.pressed || (pad.buttons[index]?.value || 0) > .5);
  if (on(1)) return "back";
  if (on(0)) return "accept";
  if (on(12)) return "up";
  if (on(13)) return "down";
  if (on(14)) return "left";
  if (on(15)) return "right";
  const x = pad.axes[0] || 0, y = pad.axes[1] || 0;
  if (Math.max(Math.abs(x), Math.abs(y)) < .55) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : (y > 0 ? "down" : "up");
}

// A/B fire only once per release, including changes between views. A held
// direction repeats after a delay; disabled scopes consume input silently.
export class MenuRepeater {
  private last: MenuAction | null = null;
  private next = 0;
  private initialized = false;
  sample(command: MenuAction | null, now: number, enabled: boolean): MenuAction | null {
    if (!this.initialized || !enabled) {
      this.initialized = true;
      this.last = command;
      this.next = now + 400;
      return null;
    }
    if (command !== this.last) {
      this.last = command;
      this.next = now + 350;
      return command;
    }
    if (command && command !== "accept" && command !== "back" && now >= this.next) {
      this.next = now + 110;
      return command;
    }
    return null;
  }
}
const focusable = 'button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"],a[href]';
function visible(el: HTMLElement) {
  return el.isConnected && !el.closest('[inert],[hidden],[aria-hidden="true"]') &&
    !el.matches(':disabled,[aria-disabled="true"]') && el.tabIndex >= 0 &&
    el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
}
export function menuItems(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(focusable)).filter(visible);
}
export function focusMenuItem(el?: HTMLElement | null) {
  if (!el) return;
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function itemId(el: HTMLElement) {
  return el.dataset.navId || el.getAttribute("aria-label") || el.textContent?.trim() || el.id || "";
}
function focusDefault(root: HTMLElement, preferred?: string, remembered?: string) {
  const items = menuItems(root);
  const old = remembered && items.find(el => itemId(el) === remembered);
  const def = preferred && items.find(el => el.matches(preferred));
  focusMenuItem(old || def || items[0] || root);
}
const isRange = (el: HTMLElement): el is HTMLInputElement => el instanceof HTMLInputElement && el.type === "range";
const isText = (el: HTMLElement) => el instanceof HTMLInputElement && !["range","checkbox","radio","button","submit","color"].includes(el.type) || el instanceof HTMLTextAreaElement;
function adjustRange(el: HTMLInputElement, delta: number) {
  const value = Number(el.value), step = Number(el.step) || 1;
  const next = Math.max(Number(el.min || 0), Math.min(Number(el.max || 100), value + delta * step));
  if (next === value) return;
  // Bypass React's per-input tracker so controlled ranges get the same change
  // as a real user gesture, including the save and linked numeric label.
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(el, String(next));
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
function nextHorizontal(items: HTMLElement[], el: HTMLElement, sign: number) {
  const rect = el.getBoundingClientRect();
  const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
  let best: HTMLElement | undefined, cost = Infinity;
  for (const other of items) {
    if (other === el) continue;
    const r = other.getBoundingClientRect();
    const dx = sign * (r.left + r.width / 2 - x), dy = Math.abs(r.top + r.height / 2 - y);
    if (dx <= 4) continue;
    const score = dx + dy * 3;
    if (score < cost) { best = other; cost = score; }
  }
  return best;
}
type MenuOptions = {
  enabled: boolean;
  selector: string;
  page: string;
  preferred?: string;
  back: () => void;
  horizontal?: (el: HTMLElement, direction: number) => boolean;
};
/** One menu reader per screen. Driving never dispatches into menu controls. */
export function useMenuInput(options: MenuOptions) {
  const current = useRef(options);
  useLayoutEffect(() => { current.current = options; });
  const history = useRef(new Map<string, string>());
  const repeater = useRef(new MenuRepeater());
  const previous = useRef<string>("");
  const scope = () => {
    const dialogs = document.querySelectorAll<HTMLElement>("[data-menu-dialog]");
    return dialogs[dialogs.length - 1] || document.querySelector<HTMLElement>(current.current.selector);
  };
  useLayoutEffect(() => {
    if (!options.enabled) {
      previous.current = "";
      return;
    }
    const root = scope();
    const key = options.page;
    if (root && previous.current !== key) {
      previous.current = key;
      // Prime from the real pad on every activation/page transition. The
      // outgoing view can process A before this view's polling tick; without
      // priming, the same held A could unintentionally activate this screen.
      repeater.current.sample(gamepadAction(getPad()), performance.now(), false);
      focusDefault(root, options.preferred, history.current.get(key));
    }
  }, [options.enabled, options.page, options.preferred]);
  useLayoutEffect(() => {
    function action(command: MenuAction, keyboard = false) {
      const o = current.current, root = scope();
      if (!o.enabled || !root) return;
      const items = menuItems(root);
      const el = document.activeElement as HTMLElement;
      if (command === "back") {
        const cancel = Array.from(root.querySelectorAll<HTMLElement>("[data-menu-back]")).find(visible);
        if (cancel) cancel.click();
        else o.back();
        return;
      }
      if (!items.length) return;
      if (!items.includes(el)) {
        focusDefault(root, o.preferred);
        return;
      }
      if (command === "accept") {
        if (isText(el)) {
          if (!keyboard && el.dataset.menuEdit) document.getElementById(el.dataset.menuEdit)?.click();
        } else if (!isRange(el) && !el.matches("[data-menu-scroll]")) {
          const i = items.indexOf(el);
          el.click();
          if (!visible(el) && root.isConnected) {
            const remaining = menuItems(root);
            focusMenuItem(remaining[Math.min(i, remaining.length - 1)]);
          }
        } else if (el.matches("[data-menu-scroll]")) {
          focusMenuItem(items[(items.indexOf(el) + 1) % items.length]);
        }
        return;
      }
      if (el.matches("[data-menu-scroll]") && (command === "up" || command === "down")) {
        const canScroll = command === "down" ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 2;
        if (canScroll) {
          el.scrollBy({top: (command === "down" ? 1 : -1) * Math.max(100, el.clientHeight * .4)});
          return;
        }
      }
      if (command === "left" || command === "right") {
        const sign = command === "right" ? 1 : -1;
        if (isRange(el)) {
          adjustRange(el, sign);
          return;
        }
        if (!root.matches("[data-menu-dialog]") && o.horizontal?.(el, sign)) return;
        const adjacent = nextHorizontal(items, el, sign);
        focusMenuItem(adjacent || items[(items.indexOf(el) + sign + items.length) % items.length]);
      } else {
        const sign = command === "down" ? 1 : -1;
        focusMenuItem(items[(items.indexOf(el) + sign + items.length) % items.length]);
      }
    }
    function keydown(e: KeyboardEvent) {
      const o = current.current, root = scope();
      if (!o.enabled || !root || root.matches("[data-menu-keycapture]") || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const el = document.activeElement as HTMLElement;
      if (e.key === "Tab") {
        // Keep Tab/Shift+Tab inside the visible screen/modal, excluding any
        // controls hidden by an overlay (and allowing scroll-only regions).
        const items = menuItems(root);
        if (!items.length) return;
        e.preventDefault();
        const i = items.indexOf(el);
        focusMenuItem(items[i < 0 ? (e.shiftKey ? items.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + items.length) % items.length]);
        return;
      }
      if (isText(el) && !["Escape", "ArrowUp", "ArrowDown"].includes(e.key)) return;
      const commands: Record<string, MenuAction> = { ArrowUp:"up", ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right",Enter:"accept"," ":"accept",Escape:"back" };
      const cmd = commands[e.key];
      if (!cmd) return;
      e.preventDefault();
      if (!e.repeat || (cmd !== "accept" && cmd !== "back")) action(cmd, true);
    }
    function remember(e: FocusEvent) {
      const root = scope();
      if (current.current.enabled && root && !root.matches("[data-menu-dialog]") && e.target instanceof HTMLElement && root.contains(e.target)) {
        history.current.set(current.current.page, itemId(e.target));
      }
    }
    let scrollAt = 0;
    const timer = window.setInterval(() => {
      const o = current.current, pad = getPad(), root = scope();
      const cmd = repeater.current.sample(gamepadAction(pad), performance.now(), o.enabled && !!root && !document.hidden);
      if (cmd) action(cmd);
      // Right stick scrolls the active list, even if a button remains focused.
      const y = pad?.axes[3] || 0;
      if (o.enabled && root && Math.abs(y) > .55 && performance.now() > scrollAt) {
        scrollAt = performance.now() + 55;
        const list = root.matches("[data-menu-dialog]") ? root.querySelector<HTMLElement>("[data-dialog-scroll]") : root.querySelector<HTMLElement>(".scroll");
        list?.scrollBy({top: y * 24});
      }
    }, 40);
    window.addEventListener("keydown", keydown, true);
    window.addEventListener("focusin", remember);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("keydown", keydown, true);
      window.removeEventListener("focusin", remember);
    };
  }, []);
}
