export function resolveCatalogImage(url: string | null | undefined) {
  if (url?.startsWith("/api/v1/catalog-images/")) {
    const base = process.env.NEXT_PUBLIC_API_URL;
    return base ? new URL(url, base).href : null;
  }
  return url ?? null;
}
