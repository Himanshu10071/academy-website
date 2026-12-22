"use client";

import { ROLE, isIndianMobile } from "@academy/shared";
import Link from "next/link";
import { useRef } from "react";

import { useAccount } from "./AccountProvider";

export function AccountMenu() {
  const { profile, busy, edit, logout } = useAccount();
  const menu = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  function close(restoreFocus = false) {
    if (menu.current) menu.current.open = false;
    if (restoreFocus) trigger.current?.focus();
  }

  return <details className="account-menu" ref={menu}
    onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) close();
    }}
    onKeyDown={(event) => {
      if (event.key === "Escape" && event.currentTarget.open) {
        event.preventDefault();
        close(true);
      }
    }}>
    <summary className="button button-secondary account-trigger" ref={trigger}>
      Account
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none">
        <path d="m4 6 4 4 4-4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </summary>
    <div className="account-dropdown">
      {profile && <>
        <p className="account-menu-name">{profile.name}</p>
        <Link href="/my-courses" onClick={() => close()}>My Courses</Link>
        {profile.role === ROLE.ADMIN && <Link href="/admin" onClick={() => close()}>Manage catalog</Link>}
        <button type="button" onClick={() => { close(true); edit("edit"); }}>Edit profile</button>
        {!isIndianMobile(profile.phone) && <button type="button" onClick={() => { close(true); edit("phone"); }}>Add phone number</button>}
      </>}
      <button type="button" disabled={busy} onClick={() => { close(true); void logout(); }}>Sign out</button>
    </div>
  </details>;
}
