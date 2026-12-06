import type { CatalogImageKind } from "@academy/shared";
import type { PoolClient } from "pg";

import { database } from "../../lib/db.ts";

// Identifiers come exclusively from this fixed whitelist. Record IDs and keys are parameters.
const sources = {
  courses: { table: "courses", key: "thumbnail_key", url: "thumbnail_url", visible: "is_published" },
  demos: { table: "demo_lectures", key: "thumbnail_key", url: "thumbnail_url", visible: "is_published" },
  teachers: { table: "teachers", key: "photo_key", url: "photo_url", visible: "is_active" },
} as const;

export async function findCatalogImage(kind: CatalogImageKind, id: string, lock?: PoolClient) {
  const { table, key, url, visible } = sources[kind];
  const { rows } = await (lock ?? database).query<{ key: string | null; url: string | null; visible: boolean }>(
    `SELECT ${key} AS key, ${url} AS url, ${visible} AS visible FROM public.${table}
     WHERE id = $1 ${lock ? "FOR UPDATE" : ""}`, [id],
  );
  return rows[0];
}

export async function setCatalogImage(client: PoolClient, kind: CatalogImageKind, id: string, imageKey: string | null) {
  const { table, key, url } = sources[kind];
  await client.query(`UPDATE public.${table} SET ${key} = $2, ${url} = NULL WHERE id = $1`, [id, imageKey]);
}
