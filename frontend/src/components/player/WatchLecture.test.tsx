import { ERROR_CODE, ROLE } from "@academy/shared";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { getLecturePlayback } from "../../lib/api/playback";
import { ApiError } from "../../lib/api/client";
import { useAccount } from "../layout/AccountProvider";
import { WatchLecture } from "./WatchLecture";

vi.mock("../../lib/api/catalog", () => ({ getCourse: vi.fn().mockRejectedValue(new Error("Unavailable")) }));
vi.mock("../../lib/api/playback", () => ({ getLecturePlayback: vi.fn() }));
vi.mock("../layout/AccountProvider", () => ({ useAccount: vi.fn() }));

const account: ReturnType<typeof useAccount> = {
  ready: true, signedIn: true, busy: false, accountError: "",
  signIn: vi.fn(), edit: vi.fn(), logout: vi.fn(),
  userId: "student-1", token: "test-token",
  profile: { id: "student-1", role: ROLE.STUDENT, phone: null, email: "student@example.test", name: "Student" },
};

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it("keeps the video unavailable when the backend refuses playback", async () => {
  vi.mocked(useAccount).mockReturnValue(account);
  vi.mocked(getLecturePlayback).mockRejectedValueOnce(new ApiError({
    code: ERROR_CODE.NOT_ENROLLED, message: "Denied", requestId: "request-1",
  }));

  const { container } = render(<WatchLecture lectureId="lecture-1" />);

  expect((await screen.findByRole("alert")).textContent).toMatch(/paid enrollment/);
  expect(container.querySelector("video")).toBeNull();
  expect(getLecturePlayback).toHaveBeenCalledWith("lecture-1", "test-token", expect.any(AbortSignal));
});

it("requests a fresh playback response when the student retries", async () => {
  vi.mocked(useAccount).mockReturnValue(account);
  vi.mocked(getLecturePlayback).mockRejectedValueOnce(new Error("Unavailable")).mockResolvedValueOnce({
    url: "https://example.test/lecture.mp4",
    expiresAt: "2030-01-01T00:00:00.000Z",
    lecture: { id: "lecture-1", name: "Linear equations", courseId: "course-1", courseSlug: "algebra" },
  });

  const { container } = render(<WatchLecture lectureId="lecture-1" />);
  fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

  await screen.findByRole("heading", { name: "Linear equations", level: 1 });
  expect(container.querySelector("video")?.src).toBe("https://example.test/lecture.mp4");
  expect(getLecturePlayback).toHaveBeenCalledTimes(2);
});
