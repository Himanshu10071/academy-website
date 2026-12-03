import type { ReactNode } from "react";

import { AcademyHeader } from "../../components/layout/AcademyHeader";
import { AccountProvider } from "../../components/layout/AccountProvider";
import { PublicFooter } from "../../components/layout/PublicFooter";
import "../public.css";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return <div className="public-site">
    <AccountProvider>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <AcademyHeader publicNavigation />
      {children}
      <PublicFooter />
    </AccountProvider>
  </div>;
}
