"use client";

import { CATALOG_IMAGE_MAX_BYTES, CATALOG_IMAGE_TYPES, type CatalogImageKind } from "@academy/shared";
import { useEffect, useRef, useState } from "react";

import { useAdminCatalog } from "../../hooks/use-admin-catalog";
import { UploadField } from "./UploadField";

export function CatalogImageUpload({ kind, record, file, saving, uploadError, onFile, onChange }: {
  kind: CatalogImageKind;
  record?: { id: string; visible: boolean; hasImage: boolean };
  file: File | null;
  saving?: boolean;
  uploadError?: string;
  onFile: (file: File | null) => void;
  onChange: () => void;
}) {
  const api = useAdminCatalog();
  const pending = useRef(false);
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
  const clear = () => { onFile(null); setError(""); setNotice(""); };
  return <div className="full-field catalog-image-upload" data-photo={kind === "teachers"}>
    <UploadField label={label} kind="image" accept={CATALOG_IMAGE_TYPES.join(",")}
      name={file?.name ?? (hasImage ? "Current image" : undefined)}
      status={file ? saving ? "Saving image…" : uploadError ? "Upload failed" : "Ready to save" : undefined}
      disabled={busy || saving}
      error={error || (file ? uploadError : undefined)}
      onSelect={select}
      onClear={file ? clear : undefined}
      preview={imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt={file ? "Selected image preview" : "Current image"} referrerPolicy="no-referrer" />
      ) : undefined}
      actions={file && uploadError ?
        <button className="button button-secondary" type="submit" disabled={busy || saving}>Retry image upload</button>
        : !file && hasImage && !record?.visible ?
        <button className="button button-quiet upload-file-remove" type="button" disabled={busy || saving}
          onClick={() => void removeImage()}>{busy ? "Removing…" : "Remove image"}</button> : undefined}
    />
    {notice && <p role="status">{notice}</p>}
  </div>;
}
