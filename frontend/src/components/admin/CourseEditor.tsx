"use client";

import type { CourseInput } from "@academy/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";

import { useAdminCatalog } from "../../hooks/use-admin-catalog";
import { useAdminResource } from "../../hooks/use-admin-resource";
import { useCatalogImageDraft } from "../../hooks/use-catalog-image-draft";
import { AdminStatus } from "./AdminStatus";
import { CatalogImageUpload } from "./CatalogImageUpload";
import "../../app/admin-catalog.css";

export function CourseEditor({ courseId }: { courseId?: string }) {
  const api = useAdminCatalog();
  const router = useRouter();
  const load = useCallback(async () => {
    const [teachers, course] = await Promise.all([api.listTeachers(), courseId ? api.getCourse(courseId) : null]);
    return { teachers, course };
  }, [api, courseId]);
  const { data, setData, busy, error, reload, run } = useAdminResource(load);
  const [notice, setNotice] = useState("");
  const { file: image, select: setImage, error: imageError, save: saveImage } = useCatalogImageDraft("courses");
  const [imageRevision, setImageRevision] = useState(0);
  const course = data?.course;

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const [rupees, fraction = ""] = String(fields.get("price")).split(".");
    const body: Omit<CourseInput, "thumbnailUrl"> = {
      name: String(fields.get("name")),
      description: String(fields.get("description")),
      teacherId: String(fields.get("teacherId")),
      pricePaise: Number(rupees) * 100 + Number(fraction.padEnd(2, "0")),
    };
    setNotice("");
    void run(async () => {
      if (!course) {
        const created = await api.createCourse({ ...body, thumbnailUrl: null });
        setData((previous) => previous && { ...previous, course: created });
        if (image) {
          if (!await saveImage(created.id)) return;
        }
        router.replace(`/admin/courses/${created.id}`);
        return;
      }
      const saved = await api.updateCourse(course.id, { ...body, slug: String(fields.get("slug")).trim() });
      setData((previous) => previous && { ...previous, course: saved });
      if (image) {
        if (!await saveImage(saved.id)) return;
        updateImage(true);
        setImageRevision((revision) => revision + 1);
      }
      setNotice("Course saved.");
      if (!courseId) router.replace(`/admin/courses/${saved.id}`);
    });
  }

  function updateImage(uploaded: boolean) {
    setData((previous) => previous?.course ? {
      ...previous, course: { ...previous.course, thumbnailUrl: null, hasUploadedImage: uploaded },
    } : previous);
  }

  function publish() {
    if (!course) return;
    setNotice("");
    void run(async () => {
      const saved = await api.publishCourse(course.id, !course.isPublished);
      setData((previous) => previous && { ...previous, course: saved });
      setNotice(saved.isPublished ? "Course published." : "Course unpublished.");
    });
  }

  return (
    <>
      <Link className="catalog-back" href="/admin/courses">← Courses</Link>
      <div className="admin-heading admin-page-title">
        <div><h1>{courseId || course ? "Edit course" : "Create course"}</h1>{course && <p>{course.name}</p>}</div>
        {course && <Link className="button button-secondary" href={`/admin/courses/${course.id}/lectures`}>Manage lectures</Link>}
      </div>
      <AdminStatus error={error} loading={!data} retry={reload} />
      {notice && <p role="status">{notice}</p>}
      {data && <div className="admin-grid admin-catalog-grid">
        <section className="admin-panel">
          <h2>Course details</h2>
        {data.teachers.length === 0 ? <p><Link className="catalog-back" href="/admin/teachers">Add a teacher</Link> before creating a course.</p> :
          <form className="admin-form" onSubmit={save}>
            <fieldset disabled={busy}>
              <div className="admin-form-section">
                <label className="full-field">Name<input name="name" defaultValue={course?.name} required minLength={3} maxLength={150} /></label>
                {course && <label className="full-field">Slug<input name="slug" defaultValue={course.slug} required maxLength={180} pattern="[a-z0-9]+(-[a-z0-9]+)*" aria-describedby="course-slug-hint" />
                  <small id="course-slug-hint">This is the last part of the public course URL.</small></label>}
                <label>Teacher<select name="teacherId" defaultValue={course?.teacherId ?? ""} required>
                  <option value="" disabled>Select a teacher</option>
                  {data.teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.name}{teacher.isActive ? "" : " (inactive)"}</option>)}
                </select></label>
                <label>Price (₹)<input name="price" inputMode="decimal" pattern="[0-9]+(\.[0-9]{1,2})?"
                  defaultValue={course ? (course.pricePaise / 100).toFixed(2) : ""} required /></label>
                <label className="full-field">Description<textarea name="description" rows={4} defaultValue={course?.description} maxLength={10000} /></label>
                <CatalogImageUpload key={imageRevision} kind="courses" file={image} onFile={setImage}
                  saving={busy} uploadError={imageError} onChange={() => updateImage(false)}
                  record={course ? { id: course.id, visible: course.isPublished, hasImage: course.hasUploadedImage || Boolean(course.thumbnailUrl) } : undefined} />
              </div>
              <div className="actions"><button className="button button-primary" type="submit">{busy && image ? "Saving image…" : "Save course"}</button></div>
            </fieldset>
          </form>}
        </section>
        <section className="admin-panel admin-publication">
          <h2>Publication</h2>
          {course ? <>
            <span className={course.isPublished ? "catalog-status" : "catalog-status catalog-status-neutral"}>{course.isPublished ? "Published" : "Unpublished"}</span>
            {course.isPublished ? <p>The course is visible in the public catalog.</p>
              : <p>Save a description, upload a thumbnail, and add a ready, visible lecture before publishing.</p>}
            <button className="button button-secondary" type="button" disabled={busy || (!course.isPublished && !course.hasUploadedImage)} onClick={publish}>
              {course.isPublished ? "Unpublish course" : "Publish course"}
            </button>
          </> : <p>Save the course first. You can manage lectures and publication after it has been created.</p>}
        </section>
      </div>}
    </>
  );
}
