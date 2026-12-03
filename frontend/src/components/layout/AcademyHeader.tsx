"use client";

import Link from "next/link";

import { AcademyBrand } from "./AcademyBrand";
import { AccountMenu } from "./AccountMenu";
import { useAccount } from "./AccountProvider";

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
  const { signedIn } = useAccount();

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
        {signedIn ? <AccountMenu /> : publicNavigation
          ? <Link className="button button-secondary" href="/login">Sign in</Link>
          : <GoogleSignIn />}
      </div>
    </header>
  );
}
