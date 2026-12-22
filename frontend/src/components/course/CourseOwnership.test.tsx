import { ROLE } from "@academy/shared";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { useAccount } from "../layout/AccountProvider";
import { CourseOwnershipProvider } from "./CourseOwnership";
import { CoursePurchase } from "./CoursePurchase";
import { CourseCurriculum } from "./Curriculum";

vi.mock("../layout/AccountProvider", () => ({ useAccount: vi.fn() }));

const course = { id: "course-1", slug: "maths", pricePaise: 50000 };
const lectures = [{ id: "lecture-1", lectureNumber: 1, name: "Introduction", duration: 60 }];
const account: ReturnType<typeof useAccount> = {
  ready: true, signedIn: true, busy: false, accountError: "", signIn: vi.fn(), edit: vi.fn(), logout: vi.fn(),
  userId: "student-1", token: "student-token",
  profile: { id: "student-1", role: ROLE.STUDENT, phone: "+919000000010", email: "student@example.test", name: "Student" },
};
const fetchRequest = vi.fn<typeof fetch>();

function CourseControls() {
  return <CourseOwnershipProvider>
    <CoursePurchase course={course} />
    <CourseCurriculum courseId={course.id} lectures={lectures} />
  </CourseOwnershipProvider>;
}

beforeEach(() => {
  fetchRequest.mockReset();
  vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example.test");
  vi.stubGlobal("fetch", fetchRequest);
  vi.mocked(useAccount).mockReturnValue(account);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("unlocks both course controls using one enrollment request and drops access on account change", async () => {
  fetchRequest.mockResolvedValueOnce(Response.json([{ id: course.id }]));
  const { rerender } = render(<CourseControls />);

  expect((await screen.findByRole("link", { name: "View lessons" })).getAttribute("href")).toBe("#curriculum-heading");
  expect(screen.getByRole("link", { name: "1. Introduction" }).getAttribute("href")).toBe("/watch/lecture-1");
  expect(fetchRequest).toHaveBeenCalledTimes(1);
  expect(String(fetchRequest.mock.calls[0][0])).toBe("https://api.example.test/api/v1/me/enrollments");

  fetchRequest.mockResolvedValueOnce(Response.json([]));
  vi.mocked(useAccount).mockReturnValue({
    ...account, token: "other-token", userId: "student-2", profile: { ...account.profile!, id: "student-2" },
  });
  rerender(<CourseControls />);

  expect(screen.queryByRole("link", { name: "1. Introduction" })).toBeNull();
  expect(await screen.findByRole("link", { name: /buy for/i })).toBeTruthy();
  expect(screen.getByText("Locked")).toBeTruthy();
  expect(fetchRequest).toHaveBeenCalledTimes(2);
});

it("makes no enrollment request for signed-out visitors", () => {
  vi.mocked(useAccount).mockReturnValue({ ...account, signedIn: false, profile: undefined, token: undefined });
  render(<CourseControls />);

  expect(screen.getByRole("button", { name: "Sign in to buy" })).toBeTruthy();
  expect(screen.getByText("Locked")).toBeTruthy();
  expect(fetchRequest).not.toHaveBeenCalled();
});

it("keeps the lessons locked when the shared request fails", async () => {
  fetchRequest.mockRejectedValueOnce(new Error("Network unavailable"));
  render(<CourseControls />);

  await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("Could not check course access"));
  expect(screen.getByText("Locked")).toBeTruthy();
  expect(fetchRequest).toHaveBeenCalledTimes(1);
});
