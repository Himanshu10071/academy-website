import type { ReactNode } from "react";

import { AdminGate } from "../../../components/admin/AdminGate";
import { AcademyHeader } from "../../../components/layout/AcademyHeader";
import { AccountProvider } from "../../../components/layout/AccountProvider";
import "../../public.css";
import "../../admin.css";
import "../../admin-finance.css";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <div className="public-site admin-site">
    <AccountProvider>
      <a className="skip-link" href="#admin-content">Skip to content</a>
      <AcademyHeader />
      <AdminGate>{children}</AdminGate>
    </AccountProvider>
  </div>;
}
