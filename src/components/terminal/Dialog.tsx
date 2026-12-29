"use client";

import { useEffect, useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import styles from "./terminal.module.css";

let sequence = 0;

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
  useEffect(() => {
    dismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    const id = ++sequence;
    const arm = () => {
      window.history.pushState({ ...(window.history.state ?? {}), settlementsDialog: id }, "");
    };
    try {
      arm();
    } catch {
      return;
    }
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
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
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
