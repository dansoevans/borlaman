import { BadgeCent, Recycle, Truck, UsersRound } from "lucide-react";
import type { ReactNode } from "react";

/** The split screen shared by sign-in, invite and password-reset pages. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-emerald-800 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-emerald-700/60" />
        <div className="absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-emerald-900/50" />
        <div className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-emerald-800">
            <Recycle size={22} />
          </span>
          <span className="text-lg font-bold">Borlaman Admin</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">Run your collection business from one place.</h1>
          <ul className="mt-8 space-y-4 text-emerald-50">
            {[
              { icon: Truck, text: "See every pickup live, assign collectors and step in when one is stuck." },
              { icon: UsersRound, text: "Add collectors, set their rates and areas, and suspend them when needed." },
              { icon: BadgeCent, text: "Track cash and online payments and export them for your books." }
            ].map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-700">
                  <Icon size={16} />
                </span>
                <span className="text-[15px] leading-relaxed">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-emerald-200">Admin accounts are separate from the resident and collector apps.</p>
      </section>

      <section className="flex items-center justify-center bg-[#F7F7F5] px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Recycle size={20} />
            </span>
            <span className="text-lg font-bold text-stone-900">Borlaman Admin</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-stone-900">{title}</h2>
          <p className="mt-1 text-stone-500">{subtitle}</p>
          <div className="mt-6 space-y-4">{children}</div>
        </div>
      </section>
    </div>
  );
}
