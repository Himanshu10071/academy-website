"use client";

import { useState } from "react";
import { resolveCatalogImage } from "../../lib/catalog-image";

export function CatalogImage({ url, alt = "", placeholder = false }: {
  url: string | null;
  alt?: string;
  placeholder?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const src = resolveCatalogImage(url);
  if (!src || src === failedUrl) {
    return placeholder ? <div className="catalog-image catalog-image-placeholder" aria-hidden="true" /> : null;
  }

  // Supports both the catalog image endpoint and existing external artwork.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} className="catalog-image" loading="lazy"
    referrerPolicy="no-referrer" onError={() => setFailedUrl(src)} />;
}
