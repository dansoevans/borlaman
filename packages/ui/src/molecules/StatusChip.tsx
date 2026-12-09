import { requestStatusLabels, type RequestStatus } from "@borlaman/shared";
import { clsx } from "clsx";
import { Text, View } from "react-native";

const tones: Record<RequestStatus, [string, string, string]> = {
  pending: ["bg-amber-50 dark:bg-amber-950", "bg-amber-500", "text-amber-800 dark:text-amber-200"],
  assigned: ["bg-sky-50 dark:bg-sky-950", "bg-sky-500", "text-sky-800 dark:text-sky-200"],
  accepted: ["bg-sky-50 dark:bg-sky-950", "bg-sky-500", "text-sky-800 dark:text-sky-200"],
  on_the_way: ["bg-violet-50 dark:bg-violet-950", "bg-violet-500", "text-violet-800 dark:text-violet-200"],
  arrived: ["bg-violet-50 dark:bg-violet-950", "bg-violet-500", "text-violet-800 dark:text-violet-200"],
  picked_up: ["bg-emerald-50 dark:bg-emerald-950", "bg-emerald-500", "text-emerald-800 dark:text-emerald-200"],
  awaiting_payment: ["bg-orange-50 dark:bg-orange-950", "bg-orange-500", "text-orange-800 dark:text-orange-200"],
  completed: ["bg-emerald-50 dark:bg-emerald-950", "bg-emerald-600", "text-emerald-800 dark:text-emerald-200"],
  cancelled: ["bg-stone-100 dark:bg-stone-800", "bg-stone-400", "text-stone-600 dark:text-stone-300"]
};

export function StatusChip({ status, className }: { status: RequestStatus; className?: string }) {
  const [bg, dot, text] = tones[status];
  return (
    <View className={clsx("self-start flex-row items-center gap-1.5 rounded-full px-2.5 py-1", bg, className)}>
      <View className={clsx("h-1.5 w-1.5 rounded-full", dot)} />
      <Text className={clsx("text-xs font-semibold", text)}>{requestStatusLabels[status]}</Text>
    </View>
  );
}
