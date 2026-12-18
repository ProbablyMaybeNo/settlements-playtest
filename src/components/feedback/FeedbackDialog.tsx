"use client";

import { useRef, useState, type FormEvent } from "react";
import { useFlags } from "../flags/Flags";
import { sessionId } from "../flags/queue";
import { Dialog } from "../terminal/Dialog";
import { useFeedback } from "./FeedbackContext";
import { Fields, required } from "./Fields";
import { answeredCount, clearDraft, makeSubmission, newDraft, readDraft, saveDraft } from "./model";
import styles from "./feedback.module.css";

export function FeedbackDialog({ close }: { close: () => void }) {
  const { flagged } = useFlags();
  const { queue, busy, send, retry, receipt } = useFeedback();
  const [initial, setInitial] = useState(() => ({ restored: readDraft(), blank: newDraft() }));
  const [draft, setDraft] = useState(initial.restored ?? initial.blank);
  function hasChanges(sheet: typeof draft) {
    return (
      !!initial.restored ||
      Object.entries(sheet.answers).some(
        ([key, value]) => value.trim() !== (initial.blank.answers[key] ?? ""),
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
    const next = { ...draft, answers: { ...answers, [key]: value } };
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
    const item = makeSubmission(draft, flagged, location.pathname, sessionId());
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
    requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>('[name="code"]')?.focus());
  }

  return (
    <Dialog
      form
      className={styles.dialog}
      title={received ? "FEEDBACK RECEIVED" : "FEEDBACK"}
      onDismiss={dismiss}
      titleAction={
        <button type="button" disabled={busy} onClick={dismiss}>
          [X · ESC]
        </button>
      }
    >
      {received ? (
        <div className={styles.body} role="status">
          <strong className={styles.saved}>[✓] THANK YOU.</strong>
          <p>
            SESSION {receipt.code}　 CREW {receipt.crew}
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
              <p>
                One copy per player, straight after the game. A specific moment beats a general opinion.
              </p>
              {initial.restored && <strong className={styles.saved}>DRAFT RESTORED</strong>}
              {submitted && errors.length > 0 && (
                <div className={styles.error} role="alert">
                  CHECK REQUIRED FIELDS ·{" "}
                  {errors.map((key) => required[key as keyof typeof required]).join(" · ")}
                </div>
              )}
              <fieldset disabled={busy || queued}>
                <Fields
                  answers={answers}
                  change={change}
                  errors={errors}
                  checkCode={() => {
                    if (!answers.code?.trim() && !errors.includes("code"))
                      setErrors([...errors, "code"]);
                  }}
                />
              </fieldset>
              <h3>FLAGGED RULES</h3>
              {flagged.length ? (
                <ul>
                  {flagged.map(({ id, name }) => (
                    <li key={id}>
                      {id} {name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>NONE FLAGGED THIS SESSION</p>
              )}
            </div>
            <div className={styles.footer}>
              {storageError && (
                <p role="alert" className={styles.error}>
                  DRAFT STORAGE UNAVAILABLE · KEEP THIS WINDOW OPEN
                </p>
              )}
              {(queued || message) && (
                <p role="alert" className={styles.error}>
                  [✗] {queued ? "COULD NOT SEND. YOUR ANSWERS ARE SAVED." : message}
                </p>
              )}
              <div className={styles.actions}>
                <span aria-live="polite">ANSWERED {answeredCount(answers)}/17</span>
                <button className={styles.primary} disabled={busy}>
                  {busy ? "[ SENDING… ]" : queued ? "[ RETRY ]" : "[ SEND FEEDBACK ↵ ]"}
                </button>
              </div>
            </div>
          </form>
        </>
      )}
    </Dialog>
  );
}
