"use client";

import { VIDEO_CONTENT_TYPE, type UploadTarget } from "@academy/shared";
import { useSyncExternalStore } from "react";

import { adminCatalog } from "../lib/api/catalog";
import { ApiError } from "../lib/api/client";
import { getSupabaseBrowser } from "../lib/supabase-browser";
import { putVideo, readVideoDuration, VideoUploadError } from "../lib/video-upload";

type UploadStatus = { name: string; lectureId?: string } & (
  | { phase: "uploading" | "confirming"; progress: number }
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

function setUpload(key: string, status: UploadStatus) {
  uploads.set(key, status);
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

export function useLectureUpload(adminId: string | undefined, courseId: string) {
  const key = `${adminId}:${courseId}`;
  const status = useSyncExternalStore(subscribe, () => adminId ? uploads.get(key) : undefined, () => undefined);

  async function upload(file: File, name: string) {
    if (!adminId) return false;
    const owner = adminId;
    let duration: number | undefined;
    let target: UploadTarget | undefined;
    let transferred = false;

    async function attempt(): Promise<boolean> {
      if (isLectureUploadActive(uploads.get(key))) return false;
      setUpload(key, { name, lectureId: target?.id, phase: transferred ? "confirming" : "uploading", progress: transferred ? 100 : 0 });
      try {
        duration ??= await readVideoDuration(file);
        if (!target) {
          const api = await catalogForAdmin(owner);
          target = await api.startLectureUpload({ courseId, name, contentType: VIDEO_CONTENT_TYPE });
        }
        const lectureId = target.id;
        if (!transferred) {
          setUpload(key, { name, lectureId, phase: "uploading", progress: 0 });
          await putVideo(target, file, (progress) => setUpload(key, { name, lectureId, phase: "uploading", progress }));
          transferred = true;
        }
        setUpload(key, { name, lectureId, phase: "confirming", progress: 100 });
        const api = await catalogForAdmin(owner);
        await api.confirmLectureUpload(lectureId, duration);
        setUpload(key, { name, lectureId, phase: "ready" });
        return true;
      } catch (error) {
        const message = error instanceof ApiError || error instanceof VideoUploadError
          ? error.message : "Could not finish the lecture upload. Please try again.";
        setUpload(key, { name, lectureId: target?.id, phase: "failed", message, retry: attempt });
        return false;
      }
    }

    return attempt();
  }

  function forget(lectureId: string) {
    const current = uploads.get(key);
    if (current?.lectureId === lectureId && !isLectureUploadActive(current)) {
      uploads.delete(key);
      for (const listener of listeners) listener();
    }
  }

  return { status, upload, forget };
}
