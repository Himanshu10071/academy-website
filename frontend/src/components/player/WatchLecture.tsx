"use client";

import type { CourseDetail, LecturePlayback } from "@academy/shared";
import Link from "next/link";
import { useEffect, useState } from "react";

import { getCourse } from "../../lib/api/catalog";
import { getLecturePlayback } from "../../lib/api/playback";
import { Curriculum } from "../course/Curriculum";
import { useAccount } from "../layout/AccountProvider";
import { Arrow } from "../ui/Arrow";
import { PlaybackVideo } from "./PlaybackVideo";

function LectureSidebar({ lecture }: { lecture: LecturePlayback["lecture"] }) {
  const [course, setCourse] = useState<CourseDetail>();
  const [unavailable, setUnavailable] = useState(false);
  const slug = lecture.courseSlug;

  useEffect(() => {
    let current = true;
    void getCourse(slug).then((result) => {
      if (current) setCourse(result);
    }).catch(() => {
      if (current) setUnavailable(true);
    });
    return () => { current = false; };
  }, [slug]);

  return <aside className="watch-curriculum" aria-labelledby="watch-curriculum">
    <h2 id="watch-curriculum">Course lessons</h2>
    {course && <>
      <Link className="learning-link" href={`/courses/${slug}`}>{course.name}</Link>
      <Curriculum lectures={course.lectures} activeId={lecture.id} watchLinks />
    </>}
    {!course && (unavailable
      ? <p>The course lesson list is unavailable.</p>
      : <p role="status">Loading lessons…</p>)}
  </aside>;
}

export function WatchLecture({ lectureId }: { lectureId: string }) {
  const { profile, token, ready, signedIn, accountError } = useAccount();
  const [attempt, setAttempt] = useState(0);

  return <main className="public-wrap learning-page" aria-labelledby="watch-heading">
    <Link className="learning-link" href="/my-courses"><Arrow direction="left" /> My Courses</Link>
    {profile && token
      ? <PlaybackVideo key={`${profile.id}:${lectureId}:${attempt}`} label="Lecture video"
          load={(signal) => getLecturePlayback(lectureId, token, signal)}
          onRetry={() => setAttempt(attempt + 1)}
          layout={(player, source) => <>
            <h1 id="watch-heading">{source?.lecture.name ?? "Watch lecture"}</h1>
            <div className={source ? "lesson-layout" : "lesson-placeholder"}>
              {player}
              {source && <LectureSidebar lecture={source.lecture} />}
            </div>
          </>} />
      : <>
        <h1 id="watch-heading">Watch lecture</h1>
        {!accountError && (!ready || signedIn) && <p className="learning-status">Checking your account…</p>}
        {accountError && <p className="learning-status">We couldn’t open this lecture.</p>}
        {ready && !signedIn && !accountError && <div className="learning-status">
          <p>Sign in to watch this lecture.</p>
          <Link className="button button-primary" href="/login">Sign in <Arrow /></Link>
        </div>}
      </>}
  </main>;
}
