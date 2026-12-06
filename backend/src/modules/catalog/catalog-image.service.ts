import { randomUUID } from "node:crypto";
import { CATALOG_IMAGE_MAX_BYTES, ERROR_CODE, type CatalogImageKind } from "@academy/shared";

import { discardCatalogImage, signCatalogImage, storeCatalogImage } from "../../lib/catalog-image-storage.ts";
import { withTransaction } from "../../lib/db.ts";
import { AppError } from "../../lib/errors.ts";
import { findCatalogImage, setCatalogImage } from "./catalog-image.repository.ts";

function notFound() {
  return new AppError(404, ERROR_CODE.NOT_FOUND, "Catalog image not found.");
}

export function validateCatalogImage(body: unknown, contentType: string) {
  if (Buffer.isBuffer(body) && body.length <= CATALOG_IMAGE_MAX_BYTES) {
    if (contentType === "image/jpeg" && body.subarray(0, 3).equals(Buffer.from([255, 216, 255])) &&
      body.subarray(-2).equals(Buffer.from([255, 217]))) return body;
    if (contentType === "image/png" && body.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      body.subarray(-8, -4).toString("ascii") === "IEND") return body;
    if (contentType === "image/webp" && body.length >= 20 && body.toString("ascii", 0, 4) === "RIFF" &&
      body.toString("ascii", 8, 12) === "WEBP" && body.readUInt32LE(4) + 8 === body.length) return body;
  }
  throw new AppError(400, ERROR_CODE.VALIDATION_FAILED, "Choose a JPEG, PNG, or WebP image up to 2 MB.");
}

export async function getCatalogImage(kind: CatalogImageKind, id: string, publicOnly = false) {
  const image = await findCatalogImage(kind, id);
  if (!image || (publicOnly && (!image.visible || !image.key))) throw notFound();
  return { url: image.key ? await signCatalogImage(image.key) : image.url, uploaded: Boolean(image.key) };
}

export async function uploadCatalogImage(kind: CatalogImageKind, id: string, body: Buffer, contentType: string) {
  if (!await findCatalogImage(kind, id)) throw notFound();
  const key = `catalog-images/${kind}/${id}/${randomUUID()}`;
  await storeCatalogImage(key, body, contentType);
  try {
    const previous = await withTransaction(async (client) => {
      const current = await findCatalogImage(kind, id, client);
      if (!current) throw notFound();
      await setCatalogImage(client, kind, id, key);
      return current.key;
    });
    await discardCatalogImage(previous);
  } catch (error) {
    // A lost commit response can leave the new key attached. Check before deleting it.
    const current = await findCatalogImage(kind, id).catch(() => undefined);
    if (current && current.key !== key) await discardCatalogImage(key);
    throw error;
  }
}

export async function removeCatalogImage(kind: CatalogImageKind, id: string) {
  const previous = await withTransaction(async (client) => {
    const current = await findCatalogImage(kind, id, client);
    if (!current) throw notFound();
    if (current.visible) {
      throw new AppError(409, ERROR_CODE.CONFLICT, "Unpublish or deactivate this record before removing its image.");
    }
    await setCatalogImage(client, kind, id, null);
    return current.key;
  });
  await discardCatalogImage(previous);
}
