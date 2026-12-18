"use client";

import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { BracketButton } from "./BracketButton";
import styles from "./terminal.module.css";

type Props = {
  title: string;
  children: ReactNode;
  onDismiss: () => void;
  sheet?: boolean;
  form?: boolean;
  className?: string;
  titleAction?: ReactNode;
};

export function Dialog({ title, children, onDismiss, sheet, form, className, titleAction }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
    };
  }, []);

  function moveFocus(event: KeyboardEvent<HTMLDialogElement>) {
    const { key, currentTarget } = event;
    if (form) return; // Native modal tab order includes radio groups and selects.
    if (!["Tab", "ArrowDown", "ArrowUp"].includes(key)) return;
    const items = [
      ...currentTarget.querySelectorAll<HTMLElement>(
        "button:enabled, a[href], input:enabled, textarea:enabled",
      ),
    ];
    const current = items.findIndex((item) => item === document.activeElement);
    const step = key === "ArrowUp" || (key === "Tab" && event.shiftKey) ? -1 : 1;
    event.preventDefault();
    items[(current + step + items.length) % items.length].focus();
  }

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby="dialog-title"
      className={className ?? (sheet ? styles.sheet : styles.dialog)}
      onCancel={(event) => {
        event.preventDefault();
        onDismiss();
      }}
      onKeyDown={moveFocus}
      onClick={(event) => {
        if (event.target === event.currentTarget) onDismiss();
      }}
    >
      <div>
        {titleAction ? (
          <div>
            <h2 id="dialog-title">{title}</h2>
            {titleAction}
          </div>
        ) : (
          <h2 id="dialog-title">{title}</h2>
        )}
        {children}
        {!form && (
          <div className={styles.close}>
            <BracketButton onClick={onDismiss}>X · ESC</BracketButton>
          </div>
        )}
      </div>
    </dialog>
  );
}
