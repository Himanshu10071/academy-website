"use client";

import { VIDEO_CONTENT_TYPE } from "@academy/shared";
import { useState, type ComponentProps } from "react";
import { UploadField } from "./UploadField";

export function VideoUploadField({ onFile, error, ...props }: Omit<ComponentProps<typeof UploadField>, "kind" | "accept" | "onSelect"> & {
  onFile: (file: File) => void;
}) {
  const [selectionError, setSelectionError] = useState("");
  return <UploadField {...props} kind="video" accept={VIDEO_CONTENT_TYPE} error={selectionError || error}
    onSelect={(files) => {
      const file = files[0];
      if (files.length !== 1 || file.type !== VIDEO_CONTENT_TYPE || !file.size) {
        setSelectionError("Choose one non-empty MP4 video.");
        return;
      }
      setSelectionError("");
      onFile(file);
    }} />;
}
