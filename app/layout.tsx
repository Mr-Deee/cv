import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CVPro — Build and keep your CVs",
  description: "Create professional CVs from 16 templates, save them to your account and edit them anytime.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
