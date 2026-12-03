"use client";

import { useState } from "react";

export function CatalogImage({ url, alt = "", placeholder = false }: {
  url: string | null;
  alt?: string;
  placeholder?: boolean;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!url || url === failedUrl) {
    return placeholder ? <div className="catalog-image catalog-image-placeholder" aria-hidden="true" /> : null;
  }

  // Catalog artwork can be hosted on any image host selected by an admin.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} className="catalog-image" loading="lazy"
    referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} />;
}
