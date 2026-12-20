"use client";

import { useRef, useState, type FormEvent } from "react";
import { useFlags } from "../flags/Flags";
import { sessionId } from "../flags/queue";
import { Dialog } from "../terminal/Dialog";
import { useFeedback } from "./FeedbackContext";
import { Fields, required } from "./Fields";
import {
  submissionAnswers,
  answeredCount,
  clearDraft,
  makeSubmission,
  newDraft,
  readDraft,
  saveDraft,
} from "./model";
import styles from "./feedback.module.css";

export function FeedbackDialog({ close, report }: { report: boolean; close: () => void }) {
  const { flagged } = useFlags();
  const { queue, busy, send, retry, receipt } = useFeedback();
  const [initial, setInitial] = useState(() => ({ restored: readDraft(), blank: newDraft() }));
  const [full, mode] = useState(
    report || !!(initial.restored && initial.restored.answers.mode !== "Quick Note"),
  );
  const [draft, setDraft] = useState(initial.restored ?? initial.blank);
  function hasChanges(sheet: typeof draft) {
    return (
      !!initial.restored ||
      Object.entries(sheet.answers).some(
        ([key, value]) => key !== "mode" && value.trim() !== (initial.blank.answers[key] ?? ""),
      )
    );
  }
  const [confirm, setConfirm] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");
  const [storageError, setStorageError] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const answers = draft.answers;
  const received = receipt?.id === draft.id;
  const queued = queue.some((item) => item.id === draft.id);

  function change(key: string, value: string) {
    const next = {
      ...draft,
      answers: { ...answers, mode: full ? "Full Battle Report" : "Quick Note", [key]: value },
    };
    setDraft(next);

    setMessage("");
    if (value.trim()) setErrors((current) => current.filter((field) => field !== key));
    try {
      if (hasChanges(next)) saveDraft(next);
      else clearDraft(next.id);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }

  function keepEditing() {
    setConfirm(false);
    requestAnimationFrame(() => lastFocus.current?.focus());
  }

  function dismiss() {
    if (busy) return;
    if (received || !hasChanges(draft)) return close();
    if (confirm) return keepEditing();
    lastFocus.current = document.activeElement as HTMLElement;
    setConfirm(true);
  }

  function discard() {
    try {
      clearDraft(draft.id);
    } catch {
      setStorageError(true);
      setConfirm(false);
      return;
    }
    close();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (queued) return retry();
    const invalid = Object.keys(required).filter((key) => !answers[key]?.trim());
    setSubmitted(true);
    setErrors(invalid);
    if (invalid.length) {
      form.current?.querySelector<HTMLInputElement>(`[name="${invalid[0]}"]`)?.focus();
      return;
    }
    const item = makeSubmission(
      { ...draft, answers: submissionAnswers(answers, full) },
      flagged,
      location.pathname,
      sessionId(),
    );
    if (item.payload.details.length > 20000) {
      setMessage(`REPORT TOO LONG · REMOVE ${item.payload.details.length - 20000} CHARACTERS`);
      return;
    }
    const result = await send(item);
    if (result === "invalid") setMessage("FEEDBACK REJECTED · CHECK YOUR INPUT");
    if (result === "storage") setMessage("COULD NOT SEND OR QUEUE · KEEP THIS WINDOW OPEN AND RETRY");
  }

  function another() {
    const blank = newDraft();
    setInitial({ restored: null, blank });
    setDraft(blank);
    setConfirm(false);
    setSubmitted(false);
    setMessage("");
    setStorageError(false);
    requestAnimationFrame(() =>
      form.current?.querySelector<HTMLInputElement>('[name="summary"]')?.focus(),
    );
  }

  return (
    <Dialog
      form
      className={styles.dialog}
      title="feedback ── playtest report"
      onDismiss={dismiss}
      titleAction={
        <>
          {!received && !confirm && (
            <div
              className={styles.tabs}
              role="tablist"
              aria-label="Feedback mode"
              onKeyDown={(e) => {
                if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
                  e.preventDefault();
                  const next = e.key === "Home" ? 0 : e.key === "End" ? 1 : Number(!full);
                  const tab = e.currentTarget.querySelectorAll("button")[next];
                  tab.focus();
                  tab.click();
                }
              }}
            >
              &lt;{" "}
              {["Quick Note (30s)", "Full Battle Report"].map((label, i) => (
                <span key={label}>
                  {i === 1 && " | "}
                  <button
                    type="button"
                    id={"mode" + i}
                    role="tab"
                    aria-controls="answers"
                    disabled={busy || queued}
                    aria-selected={full === !!i}
                    tabIndex={full === !!i ? 0 : -1}
                    onClick={() => mode(!!i)}
                  >
                    {label}
                  </button>
                </span>
              ))}{" "}
              &gt;
            </div>
          )}
          <button type="button" disabled={busy} onClick={dismiss}>
            [esc] close
          </button>
        </>
      }
    >
      {received ? (
        <div className={styles.body} role="status">
          <strong className={styles.saved}>● saved ✓ · thank you</strong>
          <p>
            SESSION {receipt.code || "—"}　 CREW {receipt.crew || "—"}
          </p>
          <p>RECEIVED {receipt.time}</p>
          <p>FLAGS INCLUDED {receipt.flagCount}</p>
          <div className={styles.actions}>
            <button className={styles.primary} autoFocus onClick={close}>
              [ CLOSE ]
            </button>
            <button onClick={another}>[ SEND ANOTHER ]</button>
          </div>
        </div>
      ) : (
        <>
          {confirm && (
            <div className={styles.body}>
              <strong>DISCARD DRAFT?</strong>
              {queued && <p>Queued feedback will still send on reconnect.</p>}
              <div className={styles.actions}>
                <button className={styles.primary} autoFocus onClick={keepEditing}>
                  [ KEEP EDITING ]
                </button>
                <button className={styles.error} onClick={discard}>
                  [ DISCARD ]
                </button>
              </div>
            </div>
          )}
          <form hidden={confirm} ref={form} noValidate onSubmit={submit}>
            <div className={styles.body}>
              {initial.restored && <strong className={styles.saved}>DRAFT RESTORED</strong>}
              {submitted && errors.length > 0 && (
                <div className={styles.error} role="alert">
                  CHECK REQUIRED FIELDS ·{" "}
                  {errors.map((key) => required[key as keyof typeof required]).join(" · ")}
                </div>
              )}
              <div role="tabpanel" id="answers" aria-labelledby={"mode" + Number(full)}>
                <fieldset disabled={busy || queued}>
                  <Fields full={full} answers={answers} change={change} errors={errors} />
                </fieldset>
              </div>
              {(full || flagged.length > 0) && (
                <>
                  <h3>flagged rules · {flagged.length}</h3>
                  {flagged.length ? (
                    <ul>
                      {flagged.map(({ id, name }) => (
                        <li key={id}>
                          {id} {name}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>none this session</p>
                  )}
                </>
              )}
            </div>
            <div className={styles.footer}>
              {storageError && (
                <p role="alert" className={styles.error}>
                  DRAFT STORAGE UNAVAILABLE · KEEP THIS WINDOW OPEN
                </p>
              )}
              {(queued || message) && (
                <p role="alert" className={queued ? styles.warning : styles.error}>
                  {queued ? "◌ queued offline" : "✗ error · " + message}
                </p>
              )}
              <div className={styles.actions}>
                <span aria-live="polite">
                  {errors.length
                    ? "✗ error"
                    : full
                      ? "answered " + answeredCount(answers) + "/17"
                      : "Quick Note"}
                </span>
                <button type="submit" className={styles.primary} disabled={busy}>
                  {busy ? "[ SENDING… ]" : queued ? "[ RETRY ]" : "[↵] submit"}
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </Dialog>
  );
}
