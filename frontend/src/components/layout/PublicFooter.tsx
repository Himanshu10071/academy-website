import Link from "next/link";

import { PublicBrand } from "./PublicBrand";

export function PublicFooter() {
  return <footer className="public-footer">
    <div className="public-wrap footer-content">
      <PublicBrand />
      <nav className="public-links" aria-label="Footer">
        <Link href="/#courses">Courses</Link>
        <Link href="/#demos">Free demos</Link>
      </nav>
      <small>© {new Date().getFullYear()} Prince Academy</small>
    </div>
  </footer>;
}
