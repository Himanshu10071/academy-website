import Link from "next/link";

import { Mark } from "../ui/Mark";

export function PublicBrand() {
  return <Link className="brand-link" href="/"><Mark /><span>Prince Academy</span></Link>;
}
