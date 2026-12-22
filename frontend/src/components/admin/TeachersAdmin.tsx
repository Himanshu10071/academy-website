"use client";

import { EMAIL_MAX_LENGTH, INDIAN_MOBILE_HINT, INDIAN_MOBILE_PATTERN, isIndianMobile, type AdminTeacher, type TeacherInput } from "@academy/shared";
import { useRef, useState, type FormEvent } from "react";

import { useAdminCatalog } from "../../hooks/use-admin-catalog";
import { useAdminResource } from "../../hooks/use-admin-resource";
import { useCatalogImageDraft } from "../../hooks/use-catalog-image-draft";
import { AdminStatus } from "./AdminStatus";
import { CatalogImageUpload } from "./CatalogImageUpload";
import "../../app/admin-catalog.css";

export function TeachersAdmin() {
  const api = useAdminCatalog();
  const { data, setData, busy, error, reload, run } = useAdminResource(api.listTeachers);
  const [editing, setEditing] = useState<AdminTeacher | null>(null);
  const [notice, setNotice] = useState("");
  const { file: image, select: setImage, error: imageError, save: saveImage } = useCatalogImageDraft("teachers");
  const editor = useRef<HTMLElement>(null);

  function openEditor(teacher: AdminTeacher | null) {
    setEditing(teacher);
    setImage(null);
    requestAnimationFrame(() => editor.current?.querySelector("input")?.focus());
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const input: Omit<TeacherInput, "photoUrl"> = {
      name: String(fields.get("name")),
      email: String(fields.get("email")).trim() || null,
      phone: String(fields.get("phone")).trim() || null,
      bio: String(fields.get("bio")).trim() || null,
    };
    void run(async () => {
      const saved = editing ? await api.updateTeacher(editing.id, input) : await api.createTeacher({ ...input, photoUrl: null });
      setData((previous) => [...(previous ?? []).filter(({ id }) => id !== saved.id), saved].sort((a, b) => a.name.localeCompare(b.name)));
      if (image) {
        setEditing(saved);
        if (!await saveImage(saved.id)) return;
        setData((previous) => previous?.map((item) => item.id === saved.id
          ? { ...item, hasUploadedImage: true, photoUrl: null } : item));
      }
      setNotice(editing ? "Teacher updated." : "Teacher added.");
      setEditing(null);
      form.reset();
    });
  }

  function toggle(teacher: AdminTeacher) {
    void run(async () => {
      const saved = await api.updateTeacher(teacher.id, { isActive: !teacher.isActive });
      setData((previous) => previous?.map((item) => item.id === saved.id ? saved : item));
      if (editing?.id === saved.id) setEditing(saved);
      setNotice(saved.isActive ? "Teacher activated." : "Teacher deactivated.");
    });
  }

  return (
    <>
      <div className="admin-heading admin-page-title">
        <div><h1>Teachers</h1><p>Manage the teachers listed in the course catalog.</p></div>
        {data && <button className="button button-primary" type="button" disabled={busy} onClick={() => openEditor(null)}>Add teacher</button>}
      </div>
      <AdminStatus error={error} loading={!data} retry={reload} />
      {notice && !error && <p role="status">{notice}</p>}
      {data && <div className="admin-grid admin-catalog-grid">
        <section className="admin-panel">
          <h2>Teacher list</h2>
          {data.length === 0 && <p>No teachers yet. Add a teacher to assign them to a course.</p>}
          <ul className="admin-list admin-records">{data.map((teacher) => <li key={teacher.id}>
            <div><strong className="admin-record-name">{teacher.name}</strong>
              <span className={teacher.isActive ? "catalog-status" : "catalog-status catalog-status-neutral"}>{teacher.isActive ? "Active" : "Inactive"}</span>
              {!teacher.isActive && !teacher.hasUploadedImage && <p>Upload a photo to activate.</p>}
              {teacher.phone && !isIndianMobile(teacher.phone) && <p>Review the saved phone number.</p>}
            </div>
            <div className="actions">
              <button className="button button-secondary" type="button" disabled={busy} onClick={() => openEditor(teacher)}>Edit</button>
              <button className="button button-quiet" type="button" disabled={busy || (!teacher.isActive && !teacher.hasUploadedImage)} onClick={() => toggle(teacher)}>
                {teacher.isActive ? "Deactivate" : "Activate"}
              </button>
            </div>
          </li>)}</ul>
        </section>
        <section className="admin-panel" ref={editor}>
          <h2>{editing ? "Edit teacher" : "Add teacher"}</h2>
          <p className="admin-form-copy">The name, bio, and photo appear in the catalog. Contact details are visible to admins.</p>
          <form key={editing?.id ?? "new"} className="admin-form" onSubmit={save}>
            <fieldset disabled={busy}>
              <label>Name<input name="name" defaultValue={editing?.name} required maxLength={150} /></label>
              <label>Bio<textarea name="bio" defaultValue={editing?.bio ?? ""} rows={3} maxLength={10000} /></label>
              <CatalogImageUpload kind="teachers" file={image} onFile={setImage} saving={busy} uploadError={imageError}
                record={editing ? { id: editing.id, visible: editing.isActive, hasImage: editing.hasUploadedImage || Boolean(editing.photoUrl) } : undefined}
                onChange={() => {
                  setEditing((current) => current && { ...current, hasUploadedImage: false, photoUrl: null });
                  setData((previous) => previous?.map((item) => item.id === editing?.id
                    ? { ...item, hasUploadedImage: false, photoUrl: null } : item));
                }} />
              <label>Email<input name="email" type="email" autoComplete="email" maxLength={EMAIL_MAX_LENGTH}
                defaultValue={editing?.email ?? ""} /></label>
              <label>Phone<input name="phone" type="tel" autoComplete="tel" pattern={INDIAN_MOBILE_PATTERN}
                title={INDIAN_MOBILE_HINT} aria-describedby="teacher-phone-hint" defaultValue={editing?.phone ?? ""} />
                <span id="teacher-phone-hint">{INDIAN_MOBILE_HINT}</span>
              </label>
              <div className="actions">
                <button className="button button-primary" type="submit">{busy && image ? "Saving image…" : "Save teacher"}</button>
                {editing && <button className="button button-secondary" type="button" onClick={() => openEditor(null)}>Cancel</button>}
              </div>
            </fieldset>
          </form>
        </section>
      </div>}
    </>
  );
}
