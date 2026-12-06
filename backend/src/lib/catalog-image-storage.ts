import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ERROR_CODE } from "@academy/shared";

import { env } from "../config/env.ts";
import { AppError } from "./errors.ts";
import { logger } from "./logger.ts";
import { s3 } from "./s3.ts";

export async function storeCatalogImage(key: string, body: Buffer, contentType: string) {
  try {
    await s3.send(new PutObjectCommand({
      Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType, IfNoneMatch: "*",
    }), { abortSignal: AbortSignal.timeout(15_000) });
  } catch {
    throw new AppError(503, ERROR_CODE.UPSTREAM_FAILED, "Could not upload the image. Try again.");
  }
}

export async function signCatalogImage(key: string) {
  try {
    return await getSignedUrl(s3, new GetObjectCommand({
      Bucket: env.S3_BUCKET, Key: key, ResponseCacheControl: "private, no-store",
    }), { expiresIn: 900 });
  } catch {
    throw new AppError(503, ERROR_CODE.UPSTREAM_FAILED, "Could not load the image.");
  }
}

export async function discardCatalogImage(key: string | null) {
  if (!key) return;
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: env.S3_BUCKET, Key: key }),
      { abortSignal: AbortSignal.timeout(5_000) });
  } catch {
    logger.error(`Could not clean up unlinked catalog image ${key}.`);
  }
}
