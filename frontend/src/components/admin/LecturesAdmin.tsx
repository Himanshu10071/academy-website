"use client";

import { VIDEO_STATUS, type AdminLecture } from "@academy/shared";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

import { useAdminCatalog } from "../../hooks/use-admin-catalog";
import { useAdminResource } from "../../hooks/use-admin-resource";
import { isLectureUploadActive, useLectureUpload } from "../../hooks/use-lecture-upload";
import { getLecturePreview } from "../../lib/api/playback";
import { formatDuration } from "../../lib/catalog-format";
import { useAccount } from "../layout/AccountProvider";
import { PlaybackVideo } from "../player/PlaybackVideo";
import { AdminStatus } from "./AdminStatus";
import { DeleteLectureDialog } from "./DeleteLectureDialog";
import { UploadProgress } from "./UploadProgress";
import { VideoUploadField } from "./VideoUploadField";
import "../../app/admin-catalog.css";
import "../../app/admin-video.css";

function closeActions(button: HTMLButtonElement) {
  const menu = button.closest("details");
  menu?.removeAttribute("open");
  menu?.querySelector("summary")?.focus();
}

export function LecturesAdmin({ courseId }: { courseId: string }) {
  const { token, userId } = useAccount();
  const api = useAdminCatalog();
  const load = useCallback(async () => {
    const [course, lectures] = await Promise.all([api.getCourse(courseId), api.listLectures(courseId)]);
    return { course, lectures };
  }, [api, courseId]);
  const { data, setData, busy: saving, error, reload, run } = useAdminResource(load);
  const { status: uploadStatus, upload, forget } = useLectureUpload(userId, courseId);
  const busy = saving || isLectureUploadActive(uploadStatus);
  const previousUpload = useRef(uploadStatus);
  const [editing, setEditing] = useState<AdminLecture>();
  const [deleting, setDeleting] = useState<AdminLecture>();
  const [previewId, setPreviewId] = useState<string>();
  const [notice, setNotice] = useState("");
  const [video, setVideo] = useState<File | null>(null);
  const orderHeading = useRef<HTMLHeadingElement>(null);
  const uploadForm = useRef<HTMLFormElement>(null);
  const lectures = data?.lectures;

  useEffect(() => {
    if (previousUpload.current !== uploadStatus && (uploadStatus?.phase === "ready" || uploadStatus?.phase === "failed")) reload();
    previousUpload.current = uploadStatus;
  }, [reload, uploadStatus]);

  function uploadLecture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    if (!video) return;
    const name = String(new FormData(form).get("name"));

    setNotice("");
    void upload(video, name).then(resetAfterUpload);
  }

  function resetAfterUpload(ready: boolean) {
    if (ready) {
      uploadForm.current?.reset();
      setVideo(null);
    }
  }

  function saveLecture(lecture: AdminLecture, updates: { name?: string; isHidden?: boolean }) {
    setNotice("");
    void run(async () => {
      const saved = await api.updateLecture(lecture.id, updates);
      setData((previous) => previous && { ...previous, lectures: previous.lectures.map((item) => item.id === saved.id ? saved : item) });
      setEditing(undefined);
    });
  }

  function move(index: number, direction: -1 | 1) {
    if (!lectures) return;
    const ids = lectures.map((item) => item.id);
    const position = index + direction;
    if (position < 0 || position >= ids.length) return;
    [ids[index], ids[position]] = [ids[position], ids[index]];

    setNotice("");
    void run(async () => {
      const ordered = await api.orderLectures(courseId, ids);
      setData((previous) => previous && { ...previous, lectures: ordered });
    });
  }

  async function deleteLecture(lecture: AdminLecture) {
    const remaining = await api.deleteLecture(lecture.id);
    setData((previous) => previous && { ...previous, lectures: remaining });
    if (previewId === lecture.id) setPreviewId(undefined);
    forget(lecture.id);
    setNotice(`${lecture.name} deleted.`);
  }

  const uploading = uploadStatus?.phase === "uploading" || uploadStatus?.phase === "confirming" ? uploadStatus : undefined;
  const uploadProgress = uploading && <UploadProgress progress={uploading.progress}
    label={uploading.phase === "confirming" ? "Confirming upload" : uploading.restarted ? "Uploading again" : "Still uploading"} />;
  const failed = uploadStatus?.phase === "failed" ? uploadStatus : undefined;
  const jobInList = lectures?.some((lecture) => lecture.id === uploadStatus?.lectureId);
  const retry = failed && <button className="button button-secondary" type="button" disabled={busy}
    onClick={() => void failed.retry().then(resetAfterUpload)}>Retry upload</button>;

  return (
    <>
      <Link className="catalog-back" href={`/admin/courses/${courseId}`}>← Edit course</Link>
      <div className="admin-heading admin-page-title">
        <div><h1>Lectures</h1>{data && <p>{data.course.name}</p>}</div>
        {data && <a className="button button-primary" href="#lecture-upload">Upload lecture</a>}
      </div>
      <AdminStatus error={error} loading={!data} retry={reload} />
      {notice && <p role="status">{notice}</p>}
      {data && <div className="admin-grid admin-catalog-grid admin-video-grid">
        <section className="admin-panel">
          <h2 className="lecture-order" tabIndex={-1} ref={orderHeading}>Lecture order</h2>
          {!data.lectures.length && <p>No lectures yet. Upload an MP4 to add the first lecture.</p>}
          <ol className="admin-list admin-records">{data.lectures.map((lecture, index) => <li key={lecture.id}>
            <div>
              <strong className="admin-record-name">{lecture.lectureNumber}. {lecture.name}</strong>
              <p className="course-list-meta">
                <span className={lecture.isHidden ? "catalog-status catalog-status-neutral" : "catalog-status"}>{lecture.isHidden ? "Hidden" : "Visible"}</span>
                {uploading?.lectureId !== lecture.id && <span>{lecture.videoStatus === VIDEO_STATUS.READY
                  ? `Ready · ${formatDuration(lecture.duration)}`
                  : lecture.videoStatus === VIDEO_STATUS.UPLOADED ? "Awaiting upload confirmation" : "Processing"}</span>}
              </p>
            </div>
            <div className="actions">
              {lecture.videoStatus === VIDEO_STATUS.READY && <button className="button button-secondary" type="button"
                aria-label={`${previewId === lecture.id ? "Close preview for" : "Preview"} ${lecture.name}`}
                aria-expanded={previewId === lecture.id}
                aria-controls={previewId === lecture.id ? `preview-${lecture.id}` : undefined}
                onClick={() => setPreviewId(previewId === lecture.id ? undefined : lecture.id)}>
                {previewId === lecture.id ? "Close preview" : "Preview"}
              </button>}
              {editing?.id === lecture.id ? <form className="actions lecture-rename-form" onSubmit={(event) => {
                event.preventDefault();
                saveLecture(lecture, { name: String(new FormData(event.currentTarget).get("name")) });
              }}>
                <label>Lecture name<input id={`rename-${lecture.id}`} name="name" defaultValue={lecture.name} required maxLength={150} /></label>
                <button className="button button-primary" type="submit" disabled={busy}>Save</button>
                <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEditing(undefined)}>Cancel</button>
              </form>
              : <>
                <button className="button button-secondary" type="button" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${lecture.name} up`}>↑</button>
                <button className="button button-secondary" type="button" disabled={busy || index === data.lectures.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${lecture.name} down`}>↓</button>
                <details className="lecture-actions" onKeyDown={(event) => {
                  if (event.key !== "Escape" || !event.currentTarget.open) return;
                  event.currentTarget.open = false;
                  event.currentTarget.querySelector("summary")?.focus();
                }}>
                  <summary className="button button-secondary" aria-label={`More actions for ${lecture.name}`}>More</summary>
                  <div className="lecture-actions-panel">
                    <button className="button button-quiet" type="button" disabled={busy} onClick={(event) => {
                      closeActions(event.currentTarget);
                      setEditing(lecture);
                      requestAnimationFrame(() => document.getElementById(`rename-${lecture.id}`)?.focus());
                    }}>Rename</button>
                    <button className="button button-quiet" type="button" disabled={busy} onClick={(event) => {
                      closeActions(event.currentTarget);
                      saveLecture(lecture, { isHidden: !lecture.isHidden });
                    }}>{lecture.isHidden ? "Unhide" : "Hide"}</button>
                    <button className="button button-quiet lecture-delete" type="button" disabled={busy}
                      aria-label={`Delete ${lecture.name}`} onClick={(event) => {
                        closeActions(event.currentTarget);
                        setDeleting(lecture);
                      }}>Delete</button>
                  </div>
                </details>
              </>}
            </div>
            {(lecture.videoStatus === VIDEO_STATUS.UPLOADED || uploading?.lectureId === lecture.id || failed?.lectureId === lecture.id) &&
              <div className="lecture-recovery">
                <VideoUploadField label={`Reselect MP4 for ${lecture.name}`} disabled={busy}
                  name={(uploading?.lectureId === lecture.id || failed?.lectureId === lecture.id) ? uploadStatus?.fileName : undefined}
                  error={failed?.lectureId === lecture.id ? failed.message : undefined}
                  actions={failed?.lectureId === lecture.id ? retry : undefined}
                  onFile={(file) => { void upload(file, lecture.name, lecture.id); }}>
                  {uploading?.lectureId === lecture.id && uploadProgress}
                </VideoUploadField>
              </div>}
            {token && previewId === lecture.id && lecture.videoStatus === VIDEO_STATUS.READY &&
              <section className="admin-lecture-preview" id={`preview-${lecture.id}`} aria-labelledby={`preview-heading-${lecture.id}`}>
                <h3 id={`preview-heading-${lecture.id}`}>Preview {lecture.name}</h3>
                <PlaybackVideo label={`${lecture.name} preview video`} load={(signal) => getLecturePreview(lecture.id, token, signal)} />
              </section>}
          </li>)}</ol>
        </section>
        <section className="admin-panel" id="lecture-upload">
          <h2>Upload a lecture</h2>
          <p className="admin-form-copy">Choose an MP4. Preview becomes available once the upload is confirmed.</p>
          {uploading?.phase === "uploading" && uploading.recoverable === false &&
            <p role="status">Keep this tab open. The browser could not save the video locally for recovery.</p>}
          {uploadStatus?.phase === "ready" && <p role="status">{uploadStatus.name} uploaded and ready.</p>}
          <form className="admin-form" ref={uploadForm} onSubmit={uploadLecture}>
            <fieldset disabled={busy}>
              <label>Lecture name<input name="name" required maxLength={150} /></label>
              <VideoUploadField label="MP4 video" disabled={busy}
                name={video?.name ?? (!jobInList ? (uploading ?? failed)?.fileName : undefined)}
                status={video && !uploading && !failed ? "Ready to upload" : undefined}
                error={!jobInList ? failed?.message : undefined}
                actions={!jobInList ? retry : undefined}
                onFile={setVideo} onClear={video ? () => setVideo(null) : undefined}>
                {!jobInList && uploadProgress}
              </VideoUploadField>
              <button className="button button-primary" type="submit" disabled={!video}>{busy ? "Working…" : "Upload lecture"}</button>
            </fieldset>
          </form>
        </section>
      </div>}
      {deleting && data && <DeleteLectureDialog name={deleting.name} returnFocus={orderHeading}
        isLastVisible={data.course.isPublished && !deleting.isHidden && deleting.videoStatus === VIDEO_STATUS.READY
          && data.lectures.filter((lecture) => !lecture.isHidden && lecture.videoStatus === VIDEO_STATUS.READY).length === 1}
        onDelete={() => deleteLecture(deleting)} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
