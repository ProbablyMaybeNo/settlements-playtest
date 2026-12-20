"use client";

import { useEffect, useId, useState, type ReactNode } from "react";

export function useGuide(name: string, content: ReactNode) {
  const id = useId();
  const key = "settlements.guide." + name;
  const [open, setOpen] = useState(false);
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const media = matchMedia("(min-width: 768px)");
    function sync() {
      setDesktop(media.matches);
      try {
        setOpen(media.matches && localStorage.getItem(key) !== "hidden");
      } catch {
        setOpen(media.matches);
      }
    }
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [key]);

  function toggle() {
    setOpen(!open);
    if (!desktop) return;
    try {
      localStorage.setItem(key, open ? "hidden" : "open");
    } catch {
      // Keep the disclosure usable when storage is disabled.
    }
  }

  return {
    button: (
      <button
        type="button"
        className="guide-toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
      >
        {open && desktop ? "[hide guide]" : "[? guide]"}
      </button>
    ),
    strip: (
      <div hidden={!open} id={id} className="orientation" data-print="hide">
        {content}
      </div>
    ),
  };
}
