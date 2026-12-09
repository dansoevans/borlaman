import { formatGhs } from "@borlaman/shared";

/** Money in the same "GH₵20.00" form the resident app uses. */
export function ghs(amount: number | null | undefined) {
  return formatGhs(Number(amount ?? 0));
}

/** "2:05 PM, 8 Dec" */
export function eventTime(iso: string) {
  const date = new Date(iso);
  const time = date.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
  const day = date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return `${time}, ${day}`;
}

export function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Monday 00:00 of the current week. */
export function startOfWeek(now = new Date()) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  return start;
}

export function goBackOr(router: { canGoBack: () => boolean; back: () => void; replace: (href: never) => void }, fallback: string) {
  if (router.canGoBack()) router.back();
  else router.replace(fallback as never);
}
