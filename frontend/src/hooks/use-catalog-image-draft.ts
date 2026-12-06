"use client";

import type { CatalogImageKind } from "@academy/shared";
import { useState } from "react";
import { useAdminCatalog } from "./use-admin-catalog";

export function useCatalogImageDraft(kind: CatalogImageKind) {
  const api = useAdminCatalog();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");

  function select(next: File | null) {
    setFile(next);
    setError("");
  }

  async function save(id: string) {
    if (!file) return true;
    setError("");
    try {
      await api.uploadImage(kind, id, file);
      select(null);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not upload the image. Try again.");
      return false;
    }
  }

  return { file, error, select, save };
}
