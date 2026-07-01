import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Borlaman Admin",
  description: "Business operations dashboard for Borlaman waste collection."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="min-h-screen bg-stone-50 text-stone-950">
          <header className="border-b border-stone-200 bg-white">
            <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
              <Link href="/dashboard" className="text-lg font-bold text-emerald-700">
                Borlaman Admin
              </Link>
              <nav className="flex items-center gap-5 text-sm font-medium text-stone-600">
                <Link href="/dashboard">Dashboard</Link>
                <Link href="/requests">Requests</Link>
                <Link href="/collectors">Collectors</Link>
              </nav>
            </div>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
