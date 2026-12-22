import { ERROR_CODE } from "@academy/shared";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CatalogImage } from "../../../../components/course/CatalogImage";
import { CourseCurriculum } from "../../../../components/course/Curriculum";
import { CourseOwnershipProvider } from "../../../../components/course/CourseOwnership";
import { CoursePurchase } from "../../../../components/course/CoursePurchase";
import { PaymentSuccessToast } from "../../../../components/payment/PaymentSuccessToast";
import { Arrow } from "../../../../components/ui/Arrow";
import { getCourse } from "../../../../lib/api/catalog";
import { ApiError } from "../../../../lib/api/client";
import { formatPrice } from "../../../../lib/catalog-format";

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (slug.length > 180 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();

  let course;
  try {
    course = await getCourse(slug);
  } catch (error) {
    if (error instanceof ApiError && error.failure.code === ERROR_CODE.NOT_FOUND) notFound();
    return <main id="main-content" tabIndex={-1} className="public-wrap recovery-page">
      <h1>Course temporarily unavailable</h1>
      <p>We couldn’t load the course details. Try again in a moment.</p>
      <Link className="button button-primary" href="/#courses"><Arrow direction="left" /> Browse courses</Link>
    </main>;
  }

  return <CourseOwnershipProvider><main id="main-content" tabIndex={-1} className="public-wrap course-detail">
    <PaymentSuccessToast destination={`/courses/${course.slug}`} />
    <Link className="public-text-link" href="/#courses"><Arrow direction="left" /> All courses</Link>
    <div className="course-overview">
      <section aria-labelledby="course-title">
        <h1 id="course-title">{course.name}</h1>
        <p className="course-description">{course.description}</p>
        <a className="public-text-link" href="#teacher-heading">Taught by {course.teacher.name} <Arrow direction="down" /></a>
      </section>
      <aside className="course-access" aria-label="Course access">
        <CatalogImage url={course.thumbnailUrl} />
        <div className="course-access-body">
          <div className="offer-summary">
            <div className="purchase-price">{formatPrice(course.pricePaise)}</div>
            <p>One-time payment · Lifetime access</p>
          </div>
          <div className="course-purchase"><CoursePurchase course={course} /></div>
        </div>
      </aside>
    </div>
    <div className="course-syllabus">
      <section className="course-lessons" aria-labelledby="curriculum-heading">
        <h2 id="curriculum-heading" tabIndex={-1}>Course lessons</h2>
        <p>{course.lectures.length} recorded {course.lectures.length === 1 ? "lecture" : "lectures"}</p>
        <CourseCurriculum courseId={course.id} lectures={course.lectures} />
      </section>
      <section className="course-teacher" aria-labelledby="teacher-heading">
        <h2 id="teacher-heading">Your teacher</h2>
        <CatalogImage url={course.teacher.photoUrl} alt={course.teacher.name} />
        <h3>{course.teacher.name}</h3>
        {course.teacher.bio && <p>{course.teacher.bio}</p>}
      </section>
    </div>
  </main></CourseOwnershipProvider>;
}
