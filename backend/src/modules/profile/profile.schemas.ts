import { z } from "zod";

import { indianMobileSchema } from "../../lib/contact.schemas.ts";

export const updateProfileSchema = z.strictObject({
  name: z.string().trim().min(1).max(100).optional(),
  phone: indianMobileSchema.optional(),
}).refine(({ name, phone }) => name !== undefined || phone !== undefined);
