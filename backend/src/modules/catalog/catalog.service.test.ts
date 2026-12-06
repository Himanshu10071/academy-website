import { ERROR_CODE } from "@academy/shared";
import { expect, it, vi } from "vitest";

import { deleteLecture, publishCourse, publishDemo, updateTeacher } from "./catalog.service.ts";

const { lockCourse, hasVisibleReadyLecture, setCoursePublication } = vi.hoisted(() => ({
  lockCourse: vi.fn(),
  hasVisibleReadyLecture: vi.fn(),
  setCoursePublication: vi.fn(),
}));
const { withTransaction, deleteLectureVideo, repository } = vi.hoisted(() => ({
  withTransaction: vi.fn((work: (client: object) => unknown) => work({})),
  deleteLectureVideo: vi.fn(),
  repository: { findLectureCourseId: vi.fn(), deleteLecture: vi.fn(), listLectures: vi.fn(), reorderLectures: vi.fn() },
}));

vi.mock("../../lib/db.ts", () => ({ withTransaction }));
const { findCatalogImage, videoObjectExists, findDemoVideoKey } = vi.hoisted(() => ({
  findCatalogImage: vi.fn(), videoObjectExists: vi.fn(), findDemoVideoKey: vi.fn(),
}));
vi.mock("../../lib/s3.ts", () => ({ videoObjectExists, deleteLectureVideo }));
vi.mock("./catalog-image.repository.ts", () => ({ findCatalogImage }));
vi.mock("./catalog.repository.ts", () => ({ lockCourse, hasVisibleReadyLecture, setCoursePublication, findDemoVideoKey, ...repository }));

it("rejects publishing a course without a teacher, even though the current schema requires one", async () => {
  lockCourse.mockResolvedValue({ teacher_id: null, description: "Description", thumbnail_key: "catalog-images/courses/course-id/cover" });
  await expect(publishCourse("course-id", true)).rejects.toMatchObject({
    status: 409, code: ERROR_CODE.COURSE_NOT_PUBLISHABLE,
  });
  expect(hasVisibleReadyLecture).not.toHaveBeenCalled();
  expect(setCoursePublication).not.toHaveBeenCalled();
});

it("requires an S3 upload even when a legacy course thumbnail is present", async () => {
  lockCourse.mockResolvedValue({
    teacher_id: "teacher-id", description: "Description", thumbnail_url: "https://example.test/cover.jpg", thumbnail_key: null,
  });
  await expect(publishCourse("course-id", true)).rejects.toMatchObject({ code: ERROR_CODE.COURSE_NOT_PUBLISHABLE });
});

it("requires uploaded images before publishing demos or activating teachers", async () => {
  findCatalogImage.mockResolvedValue({ key: null, url: "https://example.test/legacy.jpg" });
  findDemoVideoKey.mockResolvedValue("demos/demo-id/video.mp4");
  videoObjectExists.mockResolvedValue(true);
  await expect(publishDemo("demo-id", true)).rejects.toThrow("Upload a demo thumbnail");
  await expect(updateTeacher("teacher-id", { isActive: true })).rejects.toThrow("Upload a teacher photo");
});

it("targets the same video key when retrying after a commit failure", async () => {
  lockCourse.mockResolvedValue({});
  repository.findLectureCourseId.mockResolvedValue("course-id");
  repository.deleteLecture.mockResolvedValue("lectures/course-id/lecture-id.mp4");
  repository.listLectures.mockResolvedValue([]);
  const commitError = new Error("Commit failed");
  withTransaction.mockImplementationOnce(async (work) => {
    await work({});
    expect(deleteLectureVideo).toHaveBeenCalledExactlyOnceWith("lectures/course-id/lecture-id.mp4");
    throw commitError;
  });

  await expect(deleteLecture("lecture-id")).rejects.toBe(commitError);
  await expect(deleteLecture("lecture-id")).resolves.toEqual([]);
  expect(deleteLectureVideo.mock.calls).toEqual([
    ["lectures/course-id/lecture-id.mp4"], ["lectures/course-id/lecture-id.mp4"],
  ]);
});
