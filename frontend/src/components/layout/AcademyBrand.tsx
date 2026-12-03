import Image from "next/image";
import Link from "next/link";

export function AcademyBrand() {
  return <Link className="brand-link" href="/">
    <Image className="brand-logo" src="/academy-logo.svg" alt="" width={48} height={48} unoptimized />
    <span>Prince Academy</span>
  </Link>;
}
