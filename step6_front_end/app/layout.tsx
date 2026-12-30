// Wraps the page: fonts, colours and the title
import "@fontsource-variable/figtree";
import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteLine, siteName } from "@/lib/site";

export const metadata: Metadata = { title: siteName, description: siteLine };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
