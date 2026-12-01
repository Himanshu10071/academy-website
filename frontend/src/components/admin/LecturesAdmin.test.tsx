import { ROLE, VIDEO_STATUS, type AdminLecture } from "@academy/shared";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { useAccount } from "../layout/AccountProvider";
import { LecturesAdmin } from "./LecturesAdmin";

const { catalog, putVideo, getSession } = vi.hoisted(() => ({
  catalog: { getCourse: vi.fn(), listLectures: vi.fn(), startLectureUpload: vi.fn(), confirmLectureUpload: vi.fn() },
  putVideo: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("../../lib/api/catalog", () => ({ adminCatalog: () => catalog }));
vi.mock("../../lib/supabase-browser", () => ({ getSupabaseBrowser: () => ({ auth: { getSession } }) }));
vi.mock("../../lib/video-upload", async (original) => ({
  ...await original<typeof import("../../lib/video-upload")>(),
  putVideo,
  readVideoDuration: async () => 120,
}));
vi.mock("../layout/AccountProvider", () => ({ useAccount: vi.fn() }));

afterEach(cleanup);

it("shows live upload progress after leaving and returning, then unlocks preview on confirmation", async () => {
  const userId = "upload-admin";
  vi.mocked(useAccount).mockReturnValue({
    ready: true, signedIn: true, userId, token: "admin-token", busy: false, accountError: "",
    profile: { id: userId, name: "Admin", email: "admin@example.test", role: ROLE.ADMIN, phone: null },
    signIn: vi.fn(), logout: vi.fn(), edit: vi.fn(),
  });
  getSession.mockResolvedValue({ data: { session: { user: { id: userId }, access_token: "admin-token" } } });
  const courseId = "upload-course";
  const lecture: AdminLecture = { id: "lecture-1", name: "Large lecture", lectureNumber: 1, duration: null,
    isHidden: false, videoStatus: VIDEO_STATUS.UPLOADED };
  let lectures: AdminLecture[] = [];
  catalog.getCourse.mockResolvedValue({ name: "Maths" });
  catalog.listLectures.mockImplementation(async () => lectures);
  catalog.startLectureUpload.mockImplementation(async () => {
    lectures = [lecture];
    return { id: lecture.id };
  });
  let report!: (progress: number) => void;
  let finishTransfer!: () => void;
  let confirm!: () => void;
  putVideo.mockImplementation((_target, _file, progress) => new Promise<void>((resolve) => {
    report = progress;
    finishTransfer = resolve;
  }));
  catalog.confirmLectureUpload.mockImplementation(() => new Promise<AdminLecture>((resolve) => {
    confirm = () => {
      const ready = { ...lecture, videoStatus: VIDEO_STATUS.READY, duration: 120 };
      lectures = [ready];
      resolve(ready);
    };
  }));

  const firstPage = render(<LecturesAdmin courseId={courseId} />);
  fireEvent.change(await screen.findByLabelText("Lecture name"), { target: { value: lecture.name } });
  fireEvent.change(screen.getByLabelText("MP4 video"), {
    target: { files: [new File(["video"], "lecture.mp4", { type: "video/mp4" })] },
  });
  fireEvent.submit(screen.getByLabelText("Lecture name").closest("form")!);
  await waitFor(() => expect(putVideo).toHaveBeenCalledTimes(1));
  act(() => report(27));
  expect(screen.getByRole("progressbar", { name: "Still uploading (27%)" })).toBeTruthy();

  firstPage.unmount();
  report(63);
  render(<LecturesAdmin courseId={courseId} />);
  const row = within(await screen.findByRole("listitem"));
  expect(row.getByRole("progressbar", { name: "Still uploading (63%)" })).toBeTruthy();
  expect(row.queryByRole("button", { name: /preview/i })).toBeNull();
  expect((screen.getByRole("button", { name: "Working…" }) as HTMLButtonElement).closest("fieldset")?.disabled).toBe(true);

  await act(async () => finishTransfer());
  expect(row.getByRole("progressbar", { name: "Confirming upload (100%)" })).toBeTruthy();
  expect(row.queryByRole("button", { name: /preview/i })).toBeNull();
  act(() => confirm());
  expect(await row.findByRole("button", { name: `Preview ${lecture.name}` })).toBeTruthy();
  expect(catalog.startLectureUpload).toHaveBeenCalledTimes(1);
  expect(catalog.confirmLectureUpload).toHaveBeenCalledExactlyOnceWith(lecture.id, 120);
});
