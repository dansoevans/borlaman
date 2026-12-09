"use client";

import { BadgeCent, Home, LayoutDashboard, LogOut, MapIcon, Recycle, Settings, ShieldCheck, Truck, UsersRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useReadyAdmin } from "../lib/admin";
import { cx, initials } from "../lib/format";
import { Avatar } from "./ui";

const nav = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/requests", label: "Pickups", icon: Truck },
  { href: "/map", label: "Live map", icon: MapIcon },
  { href: "/collectors", label: "Collectors", icon: UsersRound },
  { href: "/residents", label: "Residents", icon: Home },
  { href: "/payments", label: "Payments", icon: BadgeCent },
  { href: "/team", label: "Admins", icon: ShieldCheck },
  { href: "/settings", label: "Settings", icon: Settings }
];

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { profile, business, signOut } = useReadyAdmin();

  return (
    <div className="min-h-screen bg-[#F7F7F5] lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-stone-200 bg-white lg:flex">
        <div className="flex items-center gap-3 px-5 py-5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Recycle size={20} />
          </span>
          <div className="min-w-0">
            <div className="truncate font-bold text-stone-900">{business.name}</div>
            <div className="text-xs font-medium text-stone-500">Borlaman Admin</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3 py-2">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cx(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
                  active ? "bg-emerald-50 text-emerald-800" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                )}
              >
                <Icon size={18} className={active ? "text-emerald-700" : "text-stone-400"} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-stone-200 p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <Avatar label={initials(profile.full_name)} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-stone-900">{profile.full_name ?? "Admin"}</div>
              <div className="text-xs text-stone-500">{profile.role === "super_admin" ? "Platform admin" : "Business admin"}</div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-lg p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Phones and tablets: a top bar with scrolling tabs instead of the sidebar. */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 text-white">
              <Recycle size={16} />
            </span>
            <span className="font-bold text-stone-900">{business.name}</span>
          </div>
          <button type="button" onClick={() => void signOut()} className="text-sm font-semibold text-stone-500">
            Sign out
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {nav.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={cx(
                "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold",
                pathname.startsWith(href) ? "bg-emerald-50 text-emerald-800" : "text-stone-600"
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</main>
    </div>
  );
}
