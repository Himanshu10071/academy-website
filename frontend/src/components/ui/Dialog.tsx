"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function Dialog({ title, onClose, children, className = "" }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return <dialog className={`academy-dialog ${className}`} ref={dialog} aria-labelledby={titleId}
    onClose={(event) => { if (!event.currentTarget.open) onClose(); }}>
    <div className="dialog-heading">
      <h2 id={titleId}>{title}</h2>
      <button className="button button-secondary" type="button" onClick={() => dialog.current?.close()}>Close</button>
    </div>
    {children}
  </dialog>;
}
