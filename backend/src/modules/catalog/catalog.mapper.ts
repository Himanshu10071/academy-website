import type { AdminCourse, AdminDemo, AdminLecture, AdminTeacher, CatalogImageKind, PublicCourse, PublicDemo, PublicLecture } from "@academy/shared";

import type { CourseRow, DemoRow, LectureRow, PublicCourseRow, TeacherRow } from "./catalog.repository.ts";

export function catalogImagePath(kind: CatalogImageKind, id: string) {
  return `/api/v1/catalog-images/${kind}/${id}`;
}

export function mapAdminTeacher(row: TeacherRow): AdminTeacher {
  return {
    id: row.id, name: row.name, bio: row.bio, photoUrl: row.photo_url,
    email: row.email, phone: row.phone_number, isActive: row.is_active, hasUploadedImage: Boolean(row.photo_key),
  };
}

function mapCourse(row: Pick<CourseRow, "id" | "name" | "slug" | "description" | "thumbnail_url" | "price" | "lecture_count">) {
  return {
    id: row.id, name: row.name, slug: row.slug, description: row.description,
    thumbnailUrl: row.thumbnail_url, pricePaise: row.price, lectureCount: row.lecture_count,
  };
}

export function mapAdminCourse(row: CourseRow): AdminCourse {
  return { ...mapCourse(row), teacherId: row.teacher_id, isPublished: row.is_published, hasUploadedImage: Boolean(row.thumbnail_key) };
}

export function mapPublicCourse(row: PublicCourseRow): PublicCourse {
  return {
    ...mapCourse(row),
    thumbnailUrl: row.thumbnail_key ? catalogImagePath("courses", row.id) : row.thumbnail_url,
    teacher: {
      name: row.teacher_name, bio: row.teacher_bio,
      photoUrl: row.teacher_image_id ? catalogImagePath("teachers", row.teacher_image_id) : row.teacher_photo_url,
    },
  };
}

export function mapPublicLecture(row: Pick<LectureRow, "id" | "lecture_name" | "lecture_number" | "duration">): PublicLecture {
  return { id: row.id, name: row.lecture_name, lectureNumber: row.lecture_number, duration: row.duration };
}

export function mapAdminLecture(row: LectureRow): AdminLecture {
  return { ...mapPublicLecture(row), videoStatus: row.video_status, isHidden: row.is_hidden };
}

export function mapPublicDemo(row: Pick<DemoRow, "id" | "name" | "description" | "thumbnail_url" | "thumbnail_key" | "duration">): PublicDemo {
  return {
    id: row.id, name: row.name, description: row.description, duration: row.duration,
    thumbnailUrl: row.thumbnail_key ? catalogImagePath("demos", row.id) : row.thumbnail_url,
  };
}

export function mapAdminDemo(row: DemoRow): AdminDemo {
  return {
    ...mapPublicDemo(row), thumbnailUrl: row.thumbnail_url, isPublished: row.is_published,
    displayOrder: row.display_order, hasUploadedImage: Boolean(row.thumbnail_key),
  };
}
