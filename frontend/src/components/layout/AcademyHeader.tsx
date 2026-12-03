"use client";

import { ROLE } from "@academy/shared";
import Link from "next/link";

import { useAccount } from "./AccountProvider";
import { AcademyBrand } from "./AcademyBrand";

export function GoogleSignIn({ primary = false }: { primary?: boolean }) {
  const { signedIn, ready, busy, signIn } = useAccount();
  if (signedIn) return null;

  return (
    <button className={`button ${primary ? "button-primary" : "button-secondary"}`}
      type="button" disabled={!ready || busy} onClick={() => void signIn()}>
      {busy ? "Opening Google…" : "Sign in with Google"}
    </button>
  );
}

export function AcademyHeader({ publicNavigation = false }: { publicNavigation?: boolean }) {
  const { profile, signedIn, busy, logout, edit } = useAccount();

  return (
    <header className={publicNavigation ? "public-header" : "site-header"}>
      <div className={publicNavigation ? "public-wrap public-header-content" : "container header-inner"}>
        <AcademyBrand />
        {publicNavigation &&
          <nav className="public-links header-links" aria-label="Explore Prince Academy">
            <Link href="/#courses">Courses</Link>
            <Link href="/#demos">Free demos</Link>
          </nav>
        }
        {signedIn ? (
          <div className="account-actions">
            {profile && <>
              <span className="account-name">{profile.name}</span>
              <Link className="button button-quiet" href="/my-courses">My Courses</Link>
              {profile.role === ROLE.ADMIN && <Link className="button button-quiet" href="/admin">Manage catalog</Link>}
              <button className="button button-quiet" type="button" onClick={() => edit(profile.phone?.trim() ? "edit" : "phone")}>
                {profile.phone?.trim() ? "Edit profile" : "Add phone number"}
              </button>
              {!profile.phone?.trim() && <button className="button button-quiet" type="button" onClick={() => edit("edit")}>Edit profile</button>}
            </>}
            <button className="button button-secondary" type="button" disabled={busy} onClick={logout}>Logout</button>
          </div>
        ) : publicNavigation
          ? <Link className="button button-secondary" href="/login">Sign in</Link>
          : <GoogleSignIn />}
      </div>
    </header>
  );
}
