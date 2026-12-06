"use client";

import { ERROR_CODE, VIDEO_CONTENT_TYPE } from "@academy/shared";
import { useEffect, useSyncExternalStore } from "react";

import { adminCatalog } from "../lib/api/catalog";
import { ApiError } from "../lib/api/client";
import { clearSavedLectureUpload, getSavedLectureUpload, saveLectureUpload } from "../lib/lecture-upload-storage";
import { getSupabaseBrowser } from "../lib/supabase-browser";
import { putVideo, readVideoDuration, VideoUploadError } from "../lib/video-upload";

type UploadStatus = { name: string; fileName: string; lectureId?: string } & (
  | { phase: "uploading"; progress: number; restarted?: boolean; recoverable?: boolean }
  | { phase: "confirming"; progress: number }
  | { phase: "ready" }
  | { phase: "failed"; message: string; retry: () => Promise<boolean> }
);

// The request belongs to the browser tab, even when the lecture page unmounts.
const uploads = new Map<string, UploadStatus>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function setUpload(key: string, status?: UploadStatus) {
  if (status) uploads.set(key, status);
  else uploads.delete(key);
  for (const listener of listeners) listener();
}

export function isLectureUploadActive(status: UploadStatus | undefined) {
  return status?.phase === "uploading" || status?.phase === "confirming";
}

async function catalogForAdmin(adminId: string) {
  const { data: { session } } = await getSupabaseBrowser().auth.getSession();
  if (!session || session.user.id !== adminId) {
    throw new VideoUploadError("Sign in with the admin account that started this upload.");
  }
  return adminCatalog(session.access_token);
}

async function withUploadLock(key: string, work: () => Promise<boolean>): Promise<boolean> {
  if (!navigator.locks) return work();
  return await navigator.locks.request(`lecture-upload:${key}`, { ifAvailable: true }, (lock) => lock ? work() : false);
}

type LectureUploadJob = { file: File; name: string; lectureId?: string; duration?: number; saved?: boolean };

async function uploadLecture(key: string, adminId: string, courseId: string, job: LectureUploadJob): Promise<boolean> {
  if (isLectureUploadActive(uploads.get(key))) return false;
  const { file, name } = job;
  const fileName = file.name;
  const restarted = Boolean(job.lectureId);
  setUpload(key, { name, fileName, lectureId: job.lectureId, phase: "uploading", progress: 0, restarted });

  async function finish(lectureId: string) {
    await clearSavedLectureUpload(key).catch(() => {});
    setUpload(key, { name, fileName, lectureId, phase: "ready" });
    return true;
  }

  try {
    const duration = job.duration ??= await readVideoDuration(file);
    const api = await catalogForAdmin(adminId);
    if (job.lectureId) {
      try {
        await api.confirmLectureUpload(job.lectureId, duration);
        return await finish(job.lectureId);
      } catch (error) {
        if (!(error instanceof ApiError) || error.failure.code !== ERROR_CODE.UPLOAD_NOT_FOUND) throw error;
      }
    }

    const target = job.lectureId ? await api.renewLectureUpload(job.lectureId)
      : await api.startLectureUpload({ courseId, name, contentType: VIDEO_CONTENT_TYPE });
    const lectureId = job.lectureId = target.id;
    const recoverable = job.saved = job.saved || await saveLectureUpload(key, { lectureId, name, duration, file }).then(() => true, () => false);
    const reportProgress = (progress: number) => setUpload(key, { name, fileName, lectureId, phase: "uploading", progress, restarted, recoverable });
    reportProgress(0);
    await putVideo(target, file, reportProgress);
    setUpload(key, { name, fileName, lectureId, phase: "confirming", progress: 100 });
    const currentApi = await catalogForAdmin(adminId);
    await currentApi.confirmLectureUpload(lectureId, duration);
    return await finish(lectureId);
  } catch (error) {
    if (job.lectureId && error instanceof ApiError && error.failure.code === ERROR_CODE.NOT_FOUND) {
      await clearSavedLectureUpload(key).catch(() => {});
      setUpload(key);
      return false;
    }
    const message = error instanceof ApiError || error instanceof VideoUploadError
      ? error.message : "Could not finish the lecture upload. Please try again.";
    setUpload(key, { name, fileName, lectureId: job.lectureId, phase: "failed", message,
      retry: () => withUploadLock(key, () => uploadLecture(key, adminId, courseId, job)) });
    return false;
  }
}

export function useLectureUpload(adminId: string | undefined, courseId: string) {
  const key = `${adminId}:${courseId}`;
  const status = useSyncExternalStore(subscribe, () => adminId ? uploads.get(key) : undefined, () => undefined);

  useEffect(() => {
    if (!adminId || uploads.has(key)) return;
    void getSavedLectureUpload(key).then((saved) => {
      if (saved && !uploads.has(key)) return withUploadLock(key, () => uploadLecture(key, adminId, courseId, { ...saved, saved: true }));
    }).catch(() => {});
  }, [adminId, courseId, key]);

  function upload(file: File, name: string, lectureId?: string) {
    if (!adminId) return Promise.resolve(false);
    return withUploadLock(key, () => uploadLecture(key, adminId, courseId, { file, name, lectureId }));
  }

  function forget(lectureId: string) {
    const current = uploads.get(key);
    if (current?.lectureId === lectureId && !isLectureUploadActive(current)) {
      setUpload(key);
      void clearSavedLectureUpload(key).catch(() => {});
    }
  }

  return { status, upload, forget };
}
