import type { ReactNode } from "react";

import { AcademyHeader } from "../../components/layout/AcademyHeader";
import { AccountProvider } from "../../components/layout/AccountProvider";
import "../public.css";
import "../learning.css";
import "../transactions.css";
import "../student-refunds.css";

export default function StudentLayout({ children }: { children: ReactNode }) {
  return <div className="student-site">
    <AccountProvider>
      <a className="skip-link" href="#student-content">Skip to content</a>
      <AcademyHeader />
      <div id="student-content" tabIndex={-1}>{children}</div>
    </AccountProvider>
  </div>;
}
