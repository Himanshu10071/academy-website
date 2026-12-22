"use client";

import { REFUND_STATUS, type AdminPaymentPage, type AdminRefundRequest, type RefundStatus } from "@academy/shared";
import { useCallback, useRef, useState } from "react";

import { useAdminResource } from "../../hooks/use-admin-resource";
import { approveRefund, listAdminPayments, listAdminRefunds, rejectRefund } from "../../lib/api/refunds";
import { formatPrice } from "../../lib/catalog-format";
import { refundApprovalError } from "../../lib/errors";
import { formatPaymentDate, refundStatusLabel } from "../../lib/refund-format";
import { useAccount } from "../layout/AccountProvider";
import { RefundNoteDialog } from "../payment/RefundNoteDialog";
import { AdminStatus } from "./AdminStatus";

type View = "payments" | "refunds";
type Data = { view: "payments"; payments: AdminPaymentPage } | { view: "refunds"; refunds: AdminRefundRequest[] };

function PaymentTable({ payments, onPage }: { payments: AdminPaymentPage; onPage: (page: number) => void }) {
  if (!payments.items.length && payments.page === 1) return <p className="empty-state">No payments yet.</p>;
  return <>
    {payments.items.length ? <table className="finance-ledger" aria-label="Payment records" role="table">
      <thead role="rowgroup"><tr role="row">
        <th scope="col" role="columnheader">Course and student</th>
        <th scope="col" role="columnheader">Amount and status</th>
        <th scope="col" role="columnheader">Payment details</th>
      </tr></thead>
      <tbody role="rowgroup">{payments.items.map((item) => <tr key={item.id} role="row">
        <td role="cell">
          <strong>{item.courseName}</strong>
          <span className="finance-meta">{item.studentName}</span>
        </td>
        <td role="cell">
          <strong className="finance-amount">{formatPrice(item.amountPaise)}</strong>
          <span className="finance-status" data-status={item.status}>{item.status}</span>
        </td>
        <td className="finance-reference" role="cell">
          {item.paidAt
            ? <time dateTime={item.paidAt}>{formatPaymentDate(item.paidAt)}</time>
            : <span>No payment date</span>}
          <span className="finance-meta">Payment ID <code>{item.id}</code></span>
        </td>
      </tr>)}</tbody>
    </table> : <p className="empty-state">No payments on this page.</p>}
    <nav className="finance-pagination" aria-label="Payment pages">
      <button className="button button-secondary" type="button" disabled={payments.page <= 1}
        onClick={() => onPage(payments.page - 1)}>Previous</button>
      <span>Page {payments.page}</span>
      <button className="button button-secondary" type="button" disabled={!payments.hasMore}
        onClick={() => onPage(payments.page + 1)}>Next</button>
    </nav>
  </>;
}

function RefundQueue({ requests, busy, onApprove, onReject, filtered }: {
  requests: AdminRefundRequest[];
  busy: boolean;
  onApprove: (refund: AdminRefundRequest) => void;
  onReject: (refund: AdminRefundRequest) => void;
  filtered: boolean;
}) {
  if (!requests.length) return <p className="empty-state">{filtered ? "No refund requests match this filter." : "No refund requests yet."}</p>;
  return <ul className="finance-refunds" role="list">{requests.map((refund) => <li key={refund.id}>
      <header className="finance-refund-header">
        <div>
          <h3>{refund.courseName}</h3>
          <p className="finance-meta">{refund.studentName} · {refund.studentEmail}</p>
          <p className="finance-meta">Requested <time dateTime={refund.requestedAt}>{formatPaymentDate(refund.requestedAt)}</time></p>
        </div>
        <div className="finance-refund-total">
          <strong className="finance-amount">{formatPrice(refund.amountPaise)}</strong>
          <span className="finance-status" data-status={refund.status}>{refundStatusLabel[refund.status]}</span>
        </div>
      </header>
      <dl className="finance-refund-details">
        <div><dt>Reason for request</dt><dd>{refund.reason}</dd></div>
        {refund.adminNote && <div><dt>Admin note</dt><dd>{refund.adminNote}</dd></div>}
        <div><dt>Payment ID</dt><dd><code>{refund.paymentId}</code></dd></div>
      </dl>
      {(refund.status === REFUND_STATUS.REQUESTED || refund.status === REFUND_STATUS.FAILED) && <div className="actions">
        {refund.status === REFUND_STATUS.REQUESTED && <>
          <button className="button button-primary" type="button" disabled={busy} onClick={() => onApprove(refund)}>Approve refund</button>
          <button className="button button-secondary" type="button" disabled={busy} onClick={() => onReject(refund)}>Reject refund</button>
        </>}
        {refund.status === REFUND_STATUS.FAILED &&
          <button className="button button-primary" type="button" disabled={busy} onClick={() => onApprove(refund)}>Retry refund</button>}
      </div>}
  </li>)}</ul>;
}

