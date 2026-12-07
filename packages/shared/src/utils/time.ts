export function isAtLeastTwoHoursFromNow(date: Date) {
  return date.getTime() - Date.now() >= 2 * 60 * 60 * 1000;
}

export function formatGhs(amount: number) {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2
  }).format(amount);
}

/** The pickup windows residents can book, in the format stored on requests. */
export const pickupTimeSlots = [
  "8:00 AM",
  "9:00 AM",
  "10:00 AM",
  "11:00 AM",
  "12:00 PM",
  "1:00 PM",
  "2:00 PM",
  "3:00 PM",
  "4:00 PM"
] as const;

/** YYYY-MM-DD for the device's local day (toISOString would give the UTC day). */
export function localDateString(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** The next `days` local dates, starting today, as YYYY-MM-DD. */
export function upcomingPickupDates(days = 7, from = new Date()) {
  return Array.from({ length: days }, (_, offset) => {
    const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + offset);
    return localDateString(date);
  });
}

/** When a slot like "1:00 PM" on a YYYY-MM-DD date starts, in local time. */
export function slotStartsAt(date: string, slot: string) {
  const [year, month, day] = date.split("-").map(Number);
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(slot.trim());
  if (!year || !month || !day || !match) return null;

  let hours = Number(match[1]) % 12;
  if (match[3]!.toUpperCase() === "PM") hours += 12;
  return new Date(year, month - 1, day, hours, Number(match[2]));
}

/** Same-day pickups need two hours' notice; earlier slots can't be booked. */
export function isSlotBookable(date: string, slot: string) {
  const startsAt = slotStartsAt(date, slot);
  return Boolean(startsAt && isAtLeastTwoHoursFromNow(startsAt));
}

/** "Today", "Tomorrow" or e.g. "Wed 10 Dec" for a YYYY-MM-DD date. */
export function formatPickupDate(date: string, today = new Date()) {
  if (date === localDateString(today)) return "Today";
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  if (date === localDateString(tomorrow)) return "Tomorrow";

  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return date;
  return new Date(year, month - 1, day).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short"
  });
}
