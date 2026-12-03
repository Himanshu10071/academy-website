import type { Metadata } from "next";
import type { ReactNode } from "react";

import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource-variable/geist/wght.css";
import "./globals.css";
import "./account.css";
import "./payment-confirmation.css";

export const metadata: Metadata = {
  title: "Prince Academy",
  description: "Recorded video courses from expert teachers at Prince Academy.",
  icons: { icon: { url: "/academy-logo.svg", type: "image/svg+xml" } },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
