import type { PublicCourse, PublicDemo } from "@academy/shared";
import Link from "next/link";

import { formatDuration, formatPrice } from "../../lib/catalog-format";
import { PlayDemo } from "../player/PlayDemo";
import { Arrow } from "../ui/Arrow";
import { CatalogImage } from "./CatalogImage";

export function CourseCard({ course }: { course: PublicCourse }) {
  return <article className="course-list-item">
    <Link className="course-list-link" href={`/courses/${course.slug}`}>
      <CatalogImage url={course.thumbnailUrl} />
      <div className="course-list-copy">
        <h3>{course.name}</h3>
        <p>{course.teacher.name} · {course.lectureCount} {course.lectureCount === 1 ? "lecture" : "lectures"}</p>
      </div>
      <strong className="course-list-price">{formatPrice(course.pricePaise)}</strong>
      <span className="course-arrow"><Arrow /></span>
    </Link>
  </article>;
}

export function DemoCard({ demo }: { demo: PublicDemo }) {
  return <article className="demo-card">
    <CatalogImage url={demo.thumbnailUrl} />
    <div className="demo-card-body">
      <h3>{demo.name}</h3>
      {demo.description && <p>{demo.description}</p>}
      <div className="demo-card-actions">
        <PlayDemo id={demo.id} name={demo.name} thumbnailUrl={demo.thumbnailUrl} />
        {demo.duration !== null && <span className="media-duration">{formatDuration(demo.duration)}</span>}
      </div>
    </div>
  </article>;
}
