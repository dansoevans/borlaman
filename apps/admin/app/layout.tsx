import "./globals.css";
import type { Metadata } from "next";
import { AdminProvider } from "../lib/admin";

export const metadata: Metadata = {
  title: "Borlaman Admin",
  description: "Run your Borlaman waste collection business: pickups, collectors, payments and pricing."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <AdminProvider>{children}</AdminProvider>
      </body>
    </html>
  );
}
