"use client";

import { ROLE, isIndianMobile, type Profile, type PublicCourse } from "@academy/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { createCheckoutOrder } from "../../lib/api/payments";
import { formatPrice } from "../../lib/catalog-format";
import { checkoutError } from "../../lib/errors";
import { loadRazorpay, type RazorpayCheckout } from "../../lib/razorpay-checkout";
import { useAccount } from "../layout/AccountProvider";
import { Arrow } from "../ui/Arrow";

type Course = Pick<PublicCourse, "id" | "slug" | "name" | "pricePaise">;
type Attempt = { controller: AbortController; widget?: RazorpayCheckout };
type CheckoutState = "ready" | "opening" | "open" | "cancelled" | "failed" | "confirming";

function CheckoutButton({ course, profile, token, publicKey }: {
  course: Course; profile: Profile; token: string; publicKey: string;
}) {
  const router = useRouter();
  const current = useRef<Attempt>(undefined);
  const [state, setState] = useState<CheckoutState>("ready");
  const [message, setMessage] = useState("");

  useEffect(() => () => {
    const attempt = current.current;
    current.current = undefined;
    attempt?.controller.abort();
    attempt?.widget?.close();
  }, []);

  async function startCheckout() {
    if (current.current) return;
    const attempt: Attempt = { controller: new AbortController() };
    current.current = attempt;
    setState("opening");
    setMessage("");
    let failureMessage = "Could not load Razorpay Checkout. Please try again.";
    try {
      const Razorpay = await loadRazorpay();
      if (current.current !== attempt) return;
      failureMessage = "";
      const order = await createCheckoutOrder(course.id, token, attempt.controller.signal);
      if (current.current !== attempt) return;
      const widget = new Razorpay({
        key: publicKey,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "Prince Academy",
        description: course.name,
        prefill: { name: profile.name, email: profile.email, contact: profile.phone ?? "" },
        retry: { enabled: false },
        modal: { ondismiss: () => {
          if (current.current !== attempt) return;
          current.current = undefined;
          setState("cancelled");
        } },
        handler: () => {
          if (current.current !== attempt) return;
          current.current = undefined;
          setState("confirming");
          router.push(`/payment/processing/${encodeURIComponent(course.id)}`);
        },
      });
      attempt.widget = widget;
      widget.on("payment.failed", () => {
        if (current.current !== attempt) return;
        current.current = undefined;
        setState("failed");
        setMessage("Payment failed. Please try again.");
        widget.close();
      });
      setState("open");
      widget.open();
    } catch (error) {
      if (current.current !== attempt) return;
      current.current = undefined;
      setState("failed");
      setMessage(failureMessage || checkoutError(error));
    }
  }

  const busy = state === "opening" || state === "open" || state === "confirming";
  return <div className="checkout-actions">
    {state === "cancelled" && <p role="status">Payment cancelled</p>}
    {message && <p role="alert">{message}</p>}
    {state === "opening" && <p role="status">Opening Razorpay Checkout…</p>}
    {state === "open" && <p role="status">Complete your payment in Razorpay.</p>}
    {state === "confirming" && <p role="status">Opening payment confirmation…</p>}
    <button className="button button-primary" type="button" disabled={busy} onClick={() => void startCheckout()}>
      {busy ? "Payment in progress…" : state === "ready" ? "Continue to payment" : "Try again"}
    </button>
  </div>;
}

export function Checkout({ course, publicKey }: { course: Course; publicKey?: string }) {
  const { ready, signedIn, profile, token, accountError, busy, edit, signIn } = useAccount();
  const coursePath = `/courses/${course.slug}`;
  return <main className="public-wrap learning-page transaction-page">
    <Link className="learning-link" href={coursePath}><Arrow direction="left" /> Back to course</Link>
    <h1>Checkout</h1>
    <div className="checkout-grid">
      <section className="transaction-panel checkout-summary" aria-labelledby="order-summary">
        <h2 id="order-summary">Order summary</h2>
        <h3>{course.name}</h3>
        <dl><div><dt>Listed price</dt><dd>{formatPrice(course.pricePaise)}</dd></div></dl>
        <p>One payment gives you lifetime access to the recorded lessons.</p>
      </section>
      <section className="transaction-panel" aria-labelledby="checkout-payment">
        <h2 id="checkout-payment">Payment</h2>
        {!publicKey ? <p role="alert">Checkout is temporarily unavailable.</p> : <>
          {!profile && !accountError && (!ready || signedIn) && <p role="status">Checking your account…</p>}
          {ready && !signedIn && <>
            <p>Sign in with Google to continue with this course.</p>
            <button className="button button-primary" type="button" disabled={busy}
              onClick={() => void signIn(coursePath)}>Sign in to buy</button>
          </>}
          {profile && profile.role !== ROLE.STUDENT && <p role="alert">Sign in as a student to buy a course.</p>}
          {profile?.role === ROLE.STUDENT && (!isIndianMobile(profile.phone) ? <>
            <p>Add your mobile number to continue to Razorpay.</p>
            <button className="button button-primary" type="button" onClick={() => edit("phone")}>Add phone number</button>
          </> : token && <>
            <p>Review the final amount in Razorpay before paying.</p>
            <CheckoutButton key={profile.id} course={course} profile={profile} token={token} publicKey={publicKey} />
          </>)}
        </>}
      </section>
    </div>
  </main>;
}
