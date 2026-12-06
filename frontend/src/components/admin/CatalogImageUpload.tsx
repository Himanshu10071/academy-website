"use client";

import { CATALOG_IMAGE_MAX_BYTES, CATALOG_IMAGE_TYPES, type CatalogImageKind } from "@academy/shared";
import { useEffect, useId, useRef, useState } from "react";

import { useAdminCatalog } from "../../hooks/use-admin-catalog";
import "../../app/catalog-image-upload.css";

export function CatalogImageUpload({ kind, record, file, onFile, onChange }: {
  kind: CatalogImageKind;
  record?: { id: string; visible: boolean; hasImage: boolean };
  file: File | null;
  onFile: (file: File | null) => void;
  onChange: () => void;
}) {
  const api = useAdminCatalog();
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);
  const labelId = useId();
  const hintId = useId();
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<{ file: File; url: string }>();
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const id = record?.id;
  const hasImage = record?.hasImage;
  const label = kind === "teachers" ? "Teacher photo" : "Thumbnail";

  useEffect(() => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPreview({ file, url: reader.result });
    };
    reader.readAsDataURL(file);
    return () => {
      reader.onload = null;
      if (reader.readyState === FileReader.LOADING) reader.abort();
    };
  }, [file]);

  useEffect(() => {
    if (!id || !hasImage) return;
    const controller = new AbortController();
    void api.getImage(kind, id, controller.signal).then(({ url }) => setSaved(url)).catch(() => {
      if (!controller.signal.aborted) setError("Could not load the current image preview.");
    });
    return () => controller.abort();
  }, [api, hasImage, id, kind]);

  function select(files: FileList | null) {
    if (!files?.length) return;
    setNotice("");
    if (files.length !== 1 || !CATALOG_IMAGE_TYPES.some((type) => type === files[0].type) ||
      files[0].size === 0 || files[0].size > CATALOG_IMAGE_MAX_BYTES) {
      setError("Choose one JPEG, PNG, or WebP image up to 2 MB.");
      return;
    }
    setError("");
    onFile(files[0]);
  }

  async function removeImage() {
    if (!id || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api.removeImage(kind, id);
      setSaved(null);
      onChange();
      setNotice("Image removed.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save the image. Try again.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const imageUrl = file ? (preview?.file === file ? preview.url : null) : hasImage ? saved : null;
  return <div className="catalog-image-field full-field" role="group" aria-labelledby={labelId}>
    <span id={labelId} className="catalog-image-label">{label}</span>
    <input ref={input} type="file" hidden accept={CATALOG_IMAGE_TYPES.join(",")}
      onChange={(event) => { select(event.currentTarget.files); event.currentTarget.value = ""; }} />
    <button type="button" className="catalog-image-drop" data-dragging={dragging} disabled={busy}
      aria-label={`Browse for ${label.toLowerCase()}`} aria-describedby={hintId}
      onClick={() => input.current?.click()}
      onDragOver={(event) => {
        event.preventDefault();
        if (!event.currentTarget.matches(":disabled")) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        if (!event.currentTarget.matches(":disabled")) select(event.dataTransfer.files);
      }}>
      <svg aria-hidden="true" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 34a9 9 0 1 1 1-18 11 11 0 0 1 21 3 7.5 7.5 0 0 1 1 15M24 39V24m-6 6 6-6 6 6" />
      </svg>
      <span>Drag and drop an image, or <strong>browse files</strong></span>
      <small id={hintId}>JPEG, PNG, or WebP · Up to 2 MB</small>
    </button>
    {imageUrl && <div className="catalog-image-selection">
      {/* The source can be a local file, a legacy URL, or a temporary S3 URL. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageUrl} alt={file ? "Selected image preview" : "Current image"} referrerPolicy="no-referrer" />
      {file && <span>{file.name}</span>}
    </div>}
    {(file || (hasImage && !record?.visible)) && <div className="actions">
      {file && <button className="button button-quiet" type="button" disabled={busy} onClick={() => {
        onFile(null); setError(""); setNotice("");
      }}>Clear selection</button>}
      {!file && hasImage && <button className="button button-quiet" type="button" disabled={busy}
        onClick={() => void removeImage()}>{busy ? "Removing…" : "Remove image"}</button>}
    </div>}
    {file && <small>The image uploads when you save.</small>}
    {error && <p role="alert" className="catalog-image-error">{error}</p>}
    {notice && <p role="status">{notice}</p>}
  </div>;
}
