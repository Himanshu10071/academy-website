"use client";

import type { PublicLecture } from "@academy/shared";
import Link from "next/link";

import { useOwnedCourses } from "../../hooks/use-owned-courses";
import { formatDuration } from "../../lib/catalog-format";
import { useAccount } from "../layout/AccountProvider";

export function Curriculum({ lectures, watchLinks, activeId }: {
  lectures: PublicLecture[]; watchLinks?: boolean; activeId?: string;
}) {
  if (!lectures.length) return <p className="empty-state">No lectures are listed yet.</p>;
  return <ol className="curriculum">
    {lectures.map((lecture) => {
      const label = `${lecture.lectureNumber}. ${lecture.name}`;
      const active = activeId === lecture.id;
      return <li key={lecture.id} value={lecture.lectureNumber} aria-current={active ? "step" : undefined}>
        <span className="curriculum-title">
          {watchLinks && !active
            ? <Link href={`/watch/${lecture.id}`}>{label}</Link>
            : label}
        </span>
        <span className="curriculum-meta">
          {lecture.duration !== null && <span className="media-duration">{formatDuration(lecture.duration)}</span>}
          {active && <span className="curriculum-current">Current</span>}
          {!watchLinks && <span className="curriculum-lock">Locked</span>}
        </span>
      </li>;
    })}
  </ol>;
}

export function CourseCurriculum({ courseId, lectures }: { courseId: string; lectures: PublicLecture[] }) {
  const { token } = useAccount();
  const ownership = useOwnedCourses(token);
  return <Curriculum lectures={lectures} watchLinks={ownership?.courses?.some((course) => course.id === courseId)} />;
}
