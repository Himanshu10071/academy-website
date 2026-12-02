import { ERROR_CODE } from "@academy/shared";
import { expect, it, vi } from "vitest";

import { deleteLecture, publishCourse } from "./catalog.service.ts";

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
vi.mock("../../lib/s3.ts", () => ({ videoObjectExists: vi.fn(), deleteLectureVideo }));
vi.mock("./catalog.repository.ts", () => ({ lockCourse, hasVisibleReadyLecture, setCoursePublication, ...repository }));

it("rejects publishing a course without a teacher, even though the current schema requires one", async () => {
  lockCourse.mockResolvedValue({ teacher_id: null, description: "Description", thumbnail_url: "https://example.test/cover.jpg" });
  await expect(publishCourse("course-id", true)).rejects.toMatchObject({
    status: 409, code: ERROR_CODE.COURSE_NOT_PUBLISHABLE,
  });
  expect(hasVisibleReadyLecture).not.toHaveBeenCalled();
  expect(setCoursePublication).not.toHaveBeenCalled();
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
