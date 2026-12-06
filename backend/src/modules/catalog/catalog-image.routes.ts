import { CATALOG_IMAGE_KINDS, CATALOG_IMAGE_MAX_BYTES } from "@academy/shared";
import { raw, Router } from "express";
import { z } from "zod";

import { validate } from "../../middleware/validate.ts";
import { getCatalogImage, removeCatalogImage, uploadCatalogImage, validateCatalogImage } from "./catalog-image.service.ts";

const path = "/catalog-images/:kind/:id";
const params = validate(z.object({ kind: z.enum(CATALOG_IMAGE_KINDS), id: z.uuid() }), "params");

export const publicCatalogImageRoutes = Router();
publicCatalogImageRoutes.get(path, params, async (_request, response) => {
  const { kind, id } = response.locals.validatedParams;
  const image = await getCatalogImage(kind, id, true);
  response.set("Cache-Control", "no-store").redirect(image.url!);
});

export const adminCatalogImageRoutes = Router();
adminCatalogImageRoutes.get(path, params, async (_request, response) => {
  const { kind, id } = response.locals.validatedParams;
  response.set("Cache-Control", "no-store").json(await getCatalogImage(kind, id));
});
adminCatalogImageRoutes.put(path, params, raw({ type: "image/*", limit: CATALOG_IMAGE_MAX_BYTES, inflate: false }),
  async (request, response) => {
    const { kind, id } = response.locals.validatedParams;
    const contentType = request.get("Content-Type") ?? "";
    await uploadCatalogImage(kind, id, validateCatalogImage(request.body, contentType), contentType);
    response.status(204).end();
  });
adminCatalogImageRoutes.delete(path, params, async (_request, response) => {
  const { kind, id } = response.locals.validatedParams;
  await removeCatalogImage(kind, id);
  response.status(204).end();
});
