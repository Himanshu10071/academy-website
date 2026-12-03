"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";

import { refundError } from "../../lib/errors";

export function RefundNoteDialog({
  title, label, submitLabel, onSubmit, onClose, details, returnFocus, errorMessage = refundError,
}: {
  title: string;
  label: string;
  submitLabel: string;
  onSubmit: (note: string) => Promise<void>;
  onClose: () => void;
  details?: ReactNode;
  returnFocus?: RefObject<HTMLElement | null>;
  errorMessage?: (error: unknown) => string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const titleId = useId();
  const detailsId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const node = dialog.current;
    const opener = document.activeElement;
    const fallback = returnFocus?.current;
    node?.showModal();
    return () => {
      node?.close();
      requestAnimationFrame(() => {
        if (node?.isConnected) return;
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
        else if (fallback?.isConnected) fallback.focus();
      });
    };
  }, [returnFocus]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const note = String(new FormData(event.currentTarget).get("note") ?? "").trim();
    if (!note) {
      setError(`Enter the ${label.toLowerCase()}.`);
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await onSubmit(note);
      onClose();
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className={`profile-dialog refund-dialog${details ? " student-refund-dialog" : ""}`}
    aria-labelledby={titleId} aria-describedby={details ? detailsId : undefined} onCancel={(event) => {
    event.preventDefault();
    if (!submitting.current) onClose();
  }}>
    <form onSubmit={submit}>
      <h2 id={titleId}>{title}</h2>
      {details && <div id={detailsId}>{details}</div>}
      <label>{label}<textarea name="note" rows={4} maxLength={1_000} required disabled={busy} /></label>
      {error && <p role="alert" className="form-error">{error}</p>}
      <div className="actions">
        <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : submitLabel}</button>
        <button className="button button-secondary" type="button" disabled={busy} onClick={onClose}>Cancel</button>
      </div>
    </form>
  </dialog>;
}
