"use client";

import Link from "next/link";
import { useState } from "react";

import { useOwnedCourses } from "../../hooks/use-owned-courses";
import { useAccount } from "../layout/AccountProvider";
import { CourseRefund } from "../payment/CourseRefund";
import { PaymentSuccessToast } from "../payment/PaymentSuccessToast";
import { Arrow } from "../ui/Arrow";
import { CatalogImage } from "./CatalogImage";

function OwnedLibrary({ token, retry }: { token: string; retry: () => void }) {
  const result = useOwnedCourses(token);
  if (!result) return <p className="learning-status" role="status">Loading your courses…</p>;
  if (result.failed) return <div className="learning-status">
    <p role="alert">We couldn’t load your courses.</p>
    <button className="button button-secondary" type="button" onClick={retry}>Try again</button>
  </div>;
  if (!result.courses?.length) return <div className="learning-status">
    <h2>Your library is empty</h2>
    <p>Courses you enroll in will appear here.</p>
    <Link className="button button-primary" href="/#courses">Browse courses <Arrow /></Link>
  </div>;

  return <div className="owned-list">{result.courses.map((course) => <article className="owned-item"
    key={`${course.id}:${course.paymentId ?? ""}`}>
    <CatalogImage url={course.thumbnailUrl} />
    <div className="owned-summary">
      <h2>{course.name}</h2>
      <p>{course.teacherName} · {course.lectureCount} {course.lectureCount === 1 ? "lecture" : "lectures"}</p>
    </div>
    <div className="owned-actions">
      <Link className="button button-primary" href={`/courses/${course.slug}`}>Open course <Arrow /></Link>
      <CourseRefund course={course} token={token} />
    </div>
  </article>)}</div>;
}

export function MyCourses() {
  const { token, profile, ready, signedIn, accountError } = useAccount();
  const [attempt, setAttempt] = useState(0);
  return <main className="public-wrap learning-page" aria-labelledby="my-courses-heading">
    <PaymentSuccessToast destination="/my-courses" />
    <header className="library-heading">
      <div>
        <h1 id="my-courses-heading">My Courses</h1>
        {profile && <p>Your recorded courses, ready whenever you are.</p>}
      </div>
      {profile && <Link className="learning-link" href="/account/refunds">Refund requests <Arrow /></Link>}
    </header>
    {!profile && !accountError && (!ready || signedIn) && <p className="learning-status">Checking your account…</p>}
    {accountError && !profile && <div className="learning-status">
      <p>We couldn’t open your library.</p>
      <Link className="learning-link" href="/#courses">Browse courses <Arrow /></Link>
    </div>}
    {ready && !signedIn && !accountError && <div className="learning-status">
      <h2>Sign in to see your courses</h2>
      <Link className="button button-primary" href="/login">Sign in <Arrow /></Link>
    </div>}
    {profile && token && <OwnedLibrary key={`${profile.id}:${attempt}`} token={token} retry={() => setAttempt(attempt + 1)} />}
  </main>;
}
