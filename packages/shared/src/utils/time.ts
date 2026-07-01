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
