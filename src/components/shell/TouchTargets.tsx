"use client";

import { useEffect } from "react";

const controls =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]';

function inside(rect: DOMRect, x: number, y: number) {
  return x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom;
}

function expanded(rect: DOMRect) {
  const width = Math.max(44, rect.width);
  const height = Math.max(44, rect.height);
  const left = rect.left + (rect.width - width) / 2;
  const top = rect.top + (rect.height - height) / 2;
  return { left, top, right: left + width, bottom: top + height };
}

function clipped(el: HTMLElement, x: number, y: number) {
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    const cs = getComputedStyle(parent);
    const r = parent.getBoundingClientRect();
    // Expanded targets may extend beyond a table cell, but not beyond a scrolling pane.
    const scrollY = cs.overflowY === "auto" || cs.overflowY === "scroll";
    const scrollX = cs.overflowX === "auto" || cs.overflowX === "scroll";
    if (scrollY && (y < r.top || y >= r.bottom)) return true;
    if (scrollX && (x < r.left || x >= r.right)) return true;
    if (parent instanceof HTMLDialogElement) break;
  }
  return false;
}

export function TouchTargets() {
  useEffect(() => {
    const media = window.matchMedia("screen and (max-width: 1023px)");

    function resolve(event: MouseEvent): HTMLElement | null {
      if (!media.matches || !event.isTrusted || event.button !== 0) return null;
      const target = event.target;
      if (!(target instanceof Element)) return null;
      const { clientX: x, clientY: y } = event;
      const hit = target.closest<HTMLElement>(controls);
      if (hit && inside(hit.getBoundingClientRect(), x, y)) return null;

      const dialogs = document.querySelectorAll<HTMLDialogElement>("dialog[open]");
      const root: ParentNode = dialogs.length ? dialogs[dialogs.length - 1] : document;
      const candidates = [...root.querySelectorAll<HTMLElement>(controls)];

      // A tap on the visible part of a control always belongs to that control.
      for (let i = candidates.length - 1; hit && i >= 0; i--) {
        const candidate = candidates[i];
        if (candidate === hit || !candidate.checkVisibility()) continue;
        const rect = candidate.getBoundingClientRect();
        if (inside(rect, x, y) && !clipped(candidate, x, y)) {
          const beneath = document.elementsFromPoint(x, y);
          if (beneath.some((el) => el === candidate)) return candidate;
        }
      }

      // Preserve actions on larger row targets and text selection within other labels.
      if (hit) return null;
      if (target.closest("label")?.control || window.getSelection()?.toString()) return null;
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return null;

      let best: HTMLElement | null = null;
      let bestDistance = Infinity;
      for (const candidate of candidates) {
        if (candidate.matches(':disabled, [href="#content"]') || !candidate.checkVisibility()) continue;
        if (candidate.getBoundingClientRect().width >= 44 && candidate.getBoundingClientRect().height >= 44) continue;
        const rect = candidate.getBoundingClientRect();
        if (!rect.width || !rect.height) continue;
        const area = expanded(rect);
        if (x < area.left || x >= area.right || y < area.top || y >= area.bottom) continue;
        if (clipped(candidate, x, y)) continue;
        const dx = Math.max(rect.left - x, 0, x - rect.right);
        const dy = Math.max(rect.top - y, 0, y - rect.bottom);
        const distance = dx * dx + dy * dy;
        if (distance < bestDistance) {
          best = candidate;
          bestDistance = distance;
        }
      }
      return best;
    }

    function onClick(event: MouseEvent) {
      const control = resolve(event);
      if (!control) return;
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

    window.addEventListener("click", onClick, true);
    return () => window.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