export function PaymentsAdmin({ initialView }: { initialView: View }) {
  const { token } = useAccount();
  const [view, setView] = useState<View>(initialView);
  const [status, setStatus] = useState<RefundStatus | "">("");
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState<AdminRefundRequest>();
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const recordsHeading = useRef<HTMLHeadingElement>(null);
  const load = useCallback(async (): Promise<Data> => {
    if (!token) throw new Error("An authenticated admin session is required.");
    if (view === "payments") return { view, payments: await listAdminPayments(token, page) };
    return { view, refunds: await listAdminRefunds(token, status || undefined) };
  }, [page, status, token, view]);
  const { data, setData, busy, error, reload, run } = useAdminResource(load);
  const controlsDisabled = busy || Boolean(rejecting);

  function clearList() {
    setActionError("");
    setActionMessage("");
    setData(undefined);
    reload();
  }

  function approve({ id, amountPaise }: AdminRefundRequest) {
    if (!token) return;
    setActionError("");
    setActionMessage("");
    void run(async () => {
      try {
        const refund = await approveRefund(token, id);
        if (refund.status === REFUND_STATUS.PROCESSED) setActionMessage("Refund processed.");
        if (refund.status === REFUND_STATUS.APPROVED) setActionMessage("Refund approved. Awaiting confirmation from Razorpay.");
        if (refund.status === REFUND_STATUS.FAILED) setActionError("Razorpay could not process the refund. Review the request before retrying.");
      } catch (failure) {
        setActionError(refundApprovalError(failure, amountPaise));
      } finally {
        setData(undefined);
        reload();
        recordsHeading.current?.focus();
      }
    });
  }

  return <div className="finance-workspace">
    <header className="finance-heading">
      <h1>Payments</h1>
      <div className="finance-views" role="group" aria-label="Finance view">
        {([{ value: "payments", label: "All payments" }, { value: "refunds", label: "Refunds" }] as const).map(({ value, label }) =>
          <button key={value} type="button" aria-pressed={view === value} disabled={controlsDisabled} onClick={() => {
            if (view === value) return;
            setView(value);
            clearList();
          }}>{label}</button>)}
      </div>
    </header>
    <section aria-labelledby="finance-records-heading">
      <header className="finance-records-heading">
        <div>
          <h2 id="finance-records-heading" ref={recordsHeading} tabIndex={-1}>{view === "payments" ? "Payment history" : "Refund requests"}</h2>
          <p>{view === "payments" ? "Review payment attempts and their latest recorded status." : "Review student requests and track refund decisions."}</p>
        </div>
        {view === "refunds" && <label>Refund status <select value={status} disabled={controlsDisabled} onChange={(event) => {
          setStatus(event.target.value as RefundStatus | "");
          clearList();
        }}>
          <option value="">All statuses</option>
          {Object.values(REFUND_STATUS).map((value) => <option value={value} key={value}>{refundStatusLabel[value]}</option>)}
        </select></label>}
      </header>
      {actionError && <p role="alert" className="admin-feedback">{actionError}</p>}
      <p className="finance-feedback" role="status">{busy ? "Updating refund…" : actionMessage}</p>
      <AdminStatus error={error} loading={!data} retry={reload} />
      {data?.view === "payments" && <PaymentTable payments={data.payments} onPage={(value) => {
        setPage(value);
        clearList();
        recordsHeading.current?.focus();
      }} />}
      {data?.view === "refunds" && <RefundQueue requests={data.refunds} busy={busy}
        onApprove={approve} onReject={setRejecting} filtered={Boolean(status)} />}
    </section>
    {rejecting && token && <RefundNoteDialog title="Reject refund" label="Admin note" submitLabel="Reject refund"
      details={<p className="dialog-copy">This note will be shared with {rejecting.studentName} on their refund request for {rejecting.courseName}.</p>}
      returnFocus={recordsHeading} onClose={() => setRejecting(undefined)} onSubmit={async (note) => {
        await rejectRefund(token, rejecting.id, note);
        clearList();
        setActionMessage("Refund request rejected.");
      }} />}
  </div>;
}
