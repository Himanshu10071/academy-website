"use client";

import { ROLE } from "@academy/shared";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAccount } from "../layout/AccountProvider";

const destinations = [
  { href: "/admin/courses", label: "Courses" },
  { href: "/admin/teachers", label: "Teachers" },
  { href: "/admin/demos", label: "Demos" },
  { href: "/admin/payments", label: "Payments" },
];

export function AdminGate({ children }: { children: ReactNode }) {
  const { ready, signedIn, profile, token, accountError } = useAccount();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = Boolean(token && profile?.role === ROLE.ADMIN);
  const denied = (ready && !signedIn) || Boolean(profile && profile.role !== ROLE.ADMIN);

  useEffect(() => {
    if (denied) router.replace("/");
  }, [denied, router]);

  if (!allowed) {
    return <main id="admin-content" tabIndex={-1} className="public-wrap sections"><p role="status">
      {denied ? "Returning to the homepage…" : accountError || "Checking admin access…"}
    </p></main>;
  }

  return (
    <div className="public-wrap admin-workspace">
      <aside>
        <p className="admin-section-label">Admin workspace</p>
        <nav className="admin-workspace-nav" aria-label="Admin navigation">
          {destinations.map(({ href, label }) => <Link key={href} href={href}
            aria-current={pathname === href || pathname.startsWith(href + "/") ||
              href === "/admin/payments" && pathname === "/admin/refunds" ? "page" : undefined}>{label}</Link>)}
        </nav>
      </aside>
      <main id="admin-content" tabIndex={-1} className="admin-main" key={profile?.id}>{children}</main>
    </div>
  );
}
