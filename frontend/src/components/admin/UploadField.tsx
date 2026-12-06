"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import "../../app/upload-field.css";

export function UploadField({ label, accept, kind, name, status, preview, disabled, onSelect, onClear, actions, children, error }: {
  label: string;
  accept: string;
  kind: "image" | "video";
  name?: string;
  status?: string;
  preview?: ReactNode;
  disabled?: boolean;
  onSelect: (files: FileList) => void;
  onClear?: () => void;
  actions?: ReactNode;
  children?: ReactNode;
  error?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const [dragging, setDragging] = useState(false);
  const browse = () => input.current?.click();
  const icon = <svg aria-hidden="true" viewBox="0 0 48 48" width="32" height="32" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {kind === "video" && name
      ? <><rect x="7" y="11" width="34" height="26" rx="4" /><path d="m21 18 9 6-9 6z" /></>
      : <path d="M13 34a9 9 0 1 1 1-18 11 11 0 0 1 21 3 7.5 7.5 0 0 1 1 15M24 39V24m-6 6 6-6 6 6" />}
  </svg>;

  return <div className="upload-field full-field" role="group" aria-labelledby={labelId}>
    <span id={labelId} className="upload-field-label">{label}</span>
    <input ref={input} type="file" hidden accept={accept} aria-labelledby={labelId} disabled={disabled}
      onChange={(event) => {
        if (event.currentTarget.files?.length) onSelect(event.currentTarget.files);
        event.currentTarget.value = "";
      }} />
    <div className="upload-field-box" data-kind={kind} data-dragging={dragging} data-filled={Boolean(name)}
      onDragOver={(event) => {
        event.preventDefault();
        const blocked = disabled || input.current?.matches(":disabled");
        event.dataTransfer.dropEffect = blocked ? "none" : "copy";
        if (!blocked) setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!disabled && !input.current?.matches(":disabled") && event.dataTransfer.files.length) onSelect(event.dataTransfer.files);
      }}>
      {name ? <>
        <div className="upload-file-row">
          <div className="upload-file-preview">{preview ?? icon}</div>
          <div className="upload-file-info">
            <strong title={name}>{name}</strong>
            {status && <span role="status">{status}</span>}
          </div>
        </div>
        {children}
        {(!disabled || actions) && <div className="upload-file-actions">
          <button className="button button-secondary" type="button" disabled={disabled} onClick={browse}>
            {onClear ? "Change" : "Replace"}
          </button>
          {onClear && <button className="button button-quiet upload-file-clear" type="button" disabled={disabled} onClick={onClear}>Clear</button>}
          {actions}
        </div>}
      </> : <button type="button" className="upload-file-browse" disabled={disabled}
        aria-label={`Browse for ${label.toLowerCase()}`} onClick={browse}>
        {icon}
        <span>Drag and drop {kind === "image" ? "an image" : "an MP4"}, or <strong>browse files</strong></span>
      </button>}
      {error && <p role="alert" className="upload-field-error">{error}</p>}
    </div>
  </div>;
}
