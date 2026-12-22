import { ERROR_CODE } from "@academy/shared";
import { expect, it } from "vitest";

import { ApiError } from "./api/client";
import { refundApprovalError } from "./errors";

it.each([
  [ERROR_CODE.REFUND_REJECTED_BY_PROVIDER, "Razorpay rejected this ₹500.00 refund without a specific reason."],
  [ERROR_CODE.REFUND_INSUFFICIENT_BALANCE, "Razorpay has insufficient balance for this ₹500.00 refund."],
] as const)("shows the amount and the next step for %s", (code, message) => {
  const failure = new ApiError({ code, message: "Backend message", requestId: "test" });
  expect(refundApprovalError(failure, 50000)).toBe(`${message} Check your available balance in Razorpay before retrying.`);
});
