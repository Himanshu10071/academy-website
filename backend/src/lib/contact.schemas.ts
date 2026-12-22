import { EMAIL_MAX_LENGTH, isIndianMobile } from "@academy/shared";
import { z } from "zod";

export const indianMobileSchema = z.string().trim().refine(isIndianMobile)
  .transform((phone) => phone.startsWith("+91") ? phone : `+91${phone}`);

export const contactEmailSchema = z.string().trim().max(EMAIL_MAX_LENGTH).pipe(z.email());
