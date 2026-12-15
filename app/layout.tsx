
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZAMORA | School Management System",
  description: "ZAMORA - School and college management portal",
  manifest: "/manifest.json",
  themeColor: "#123c35"
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
