"use client";

import Link from "next/link";

import { GoogleSignIn } from "./AcademyHeader";
import { useAccount } from "./AccountProvider";

export function LoginAction() {
  const { signedIn, profile, accountError } = useAccount();
  if (profile) return <Link className="button button-primary" href="/my-courses">Go to My Courses</Link>;
  if (signedIn) return accountError ? null : <p>Checking your account…</p>;
  return <GoogleSignIn primary />;
}
