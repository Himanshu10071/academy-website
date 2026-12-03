import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { AcademyBrand } from "../../components/layout/AcademyBrand";
import { AccountProvider } from "../../components/layout/AccountProvider";
import { LoginAction } from "../../components/layout/LoginAction";
import { Arrow } from "../../components/ui/Arrow";
import "../public.css";
import "./login.css";

export const metadata: Metadata = { title: "Sign in | Prince Academy" };

export default function LoginPage() {
  return <div className="public-site">
    <AccountProvider>
      <a className="skip-link" href="#sign-in">Skip to sign in</a>
      <main className="public-wrap login-layout">
        <div className="login-intro">
          <AcademyBrand />
          <div>
            <p className="login-intro-title">Make time to learn.</p>
            <p>Recorded courses you can return to whenever you need them.</p>
          </div>
          <Image src="/study-session.webp" alt="" width={720} height={540} unoptimized preload />
        </div>
        <section className="login-panel" aria-labelledby="sign-in" tabIndex={-1} id="sign-in-panel">
          <h1 id="sign-in" tabIndex={-1}>Sign in</h1>
          <p>Use your Google account to access your courses or enroll in a new one.</p>
          <LoginAction />
          <Link className="public-text-link" href="/#courses"><Arrow direction="left" /> Browse courses</Link>
        </section>
      </main>
    </AccountProvider>
  </div>;
}
