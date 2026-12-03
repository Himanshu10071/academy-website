"use client";

import { ERROR_CODE, type OwnedCourse, type StudentRefundRequest } from "@academy/shared";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { ApiError } from "../../lib/api/client";
import { requestRefund } from "../../lib/api/refunds";
import { refundError } from "../../lib/errors";
import { formatPaymentDate, refundStatusLabel } from "../../lib/refund-format";
import { RefundNoteDialog } from "./RefundNoteDialog";

export function CourseRefund({ course, token }: { course: OwnedCourse; token: string }) {
  const [dialog, setDialog] = useState(false);
  const [request, setRequest] = useState<StudentRefundRequest>();
  const [elapsedDeadline, markElapsed] = useState<number>();
  const actions = useRef<HTMLDivElement>(null);
  const deadline = course.refundEligibleUntil ? Date.parse(course.refundEligibleUntil) : NaN;
  const eligible = course.paymentId !== null && elapsedDeadline !== deadline && Date.now() <= deadline;

  useEffect(() => {
    if (!eligible) return;
    const timeout = setTimeout(() => markElapsed(deadline), Math.max(0, deadline - Date.now() + 1));
    return () => clearTimeout(timeout);
  }, [deadline, eligible]);

  if (!request && !course.hasOpenRefund && (!eligible || !course.paymentId)) return null;
  const paymentId = course.paymentId;
  return <div className="refund-card-action" ref={actions} tabIndex={-1}>
    {request || course.hasOpenRefund ? <>
      <span role="status">{request ? `Refund ${refundStatusLabel[request.status].toLowerCase()}` : "Refund request open"}</span>
      {" · "}<Link href="/account/refunds">View refund requests</Link>
    </> : <button className="button button-secondary" type="button" onClick={() => setDialog(true)}>Request refund</button>}
    {dialog && paymentId && <RefundNoteDialog title="Request a refund" label="Reason" submitLabel="Submit refund request"
      returnFocus={actions}
      details={<>
        <p className="dialog-copy">{course.name}</p>
        <ul>
          {course.refundEligibleUntil && <li>Request by {formatPaymentDate(course.refundEligibleUntil)}.</li>}
          <li>The academy reviews your request before issuing a refund.</li>
          <li>Course access ends once the refund is processed.</li>
        </ul>
      </>}
      errorMessage={(error) => error instanceof ApiError && error.failure.code === ERROR_CODE.UPSTREAM_FAILED
        ? "We couldn’t submit your request. Please try again." : refundError(error)}
      onClose={() => setDialog(false)} onSubmit={async (reason) => setRequest(await requestRefund(token, paymentId, reason))} />}
  </div>;
}
