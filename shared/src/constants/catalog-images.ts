export const CATALOG_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const CATALOG_IMAGE_MAX_BYTES = 2 * 1024 * 1024;
export const CATALOG_IMAGE_KINDS = ["courses", "demos", "teachers"] as const;
export type CatalogImageKind = typeof CATALOG_IMAGE_KINDS[number];
export type CatalogImage = { url: string | null; uploaded: boolean };
