import Link from "next/link";

import { AcademyBrand } from "../components/layout/AcademyBrand";
import { PublicFooter } from "../components/layout/PublicFooter";
import { Arrow } from "../components/ui/Arrow";
import "./public.css";

export default function NotFound() {
  return <div className="public-site">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="public-header">
      <div className="public-wrap public-header-content"><AcademyBrand /></div>
    </header>
    <main id="main-content" tabIndex={-1} className="public-wrap recovery-page not-found-page">
      <h1>Page not found</h1>
      <p>This page may have moved. Browse the current courses or return to the homepage.</p>
      <div className="actions">
        <Link className="button button-primary" href="/#courses">Browse courses <Arrow /></Link>
        <Link className="button button-secondary" href="/">Go to homepage</Link>
      </div>
    </main>
    <PublicFooter />
  </div>;
}
