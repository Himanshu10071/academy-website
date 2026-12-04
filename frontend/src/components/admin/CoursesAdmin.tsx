"use client";

import Link from "next/link";

import { useAdminCatalog } from "../../hooks/use-admin-catalog";
import { useAdminResource } from "../../hooks/use-admin-resource";
import { formatPrice } from "../../lib/catalog-format";
import { AdminStatus } from "./AdminStatus";
import "../../app/admin-catalog.css";

export function CoursesAdmin() {
  const api = useAdminCatalog();
  const { data, error, reload } = useAdminResource(api.listCourses);

  return (
    <>
      <div className="admin-heading admin-page-title">
        <div><h1>Courses</h1><p>Manage course details, publication, and recorded lectures.</p></div>
        <Link className="button button-primary" href="/admin/courses/new">Create course</Link>
      </div>
      <AdminStatus error={error} loading={!data} retry={reload} />
      {data && <section className="admin-panel" aria-label="Course list">
        {data.length === 0 ? <p>No courses yet. Create a course to add its lectures.</p> : <ul className="admin-list admin-records">{data.map((course) =>
          <li key={course.id}>
            <div>
              <strong className="admin-record-name">{course.name}</strong>
              <p className="course-list-meta">
                <span className={course.isPublished ? "course-publication is-published" : "course-publication"}>
                  {course.isPublished ? "Published" : "Unpublished"}
                </span>
                {formatPrice(course.pricePaise)}
                <span>{course.lectureCount} {course.lectureCount === 1 ? "lecture" : "lectures"}</span>
              </p>
            </div>
            <div className="actions">
              <Link className="button button-secondary" href={`/admin/courses/${course.id}`}>Edit course</Link>
              <Link className="button button-quiet" href={`/admin/courses/${course.id}/lectures`}>Lectures</Link>
            </div>
          </li>,
        )}</ul>}
      </section>}
    </>
  );
}
