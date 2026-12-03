"use client";

import { ENROLLMENT_STATUS } from "@academy/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { getEnrollmentStatus } from "../../lib/api/payments";
import { useAccount } from "../layout/AccountProvider";
import { rememberPaymentSuccess } from "./PaymentSuccessToast";

const INTERVAL_MS = 3_000;
const WINDOW_MS = 90_000;
const MY_COURSES = "/my-courses";

function courseDestination(slug: string | null) {
  return slug && slug.length <= 180 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ? `/courses/${slug}`
    : MY_COURSES;
}

function PollEnrollment({ courseId, token, userId }: { courseId: string; token: string; userId: string }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"checking" | "timeout" | "error">("checking");

  useEffect(() => {
    const controller = new AbortController();
    let nextPoll: ReturnType<typeof setTimeout> | undefined;
    const timeout = setTimeout(() => {
      controller.abort();
      clearTimeout(nextPoll);
      setState("timeout");
    }, WINDOW_MS);

    function stop() {
      controller.abort();
      clearTimeout(timeout);
      clearTimeout(nextPoll);
    }

    async function poll() {
      try {
        const result = await getEnrollmentStatus(courseId, token, controller.signal);
        if (controller.signal.aborted) return;
        if (result.status === ENROLLMENT_STATUS.PAID) {
          stop();
          const destination = courseDestination(result.courseSlug);
          rememberPaymentSuccess(userId, destination);
          router.replace(destination);
          return;
        }
        nextPoll = setTimeout(() => void poll(), INTERVAL_MS);
      } catch {
        if (controller.signal.aborted) return;
        stop();
        setState("error");
      }
    }

    void poll();
    return stop;
  }, [attempt, courseId, router, token, userId]);

  const checking = state === "checking";
  return <div className="confirmation-state">
    <svg className="confirmation-state-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
    <h2>{checking ? "Confirming your payment" : state === "timeout" ? "Confirmation is taking longer" : "Could not check payment status"}</h2>
    {checking
      ? <p role="status">We’re checking whether your payment has been confirmed. Your course becomes available after confirmation.</p>
      : state === "timeout"
        ? <p role="status">Still confirming your payment. If it’s confirmed, the course will appear in My Courses. You can check again here.</p>
        : <p role="alert">Could not check your payment status. Try checking again.</p>}
    <div className="actions">
      <Link className="button button-secondary" href={MY_COURSES}>My Courses</Link>
      {!checking && <button className="button button-primary" type="button" onClick={() => {
        setState("checking");
        setAttempt((previous) => previous + 1);
      }}>Check again</button>}
    </div>
  </div>;
}

export function PaymentProcessing({ courseId }: { courseId: string }) {
  const { ready, signedIn, profile, token, userId, accountError } = useAccount();
  return <main className="public-wrap learning-page transaction-page confirmation-page">
    <h1>Payment confirmation</h1>
    <section className="transaction-panel confirmation-card" aria-label="Payment status">
      {!profile && !accountError && (!ready || signedIn) && <p>Checking your account…</p>}
      {ready && !signedIn && <>
        <p>Sign in to check your course enrollment.</p>
        <Link className="button button-primary" href="/login">Sign in</Link>
      </>}
      {signedIn && accountError && <Link className="button button-secondary" href={MY_COURSES}>My Courses</Link>}
      {profile && token && userId && <PollEnrollment key={`${userId}:${courseId}`} courseId={courseId} token={token} userId={userId} />}
    </section>
  </main>;
}
