"use client";

import { REFUND_STATUS, type RefundStatus, type StudentRefundRequest } from "@academy/shared";
import Link from "next/link";
import { useEffect, useState } from "react";

import { listMyRefunds } from "../../lib/api/refunds";
import { formatPaymentDate, refundStatusLabel } from "../../lib/refund-format";
import { useAccount } from "../layout/AccountProvider";
import { Arrow } from "../ui/Arrow";

const statusDetail: Record<RefundStatus, string> = {
  [REFUND_STATUS.REQUESTED]: "The academy will review your request.",
  [REFUND_STATUS.APPROVED]: "The academy approved the refund. Payment processing is pending.",
  [REFUND_STATUS.REJECTED]: "The academy declined the request.",
  [REFUND_STATUS.PROCESSED]: "The refund was processed and course access has ended.",
  [REFUND_STATUS.FAILED]: "The refund could not be completed. The academy can retry it.",
};

function RefundHistory({ token }: { token: string }) {
  const [requests, setRequests] = useState<StudentRefundRequest[]>();
  const [failed, setFailed] = useState(false);
  const [check, setCheck] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void listMyRefunds(token, controller.signal).then((data) => {
      if (!controller.signal.aborted) setRequests(data);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [token, check]);

  if (failed) return <div className="learning-status">
    <p role="alert">Could not load your refund requests.</p>
    <button className="button button-secondary" type="button" onClick={() => {
      setFailed(false);
      setCheck((value) => value + 1);
    }}>Try again</button>
  </div>;
  if (!requests) return <p className="learning-status" role="status">Loading refund requests…</p>;
  if (!requests.length) return <div className="learning-status">
    <h2>No refund requests yet</h2>
    <p>Requests you submit from My Courses will appear here.</p>
    <Link className="button button-secondary" href="/my-courses">Go to My Courses <Arrow /></Link>
  </div>;

  return <ul className="refund-history">
    {requests.map((request) => <li className="refund-record" key={request.id}>
      <div className="refund-record-header">
        <h2>{request.courseName}</h2>
        <span className="refund-status">{refundStatusLabel[request.status]}</span>
      </div>
      <time dateTime={request.requestedAt}>Requested {formatPaymentDate(request.requestedAt)}</time>
      <p>{statusDetail[request.status]}</p>
      <dl>
        <div><dt>Your reason</dt><dd>{request.reason}</dd></div>
        {request.adminNote && <div><dt>Note from the academy</dt><dd>{request.adminNote}</dd></div>}
      </dl>
    </li>)}
  </ul>;
}

export function StudentRefunds() {
  const { token, profile, ready, signedIn, accountError } = useAccount();
  return <main className="public-wrap learning-page transaction-page refund-page">
    <Link className="learning-link" href="/my-courses"><Arrow direction="left" /> My Courses</Link>
    <h1>Refund requests</h1>
    <p className="refund-explainer">You can request a refund within three days of payment. The academy reviews each request.</p>
    {!profile && !accountError && (!ready || signedIn) && <p className="learning-status">Checking your account…</p>}
    {ready && !signedIn && <div className="learning-status">
      <p>Sign in to see your refund requests.</p><Link className="button button-primary" href="/login">Sign in</Link>
    </div>}
    {profile && token && <RefundHistory key={token} token={token} />}
  </main>;
}
