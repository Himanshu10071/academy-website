"use client";

import { VIDEO_CONTENT_TYPE, type AdminDemo } from "@academy/shared";
import { useRef, useState, type FormEvent } from "react";

import { useAdminCatalog } from "../../hooks/use-admin-catalog";
import { useAdminResource } from "../../hooks/use-admin-resource";
import { useCatalogImageDraft } from "../../hooks/use-catalog-image-draft";
import { useVideoUpload } from "../../hooks/use-video-upload";
import { formatDuration } from "../../lib/catalog-format";
import { AdminStatus } from "./AdminStatus";
import { CatalogImageUpload } from "./CatalogImageUpload";
import { UploadProgress } from "./UploadProgress";
import { VideoUploadField } from "./VideoUploadField";
import "../../app/admin-catalog.css";
import "../../app/admin-video.css";

export function DemosAdmin() {
  const api = useAdminCatalog();
  const { data, setData, busy, error, reload, run } = useAdminResource(api.listDemos);
  const { upload, progress } = useVideoUpload();
  const [editing, setEditing] = useState<AdminDemo>();
  const [notice, setNotice] = useState("");
  const { file: image, select: setImage, error: imageError, save: saveImage } = useCatalogImageDraft("demos");
  const [video, setVideo] = useState<File | null>(null);
  const [videoError, setVideoError] = useState("");
  const editor = useRef<HTMLElement>(null);

  function openEditor(demo?: AdminDemo) {
    setEditing(demo);
    setImage(null);
    setVideo(null);
    setVideoError("");
    requestAnimationFrame(() => editor.current?.querySelector("input")?.focus());
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const input = {
      name: String(fields.get("name")),
      description: String(fields.get("description")).trim() || null,
    };

    setNotice("");
    if (editing) {
      void run(async () => {
        const updated = await api.updateDemo(editing.id, { ...input, displayOrder: Number(fields.get("displayOrder")) });
        setData((previous) => previous?.map((demo) => demo.id === updated.id ? updated : demo)
          .sort((left, right) => left.displayOrder - right.displayOrder));
        if (image) {
          if (!await saveImage(updated.id)) return;
          updateImage(updated.id, true);
        }
        setEditing(undefined);
        setNotice("Demo saved.");
      });
      return;
    }

    if (!video) return;
    void run(async () => {
      let demoId = "";
      setVideoError("");
      try {
        await upload(video, (duration) => api.startDemoUpload({ ...input, thumbnailUrl: null, duration, contentType: VIDEO_CONTENT_TYPE }),
          async (id) => { demoId = id; });
      } catch (failure) {
        setVideoError(failure instanceof Error ? failure.message : "Could not upload the demo. Try again.");
        return;
      }
      setVideo(null);
      if (image && !await saveImage(demoId)) {
        const demos = await api.listDemos().catch(() => null);
        if (demos) setData(demos);
        else reload();
        const draft = demos?.find((demo) => demo.id === demoId);
        setEditing(draft);
        if (!draft) form.reset();
        setNotice(draft ? "The video was saved. Retry the thumbnail in this editor." : "The video was saved. Open the demo editor to retry the thumbnail.");
        return;
      }
      form.reset();
      setNotice("Demo uploaded. You can publish it from the list.");
      reload();
    });
  }

  function updateImage(id: string, uploaded: boolean) {
    setEditing((current) => current?.id === id ? { ...current, thumbnailUrl: null, hasUploadedImage: uploaded } : current);
    setData((previous) => previous?.map((item) => item.id === id
      ? { ...item, thumbnailUrl: null, hasUploadedImage: uploaded } : item));
  }

  function publish(demo: AdminDemo) {
    setNotice("");
    void run(async () => {
      const saved = await api.publishDemo(demo.id, !demo.isPublished);
      setData((previous) => previous?.map((item) => item.id === saved.id ? saved : item));
      if (editing?.id === saved.id) setEditing(saved);
      setNotice(saved.isPublished ? "Demo published." : "Demo unpublished.");
    });
  }

  return (
    <>
      <div className="admin-heading admin-page-title">
        <div><h1>Free demos</h1><p>Manage standalone videos available to visitors.</p></div>
        {data && <button className="button button-primary" type="button" disabled={busy} onClick={() => openEditor()}>Add demo</button>}
      </div>
      <AdminStatus error={error} loading={!data} retry={reload} />
      {notice && <p role="status">{notice}</p>}
      {data && <div className="admin-grid admin-catalog-grid">
        <section className="admin-panel">
          <h2>Demo list</h2>
          {!data.length && <p>No demos yet. Upload an MP4 to add one.</p>}
          <ul className="admin-list admin-records">{data.map((demo) => <li key={demo.id}>
            <div>
              <strong className="admin-record-name">{demo.name}</strong>
              <p className="course-list-meta">
                <span className={demo.isPublished ? "catalog-status" : "catalog-status catalog-status-neutral"}>{demo.isPublished ? "Published" : "Draft"}</span>
                <span>Order {demo.displayOrder} · {formatDuration(demo.duration)}</span>
              </p>
              {!demo.isPublished && !demo.hasUploadedImage && <p>Upload a thumbnail to publish.</p>}
            </div>
            <div className="actions">
              <button className="button button-secondary" type="button" disabled={busy} onClick={() => openEditor(demo)}>Edit</button>
              <button className="button button-quiet" type="button" disabled={busy || (!demo.isPublished && !demo.hasUploadedImage)} onClick={() => publish(demo)}>{demo.isPublished ? "Unpublish" : "Publish"}</button>
            </div>
          </li>)}</ul>
        </section>
        <section className="admin-panel" ref={editor}>
          <h2>{editing ? "Edit demo" : "Upload a demo"}</h2>
          <p className="admin-form-copy">{editing ? "Lower display numbers appear earlier on the homepage." : "The demo stays a draft until you publish it."}</p>
          <form key={editing?.id ?? "new"} className="admin-form" onSubmit={save}>
            <fieldset disabled={busy}>
              <label>Name<input name="name" defaultValue={editing?.name} required maxLength={150} /></label>
              <label>Description<textarea name="description" defaultValue={editing?.description ?? ""} rows={3} maxLength={10000} /></label>
              <CatalogImageUpload kind="demos" file={image} onFile={setImage} saving={busy}
                uploadError={imageError}
                record={editing ? { id: editing.id, visible: editing.isPublished, hasImage: editing.hasUploadedImage || Boolean(editing.thumbnailUrl) } : undefined}
                onChange={() => { if (editing) updateImage(editing.id, false); }} />
              {editing
                ? <label>Display order<input name="displayOrder" type="number" min={0} max={2_147_483_647} step={1} defaultValue={editing.displayOrder} required /></label>
                : <VideoUploadField label="MP4 video" name={video?.name} disabled={busy}
                    status={video && !busy && !videoError ? "Ready to upload" : undefined} error={videoError}
                    actions={video && videoError ? <button className="button button-primary" type="submit">Retry demo upload</button> : undefined}
                    onFile={(file) => { setVideo(file); setVideoError(""); }}
                    onClear={video ? () => { setVideo(null); setVideoError(""); } : undefined}>
                    {video && (busy || videoError) && <UploadProgress progress={progress} />}
                  </VideoUploadField>}
              <div className="actions">
                {(editing || !videoError) && <button className="button button-primary" type="submit" disabled={!editing && !video}>
                  {busy && image ? "Saving demo and image…" : editing ? "Save demo" : "Upload demo"}
                </button>}
                {editing && <button className="button button-secondary" type="button" onClick={() => openEditor()}>Cancel</button>}
              </div>
            </fieldset>
          </form>
        </section>
      </div>}
    </>
  );
}
