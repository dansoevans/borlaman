"use client";

import { requestStatusLabels, type RequestStatus } from "@borlaman/shared";
import { Loader2, X, type LucideIcon } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cx } from "../lib/format";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "soft";

const buttonVariants: Record<ButtonVariant, string> = {
  primary: "bg-emerald-700 text-white hover:bg-emerald-800 shadow-sm",
  secondary: "border border-stone-300 bg-white text-stone-800 hover:bg-stone-50",
  ghost: "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
  danger: "bg-rose-50 text-rose-700 hover:bg-rose-100",
  soft: "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon: Icon,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  icon?: LucideIcon;
}) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:cursor-not-allowed disabled:opacity-60",
        size === "sm" ? "h-8 px-3 text-xs" : size === "lg" ? "h-12 px-5 text-base" : "h-10 px-4 text-sm",
        buttonVariants[variant],
        className
      )}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : Icon ? <Icon size={size === "sm" ? 14 : 16} /> : null}
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx("rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_2px_rgba(28,25,23,0.04)]", className)}>{children}</section>;
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string | undefined; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5">
      <div>
        <h2 className="text-[15px] font-semibold text-stone-900">{title}</h2>
        {subtitle ? <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900 sm:text-[28px]">{title}</h1>
        {subtitle ? <p className="mt-1 text-[15px] text-stone-500">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

const statusTones: Record<RequestStatus, string> = {
  pending: "bg-amber-50 text-amber-800 [&>i]:bg-amber-500",
  assigned: "bg-sky-50 text-sky-800 [&>i]:bg-sky-500",
  accepted: "bg-sky-50 text-sky-800 [&>i]:bg-sky-500",
  on_the_way: "bg-violet-50 text-violet-800 [&>i]:bg-violet-500",
  arrived: "bg-violet-50 text-violet-800 [&>i]:bg-violet-500",
  picked_up: "bg-emerald-50 text-emerald-800 [&>i]:bg-emerald-500",
  awaiting_payment: "bg-orange-50 text-orange-800 [&>i]:bg-orange-500",
  completed: "bg-emerald-50 text-emerald-800 [&>i]:bg-emerald-600",
  cancelled: "bg-stone-100 text-stone-600 [&>i]:bg-stone-400"
};

export function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", statusTones[status])}>
      <i className="h-1.5 w-1.5 rounded-full" />
      {requestStatusLabels[status]}
    </span>
  );
}

type Tone = "brand" | "neutral" | "warning" | "danger" | "info";
const pillTones: Record<Tone, string> = {
  brand: "bg-emerald-50 text-emerald-800",
  neutral: "bg-stone-100 text-stone-700",
  warning: "bg-amber-50 text-amber-800",
  danger: "bg-rose-50 text-rose-700",
  info: "bg-sky-50 text-sky-800"
};

export function Pill({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", pillTones[tone])}>{children}</span>;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand"
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  icon: LucideIcon;
  tone?: "brand" | "warning" | "info" | "neutral";
}) {
  const iconTone = {
    brand: "bg-emerald-50 text-emerald-700",
    warning: "bg-amber-50 text-amber-700",
    info: "bg-sky-50 text-sky-700",
    neutral: "bg-stone-100 text-stone-600"
  }[tone];
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-stone-500">{label}</span>
        <span className={cx("flex h-9 w-9 items-center justify-center rounded-xl", iconTone)}>
          <Icon size={18} />
        </span>
      </div>
      <div className="mt-3 text-[28px] font-bold tracking-tight text-stone-900 tabular-nums">{value}</div>
      {hint ? <div className="mt-1 text-sm text-stone-500">{hint}</div> : null}
    </Card>
  );
}

export function Avatar({ label, className }: { label: string; className?: string | undefined }) {
  return (
    <span className={cx("flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800", className)}>
      {label}
    </span>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange
}: {
  options: Array<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex max-w-full overflow-x-auto rounded-xl bg-stone-200/60 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cx(
            "flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors",
            value === option.value ? "bg-white text-stone-900 shadow-sm" : "text-stone-500 hover:text-stone-800"
          )}
        >
          {option.label}
          {option.count !== undefined ? (
            <span className={cx("text-xs tabular-nums", value === option.value ? "text-emerald-700" : "text-stone-400")}>{option.count}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}

/** Field styles. Width, height and text size are defaults a caller's className replaces, since plain class joining cannot override them. */
function fieldClass(className: string | undefined, height = "h-11") {
  const has = (pattern: RegExp) => (className ?? "").split(/\s+/).some((name) => pattern.test(name));
  return cx(
    fieldBase,
    has(/^w-/) ? null : "w-full",
    has(/^h-/) ? null : height,
    has(/^text-(xs|sm|base|lg|\[)/) ? null : "text-[15px]",
    className
  );
}

const fieldBase =
  "rounded-xl border border-stone-300 bg-white px-3 text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10 disabled:bg-stone-50";

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | undefined; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-stone-700">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-sm text-rose-600">{error}</span> : hint ? <span className="mt-1.5 block text-sm text-stone-500">{hint}</span> : null}
    </label>
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={fieldClass(className)} />;
}

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...props} className={cx(fieldClass(className), "pr-8")}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={cx(fieldClass(className, "min-h-24"), "py-2.5")} />;
}

export function EmptyState({ icon: Icon, title, body, action }: { icon: LucideIcon; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
        <Icon size={22} />
      </span>
      <h3 className="mt-4 font-semibold text-stone-900">{title}</h3>
      {body ? <p className="mt-1 max-w-sm text-sm text-stone-500">{body}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("animate-pulse rounded-lg bg-stone-200/70", className)} />;
}

export function Notice({ tone = "danger", children }: { tone?: "danger" | "success"; children: ReactNode }) {
  return (
    <div className={cx("rounded-xl px-4 py-3 text-sm font-medium", tone === "danger" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-800")}>
      {children}
    </div>
  );
}

/** A panel that slides in from the right; closes on Escape or a click outside. */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode | undefined;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div className={cx("fixed inset-0 z-50", open ? "" : "pointer-events-none")} aria-hidden={!open}>
      <div className={cx("absolute inset-0 bg-stone-950/30 transition-opacity", open ? "opacity-100" : "opacity-0")} onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        className={cx(
          "absolute inset-y-0 right-0 flex w-full max-w-lg flex-col bg-[#F7F7F5] shadow-2xl transition-transform duration-200",
          open ? "translate-x-0" : "translate-x-full"
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-stone-200 bg-white px-6 py-5">
          <div className="min-w-0">
            <div className="text-lg font-bold text-stone-900">{title}</div>
            {subtitle ? <div className="mt-0.5 text-sm text-stone-500">{subtitle}</div> : null}
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100" aria-label="Close">
            <X size={20} />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer ? <footer className="border-t border-stone-200 bg-white px-6 py-4">{footer}</footer> : null}
      </aside>
    </div>
  );
}

export function Table({ head, children }: { head: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="border-b border-stone-200 text-xs font-semibold uppercase tracking-wide text-stone-500">{head}</thead>
        <tbody className="divide-y divide-stone-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return <th className={cx("whitespace-nowrap px-5 py-3 font-semibold", className)}>{children}</th>;
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cx("px-5 py-3.5 align-middle", className)}>{children}</td>;
}
