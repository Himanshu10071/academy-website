export const INDIAN_MOBILE_PATTERN = String.raw`(?:\+91)?[6-9][0-9]{9}`;
export const INDIAN_MOBILE_HINT = "Enter a 10-digit Indian mobile number. You can include +91 without spaces.";
export const EMAIL_MAX_LENGTH = 254;

const indianMobile = new RegExp(`^${INDIAN_MOBILE_PATTERN}$`);

export function isIndianMobile(value: string | null | undefined) {
  return indianMobile.test(value?.trim() ?? "");
}
