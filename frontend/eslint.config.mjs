import { defineConfig } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

export default defineConfig(
  nextVitals,
  nextTypeScript,
  // Keep existing account and payment flows intact during the public redesign.
  {
    files: ["src/components/layout/AccountProvider.tsx", "src/components/payment/PaymentSuccessToast.tsx"],
    rules: { "react-hooks/set-state-in-effect": "off" },
  },
  {
    files: ["src/components/payment/CourseRefund.tsx"],
    rules: { "react-hooks/purity": "off" },
  },
  {
    files: ["src/app/(student)/checkout/**/page.tsx"],
    rules: { "react-hooks/error-boundaries": "off" },
  },
);
