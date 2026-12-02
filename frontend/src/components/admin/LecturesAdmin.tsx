"use client";

import { VIDEO_CONTENT_TYPE, VIDEO_STATUS, type AdminLecture } from "@academy/shared";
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
  const lectures = data?.lectures;

  useEffect(() => {
    if (previousUpload.current !== uploadStatus && (uploadStatus?.phase === "ready" || uploadStatus?.phase === "failed")) reload();
    previousUpload.current = uploadStatus;
  }, [reload, uploadStatus]);

  function uploadLecture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const file = (form.elements.namedItem("video") as HTMLInputElement).files?.[0];
    if (!file) return;
    const name = String(new FormData(form).get("name"));

    setNotice("");
    void upload(file, name).then((ready) => { if (ready) form.reset(); });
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

  return (
    <>
      <Link className="catalog-back" href={`/admin/courses/${courseId}`}>← Edit course</Link>
      <h1>{data ? `${data.course.name} lectures` : "Lectures"}</h1>
      <AdminStatus error={error} loading={!data} retry={reload} />
      {notice && <p role="status">{notice}</p>}
      {data && <div className="admin-grid">
        <section className="admin-panel">
          <h2>Upload a lecture</h2>
          {uploading?.phase === "uploading" && uploading.recoverable === false &&
            <p role="status">Keep this tab open. The browser could not save the video locally for recovery.</p>}
          {uploadStatus?.phase === "ready" && <p role="status">{uploadStatus.name} uploaded and ready.</p>}
          <form className="admin-form" onSubmit={uploadLecture}>
            {uploadStatus?.phase === "failed" && <div>
              <p role="alert">{uploadStatus.name}: {uploadStatus.message}</p>
              <button className="button button-secondary" type="button" disabled={busy} onClick={(event) => {
                const form = event.currentTarget.form;
                void uploadStatus.retry().then((ready) => { if (ready) form?.reset(); });
              }}>Retry upload</button>
            </div>}
            <fieldset disabled={busy}>
              <label>Lecture name<input name="name" required maxLength={150} /></label>
              <label>MP4 video<input name="video" type="file" accept={VIDEO_CONTENT_TYPE} required /></label>
              {uploading && !lectures?.some((lecture) => lecture.id === uploading.lectureId) && uploadProgress}
              <button className="button button-primary" type="submit">{busy ? "Working…" : "Upload lecture"}</button>
            </fieldset>
          </form>
        </section>
        <section className="admin-panel">
          <h2>Lecture order</h2>
          {!data.lectures.length && <p>No lectures yet.</p>}
          <ol className="admin-list">{data.lectures.map((lecture, index) => <li key={lecture.id}>
            <div>
              <strong>{lecture.lectureNumber}. {lecture.name}</strong>
              <p>{lecture.isHidden ? "Hidden" : "Visible"}{uploading?.lectureId !== lecture.id && <> · {lecture.videoStatus === VIDEO_STATUS.READY
                ? formatDuration(lecture.duration)
                : lecture.videoStatus === VIDEO_STATUS.UPLOADED ? "Awaiting upload confirmation" : lecture.videoStatus}</>}</p>
              {uploading?.lectureId === lecture.id && uploadProgress}
            </div>
            <div className="actions">
              {lecture.videoStatus === VIDEO_STATUS.READY && <button className="button button-secondary" type="button"
                aria-label={`${previewId === lecture.id ? "Close preview for" : "Preview"} ${lecture.name}`}
                aria-expanded={previewId === lecture.id}
                aria-controls={previewId === lecture.id ? `preview-${lecture.id}` : undefined}
                onClick={() => setPreviewId(previewId === lecture.id ? undefined : lecture.id)}>
                {previewId === lecture.id ? "Close preview" : "Preview"}
              </button>}
              {editing?.id === lecture.id ? <form className="actions" onSubmit={(event) => {
                event.preventDefault();
                saveLecture(lecture, { name: String(new FormData(event.currentTarget).get("name")) });
              }}>
                <label>Lecture name<input name="name" defaultValue={lecture.name} required maxLength={150} /></label>
                <button className="button button-primary" type="submit" disabled={busy}>Save</button>
                <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEditing(undefined)}>Cancel</button>
              </form>
              : <>
                {lecture.videoStatus === VIDEO_STATUS.UPLOADED && lecture.id !== uploadStatus?.lectureId &&
                  <label>Reselect MP4 for {lecture.name}<input type="file" accept={VIDEO_CONTENT_TYPE} disabled={busy} onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (file) void upload(file, lecture.name, lecture.id);
                  }} /></label>}
                <button className="button button-secondary" type="button" disabled={busy || index === 0} onClick={() => move(index, -1)} aria-label={`Move ${lecture.name} up`}>↑</button>
                <button className="button button-secondary" type="button" disabled={busy || index === data.lectures.length - 1} onClick={() => move(index, 1)} aria-label={`Move ${lecture.name} down`}>↓</button>
                <button className="button button-secondary" type="button" disabled={busy} onClick={() => setEditing(lecture)}>Rename</button>
                <button className="button button-quiet" type="button" disabled={busy}
                  onClick={() => saveLecture(lecture, { isHidden: !lecture.isHidden })}>{lecture.isHidden ? "Unhide" : "Hide"}</button>
                <button className="button button-quiet" type="button" disabled={busy}
                  aria-label={`Delete ${lecture.name}`} onClick={() => setDeleting(lecture)}>Delete</button>
              </>}
            </div>
            {token && previewId === lecture.id && lecture.videoStatus === VIDEO_STATUS.READY &&
              <section className="admin-lecture-preview" id={`preview-${lecture.id}`} aria-labelledby={`preview-heading-${lecture.id}`}>
                <h3 id={`preview-heading-${lecture.id}`}>Preview {lecture.name}</h3>
                <PlaybackVideo label={`${lecture.name} preview video`} load={(signal) => getLecturePreview(lecture.id, token, signal)} />
              </section>}
          </li>)}</ol>
        </section>
      </div>}
      {deleting && data && <DeleteLectureDialog name={deleting.name}
        isLastVisible={data.course.isPublished && !deleting.isHidden && deleting.videoStatus === VIDEO_STATUS.READY
          && data.lectures.filter((lecture) => !lecture.isHidden && lecture.videoStatus === VIDEO_STATUS.READY).length === 1}
        onDelete={() => deleteLecture(deleting)} onClose={() => setDeleting(undefined)} />}
    </>
  );
}
