"use client";

import { useEffect, useState, type RefObject } from "react";

type PresentationMode = "inline" | "picture-in-picture";
type NativeVideo = HTMLVideoElement & {
  webkitEnterFullscreen?: () => void;
  webkitExitFullscreen?: () => void;
  webkitDisplayingFullscreen?: boolean;
  webkitPresentationMode?: string;
  webkitSupportsPresentationMode?: (mode: PresentationMode) => boolean;
  webkitSetPresentationMode?: (mode: PresentationMode) => void;
};

const videoEvents = ["loadedmetadata", "enterpictureinpicture", "leavepictureinpicture",
  "webkitbeginfullscreen", "webkitendfullscreen", "webkitpresentationmodechanged"];

function supportsStandardPiP(video: HTMLVideoElement) {
  return document.pictureInPictureEnabled && typeof video.requestPictureInPicture === "function";
}

export function useVideoPresentation(video: RefObject<HTMLVideoElement | null>,
  frame: RefObject<HTMLDivElement | null>, src: string) {
  const [mode, setMode] = useState({
    fullscreen: false, pictureInPicture: false, allowsFullscreen: false, allowsPiP: false,
  });
  const [error, setError] = useState("");

  useEffect(() => {
    const element = video.current as NativeVideo | null;
    const container = frame.current;
    if (!element || !container) return;
    function sync() {
      if (!element || !container) return;
      setMode({
        fullscreen: document.fullscreenElement === container || Boolean(element.webkitDisplayingFullscreen),
        pictureInPicture: document.pictureInPictureElement === element || element.webkitPresentationMode === "picture-in-picture",
        allowsFullscreen: Boolean(document.fullscreenEnabled && container.requestFullscreen || element.webkitEnterFullscreen),
        allowsPiP: Boolean(supportsStandardPiP(element) ||
          element.webkitSetPresentationMode && element.webkitSupportsPresentationMode?.("picture-in-picture")),
      });
    }

    document.addEventListener("fullscreenchange", sync);
    for (const event of videoEvents) element.addEventListener(event, sync);
    // A cached source may already have metadata when the listeners are installed.
    const initial = requestAnimationFrame(sync);
    return () => {
      cancelAnimationFrame(initial);
      document.removeEventListener("fullscreenchange", sync);
      for (const event of videoEvents) element.removeEventListener(event, sync);
    };
  }, [frame, src, video]);

  async function toggleFullscreen() {
    const container = frame.current;
    const element = video.current as NativeVideo | null;
    if (!container || !element) return;
    setError("");
    try {
      if (document.fullscreenElement === container) await document.exitFullscreen();
      else if (element.webkitDisplayingFullscreen) element.webkitExitFullscreen?.();
      else if (document.fullscreenEnabled && container.requestFullscreen) await container.requestFullscreen();
      else element.webkitEnterFullscreen?.();
    } catch {
      setError("Fullscreen couldn’t open. You can keep watching here.");
    }
  }

  async function togglePictureInPicture() {
    const element = video.current as NativeVideo | null;
    if (!element) return;
    setError("");
    try {
      if (supportsStandardPiP(element)) {
        if (document.pictureInPictureElement === element) await document.exitPictureInPicture();
        else await element.requestPictureInPicture();
      } else {
        element.webkitSetPresentationMode?.(mode.pictureInPicture ? "inline" : "picture-in-picture");
      }
    } catch {
      setError("Picture-in-picture couldn’t open. You can keep watching here.");
    }
  }

  return { ...mode, error, toggleFullscreen, togglePictureInPicture };
}
