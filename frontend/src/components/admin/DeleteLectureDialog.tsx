"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type RefObject } from "react";

import { ApiError } from "../../lib/api/client";

export function DeleteLectureDialog({ name, isLastVisible, onDelete, onClose, returnFocus }: {
  name: string;
  isLastVisible: boolean;
  onDelete: () => Promise<void>;
  onClose: () => void;
  returnFocus?: RefObject<HTMLElement | null>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const element = dialog.current;
    const opener = document.activeElement;
    const fallback = returnFocus?.current;
    element?.showModal();
    return () => {
      element?.close();
      requestAnimationFrame(() => {
        if (element?.isConnected) return;
        if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
        else if (fallback?.isConnected) fallback.focus();
      });
    };
  }, [returnFocus]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await onDelete();
      onClose();
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : "Could not delete the lecture. Please try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <dialog className="profile-dialog" ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={(event) => { event.preventDefault(); if (!submitting.current) onClose(); }}>
    <form onSubmit={submit}>
      <h2 id={titleId}>Delete lecture?</h2>
      <p id={descriptionId}>“{name}” and its video will be removed. Students will lose access to this lecture.</p>
      {isLastVisible && <p>This is the last lecture students can watch in this published course.</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="actions">
        <button className="button button-secondary" type="button" disabled={busy} onClick={onClose}>Cancel</button>
        <button className="button button-danger" type="submit" disabled={busy}>{busy ? "Deleting…" : "Delete lecture"}</button>
      </div>
    </form>
  </dialog>;
}
