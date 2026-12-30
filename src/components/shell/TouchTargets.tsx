"use client";

import { useEffect } from "react";

const controls =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]';

type Box = { left: number; top: number; right: number; bottom: number };
type Target = {
  el: HTMLElement;
  base: Box;
  area: Box;
  clip: Box;
  group: Element | null;
  root: Element | null;
};

const overlap = (a: Box, b: Box) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.1 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.1;

const intersect = (a: Box, b: Box): Box => ({
  left: Math.max(a.left, b.left),
  top: Math.max(a.top, b.top),
  right: Math.min(a.right, b.right),
  bottom: Math.min(a.bottom, b.bottom),
});

function split(a: Target, b: Target, axis: "x" | "y"): [Box, Box] {
  const A = { ...a.area };
  const B = { ...b.area };
  const start = axis === "x" ? "left" : "top";
  const end = axis === "x" ? "right" : "bottom";
  const aFirst =
    a.base[start] + a.base[end] <= b.base[start] + b.base[end];
  const first = aFirst ? A : B;
  const second = aFirst ? B : A;
  const firstBase = aFirst ? a.base : b.base;
  const secondBase = aFirst ? b.base : a.base;
  const middle = (firstBase[end] + secondBase[start]) / 2;
  first[end] = Math.min(first[end], middle);
  second[start] = Math.max(second[start], middle);
  return [A, B];
}

function clear(el: HTMLElement) {
  el.removeAttribute("data-hit-area");
  el.removeAttribute("data-hit-offsets");
  for (const name of ["left", "top", "width", "height", "transform", "min"]) el.style.removeProperty("--hit-" + name);
  if (!el.getAttribute("style")) el.removeAttribute("style");
}

