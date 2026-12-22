"use client";

import { createContext, useContext, type ReactNode } from "react";

import { useOwnedCourses } from "../../hooks/use-owned-courses";
import { useAccount } from "../layout/AccountProvider";

const CourseOwnership = createContext<ReturnType<typeof useOwnedCourses>>(undefined);

export function CourseOwnershipProvider({ children }: { children: ReactNode }) {
  const { token } = useAccount();
  const ownership = useOwnedCourses(token);
  return <CourseOwnership.Provider value={ownership}>{children}</CourseOwnership.Provider>;
}

export function useCourseOwnership() {
  return useContext(CourseOwnership);
}
