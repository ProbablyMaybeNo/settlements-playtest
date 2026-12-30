"use client";

import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import styles from "./terminal.module.css";

let sequence = 0;
let closing: { id: number; href: string } | null = null;
let traversing = false;
let afterTraversal: Array<() => void> = [];

let cancelLinkNavigation: (() => void) | null = null;

// Commit the destination of a dialog link into the dialog's existing history entry.
function replaceNextLinkNavigation(id: number | undefined) {
  cancelLinkNavigation?.();
  if (!id || window.history.state?.settlementsDialog !== id) return;
  const history = window.history;
  const original = history.pushState;
  const source = window.location.href;

  function cancel() {
    if (history.pushState === wrapped) history.pushState = original;
    window.removeEventListener("popstate", cancel);
    if (cancelLinkNavigation === cancel) cancelLinkNavigation = null;
  }
  function wrapped(this: History, data: unknown, unused: string, url?: string | URL | null) {
    cancel();
    if (
      window.location.href === source &&
      history.state?.settlementsDialog === id &&
      url != null &&
      new URL(String(url), source).href !== source
    ) {
      return history.replaceState(data, unused, url);
    }
    return original.call(history, data, unused, url);
  }
  history.pushState = wrapped;
  cancelLinkNavigation = cancel;
  window.addEventListener("popstate", cancel);
}

type Props = {
  title: string;
  children: ReactNode;
  onDismiss: () => void;
  form?: boolean;
  className?: string;
  titleAction?: ReactNode;
};

export function Dialog({ title, children, onDismiss, form, className, titleAction }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const dismissRef = useRef(onDismiss);
  const alive = useRef(true);
  const leaving = useRef(false);
  const dialogId = useRef<number | undefined>(undefined);
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const id = ++sequence;
    dialogId.current = id;
    const href = window.location.href;
    let released = false;
    const owns = () => window.history.state?.settlementsDialog === id && window.location.href === href;
    const arm = () => {
      window.history.pushState({ ...(window.history.state ?? {}), settlementsDialog: id }, "");
    };
    function onPop() {
      if (window.history.state?.settlementsDialog === id) return;
      flushSync(() => dismissRef.current());
      // Some dialogs decline dismissal, for example to confirm discarding a draft.
      if (alive.current) {
        try {
          arm();
        } catch {
          // The dialog can still be closed with its controls.
        }
      }
    }
    function start() {
      if (released) return;
      try {
        // A dialog replacing another one takes over its history entry.
        if (closing && closing.href === window.location.href &&
            window.history.state?.settlementsDialog === closing.id) {
          closing = null;
          window.history.replaceState({ ...window.history.state, settlementsDialog: id }, "");
        } else {
          arm();
        }
      } catch {
        return;
      }
      window.addEventListener("popstate", onPop);
    }
    if (traversing) {
      afterTraversal.push(start);
    } else {
      start();
    }
    return () => {
      released = true;
      afterTraversal = afterTraversal.filter((fn) => fn !== start);
      window.removeEventListener("popstate", onPop);
      if (!owns()) return;
      // A link closes some dialogs before the router commits the destination.
      if (leaving.current) return;
      cancelLinkNavigation?.();
      const entry = { id, href };
      closing = entry;
      // Let a replacement dialog, or a following navigation, settle first.
      queueMicrotask(() => {
        if (closing !== entry) return;
        closing = null;
        if (!owns()) return;
        traversing = true;
        const focused = document.activeElement;
        const done = () => {
          window.removeEventListener("popstate", done);
          traversing = false;
          const queued = afterTraversal;
          afterTraversal = [];
          for (const fn of queued) fn();
          requestAnimationFrame(() => {
            // History traversal can reset the focus restored when the dialog closed.
            if (
              window.location.href === href &&
              !document.querySelector("dialog[open]") &&
              focused instanceof HTMLElement &&
              focused.isConnected &&
              focused !== document.body &&
              (document.activeElement === document.body || document.activeElement === null)
            ) {
              focused.focus({ preventScroll: true });
            }
          });
        };
        window.addEventListener("popstate", done);
        window.history.back();
      });
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement;
    alive.current = true;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("[data-initial]")?.focus();
    return () => {
      alive.current = false;
      dialog.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, []);

  function moveFocus(event: KeyboardEvent<HTMLDialogElement>) {
    const { key, currentTarget } = event;
    if (form && key !== "Tab") return;
    if (!["Tab", "ArrowDown", "ArrowUp"].includes(key)) return;
    const items = [
      ...currentTarget.querySelectorAll<HTMLElement>(
        "button:enabled, a[href], input:enabled, textarea:enabled, select:enabled, summary, [tabindex='0']",
      ),
    ].filter((item) => item.tabIndex >= 0 && item.checkVisibility());
    if (!items.length) return;
    const current = items.findIndex((item) => item === document.activeElement);
    const step = key === "ArrowUp" || (key === "Tab" && event.shiftKey) ? -1 : 1;
    if (key === "Tab" && current !== -1 && items[current + step]) return;
    event.preventDefault();
    items[(current + step + items.length) % items.length].focus();
  }

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby="dialog-title"
      className={`${styles.dialog} ${className ?? ""}`}
      onClickCapture={(event) => {
        leaving.current = false;
        cancelLinkNavigation?.();
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = (event.target as Element).closest<HTMLAnchorElement>("a[href]");
        if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
        const destination = new URL(link.href, window.location.href);
        if (destination.href !== window.location.href) {
          leaving.current = true;
          if (destination.origin === window.location.origin) {
            replaceNextLinkNavigation(dialogId.current);
          }
        }
      }}
      onKeyDownCapture={() => {
        leaving.current = false;
      }}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onKeyDown={moveFocus}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div className={styles.window}>
        <div className="tui-pane-top">
          <h2 className="tui-pane-title" id="dialog-title">
            {title}
          </h2>
          <span className="tui-pane-rule" />
          {titleAction ?? (!form && <button onClick={onDismiss}>[esc] close</button>)}
        </div>
        {children}
      </div>
    </dialog>
  );
}