export function TouchTargets() {
  useEffect(() => {
    const media = window.matchMedia("screen and (max-width: 1023px)");
    let frame = 0;
    let targets: Target[] = [];
    let touch: { x: number; y: number } | null = null;
    const managed = new Set<HTMLElement>();

    function layout() {
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      targets = [];
      if (media.matches) {
        const styles = new Map<Element, CSSStyleDeclaration>();
        const style = (el: Element) => {
          let value = styles.get(el);
          if (!value) {
            value = getComputedStyle(el);
            styles.set(el, value);
          }
          return value;
        };
        const clips = new Map<Element, Box>();
        const groups = new Map<Element, Element | null>();
        const unbounded: Box = {
          left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity,
        };
        const clipOf = (el: Element | null): Box => {
          if (!el || el === document.body || el === document.documentElement) return unbounded;
          const cached = clips.get(el);
          if (cached) return cached;
          let result = clipOf(el.parentElement);
          let group = groups.get(el.parentElement as Element) ?? null;
          const cs = style(el);
          const r = el.getBoundingClientRect();
          // Preserve expansion beyond table cells that only truncate their text.
          if (!el.matches(".tui-table td")) {
            const sx = ["auto", "scroll", "hidden", "clip"].includes(cs.overflowX);
            const sy = ["auto", "scroll", "hidden", "clip"].includes(cs.overflowY);
            if (sx || sy) {
              result = {
                left: sx ? Math.max(result.left, r.left + el.clientLeft) : result.left,
                right: sx ? Math.min(result.right, r.left + el.clientLeft + el.clientWidth) : result.right,
                top: sy ? Math.max(result.top, r.top + el.clientTop) : result.top,
                bottom: sy ? Math.min(result.bottom, r.top + el.clientTop + el.clientHeight) : result.bottom,
              };
              group = el;
            }
          }
          if (cs.position === "fixed" || cs.position === "sticky") group = el;
          groups.set(el, group);
          if (cs.position === "fixed" && el instanceof HTMLDialogElement) {
            result = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
          }
          clips.set(el, result);
          return result;
        };

        for (const el of document.querySelectorAll<HTMLElement>(controls)) {
          if (el.matches('[href="#content"]')) continue;
          if (!el.checkVisibility({ checkVisibilityCSS: true })) continue;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const row = el.matches("a[data-result]") ? el.closest("tr") : null;
          const source = row ? row.getBoundingClientRect() : r;
          const base = { left: source.left, top: source.top, right: source.right, bottom: source.bottom };
          const width = Math.max(44, base.right - base.left);
          const height = Math.max(44, base.bottom - base.top);
          const left = (base.left + base.right - width) / 2;
          const top = (base.top + base.bottom - height) / 2;
          targets.push({
            el, base,
            // Inline sentence links use their visible text as the target and remain obstacles for nearby controls.
            area: el.hasAttribute("data-inline-link") ? { ...base } : { left, top, right: left + width, bottom: top + height },
            clip: clipOf(el.parentElement),
            group: el.parentElement ? groups.get(el.parentElement) ?? null : null,
            root: el.closest("dialog"),
          });
        }

        // The Rules search field itself is 44px tall; don't extend it or the tabs across the gap.
        const search = targets.find((target) => target.el.id === "search-rules");
        if (search) {
          search.area.top = search.base.top;
          for (const target of targets) {
            if (target.el.closest('[aria-label="Rules mode"]') &&
                target.el.closest(".tui-pane") === search.el.closest(".tui-pane")) {
              target.area.bottom = Math.min(target.area.bottom, (target.base.bottom + search.base.top) / 2);
            }
          }
        }

        // Separate aligned neighbours first, then resolve diagonal neighbours.
        for (const diagonal of [false, true]) {
          for (let i = 0; i < targets.length; i++) {
            const a = targets[i];
            for (let j = i + 1; j < targets.length; j++) {
              const b = targets[j];
              if (a.root !== b.root || !overlap(a.area, b.area)) continue;
              // Keep off-screen neighbours separated too, so scrolling doesn't change their areas.
              if (a.group !== b.group &&
                  !overlap(intersect(a.area, a.clip), intersect(b.area, b.clip))) continue;
              const gapX = Math.max(a.base.left, b.base.left) - Math.min(a.base.right, b.base.right);
              const gapY = Math.max(a.base.top, b.base.top) - Math.min(a.base.bottom, b.base.bottom);
              const sx = gapX >= -0.5;
              const sy = gapY >= -0.5;
              if ((!sx && !sy) || (sx && sy) !== diagonal) continue;
              let axis: "x" | "y";
              if (sx && !sy) axis = "x";
              else if (sy && !sx) axis = "y";
              else {
                const score = (pair: [Box, Box]) => {
                  const originals = [a.area, b.area];
                  let minimum = Infinity;
                  let lost = 0;
                  pair.forEach((box, index) => {
                    const w = box.right - box.left;
                    const h = box.bottom - box.top;
                    minimum = Math.min(minimum, w, h, 44);
                    lost +=
                      (originals[index].right - originals[index].left) *
                        (originals[index].bottom - originals[index].top) -
                      w * h;
                  });
                  return { minimum, lost };
                };
                const x = score(split(a, b, "x"));
                const y = score(split(a, b, "y"));
                axis = Math.abs(x.minimum - y.minimum) > 0.1
                  ? (x.minimum > y.minimum ? "x" : "y")
                  : (x.lost < y.lost ? "x" : "y");
              }
              [a.area, b.area] = split(a, b, axis);
            }
          }
        }
      }

      const writes = targets.map((target) => {
        const { el, area } = target;
        const r = el.getBoundingClientRect();
        const field = el.matches("input, select, textarea");
        const supported = !field && !el.hasAttribute("data-inline-link") && el.matches("button, a[href], summary") &&
          !el.parentElement?.closest('[class*="password"]');
        const kind = !supported ? "none" :
          el.matches("a[data-result]") ? "result" :
          el.matches("button[data-inspect-id], .guide-item > summary") ? "before" : "after";
        const container = kind === "result" ? el.closest<HTMLElement>("tr") ?? el : el;
        const c = container === el ? r : container.getBoundingClientRect();
        const cs = getComputedStyle(container);
        // Keep horizontal pseudo-elements within their previous bounds, inside borders
        // when the visible control is already wide enough.
        const rendered = { ...area };
        if (kind === "before" || kind === "after") {
          const innerLeft = c.left + (parseFloat(cs.borderLeftWidth) || 0);
          const innerRight = c.right - (parseFloat(cs.borderRightWidth) || 0);
          const originalWidth = Math.max(44, innerRight - innerLeft);
          const center = (innerLeft + innerRight) / 2;
          rendered.left = Math.max(rendered.left, center - originalWidth / 2);
          rendered.right = Math.min(rendered.right, center + originalWidth / 2);
        }
        return {
          el, kind,
          left: rendered.left - c.left - (parseFloat(cs.borderLeftWidth) || 0),
          top: area.top - c.top - (parseFloat(cs.borderTopWidth) || 0),
          width: Math.max(0, rendered.right - rendered.left),
          height: Math.max(0, area.bottom - area.top),
          offsets: [area.left - r.left, area.top - r.top, area.right - r.right, area.bottom - r.bottom]
            .map((n) => n.toFixed(3)).join(","),
        };
      });

      const next = new Set(targets.map((target) => target.el));
      for (const el of managed) {
        if (!next.has(el)) {
          clear(el);
          managed.delete(el);
        }
      }
      for (const w of writes) {
        const { el } = w;
        if (el.getAttribute("data-hit-area") !== w.kind) el.setAttribute("data-hit-area", w.kind);
        if (el.getAttribute("data-hit-offsets") !== w.offsets) el.setAttribute("data-hit-offsets", w.offsets);
        if (w.kind !== "none") {
          el.style.setProperty("--hit-transform", "none");
          el.style.setProperty("--hit-min", "0px");
          for (const name of ["left", "top", "width", "height"] as const) {
            const value = w[name].toFixed(3) + "px";
            if (el.style.getPropertyValue("--hit-" + name) !== value) {
              el.style.setProperty("--hit-" + name, value);
            }
          }
        }
        managed.add(el);
      }
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(layout);
    }

    function onClick(event: MouseEvent) {
      if (!media.matches || !event.isTrusted || event.button !== 0) return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      let x = event.clientX;
      let y = event.clientY;
      layout();

      const dialogs = document.querySelectorAll<HTMLDialogElement>("dialog[open]");
      const dialog = dialogs.length ? dialogs[dialogs.length - 1] : null;
      const active = targets.filter((item) => item.root === dialog);
      const contains = (box: Box) =>
        x >= box.left && x < box.right && y >= box.top && y < box.bottom;
      let hit = target.closest<HTMLElement>(controls);
      // Chromium can change both the target and coordinates of clicks generated by touches.
      // Resolve touches around the Rules search field and conditions from their original position.
      const original = event.detail > 0 ? touch : null;
      touch = null;
      let corrected: Target | undefined;
      if (original) {
        const inside = (box: Box) =>
          original.x >= box.left && original.x < box.right &&
          original.y >= box.top && original.y < box.bottom;
        const candidates = active.filter((item) => inside(item.clip));
        const actual = document.elementFromPoint(original.x, original.y);
        const native = candidates.find((item) =>
          inside(item.base) && (actual === item.el || item.el.contains(actual)),
        );
        const intended = native ?? candidates.find((item) => inside(item.area));
        if (intended && (
          intended.el.id === "search-rules" ||
          !!intended.el.closest('[aria-label="Rules mode"]') ||
          !!intended.el.closest(".battle .crew .tracks > span")
        )) {
          x = original.x;
          y = original.y;
          hit = intended.el;
          corrected = intended;
        }
      }

      if (!hit && (target.closest("label")?.control || window.getSelection()?.toString())) return;
      let best: Target | undefined;
      // Native visible controls retain priority.
      best = active.find((item) => item.el === hit && contains(item.base));
      if (!best) {
        best = active.find((item) => {
          const r = item.el.getBoundingClientRect();
          return x >= r.left && x < r.right && y >= r.top && y < r.bottom &&
            contains(item.clip) && document.elementsFromPoint(x, y).includes(item.el);
        });
      }
      if (!best) {
        best = active.find((item) => contains(item.area) && contains(item.clip));
      }

      if (corrected) {
        best = corrected;
        if (target.closest<HTMLElement>(controls) === corrected.el) return;
      }
      if (!corrected && hit && best?.el === hit) return;

      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (!best) return;
      const control = best.el;
      if (control.matches(":disabled")) return;

      event.preventDefault();
      event.stopImmediatePropagation();
      if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
        control.focus();
        return;
      }
      if (control instanceof HTMLSelectElement) {
        control.focus();
        try {
          control.showPicker();
        } catch {
          // Focusing the select still allows the user to change its value.
        }
        return;
      }
      control.click();
    }

    function onTouchStart(event: TouchEvent) {
      touch = event.touches.length === 1
        ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
        : null;
    }
    function clearTouch() {
      touch = null;
    }
    function onPointerDown(event: PointerEvent) {
      if (event.pointerType === "mouse") touch = null;
    }

    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "hidden", "open", "aria-expanded", "aria-selected", "aria-pressed"],
    });

    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    window.addEventListener("click", onClick, true);
    window.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
    window.addEventListener("touchcancel", clearTouch, true);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", clearTouch, true);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    document.addEventListener("load", schedule, true);
    document.addEventListener("transitionend", schedule, true);
    document.addEventListener("toggle", schedule, true);
    media.addEventListener("change", schedule);
    void document.fonts.ready.then(schedule);
    layout();

    return () => {
      observer.disconnect();
      resize.disconnect();
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("touchstart", onTouchStart, true);
      window.removeEventListener("touchcancel", clearTouch, true);
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", clearTouch, true);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      document.removeEventListener("load", schedule, true);
      document.removeEventListener("transitionend", schedule, true);
      document.removeEventListener("toggle", schedule, true);
      media.removeEventListener("change", schedule);
      for (const el of managed) clear(el);
      managed.clear();
    };
  }, []);

  return null;
}
