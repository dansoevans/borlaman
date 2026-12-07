import { clsx } from "clsx";
import { Check } from "lucide-react-native";
import { Text, View } from "react-native";
import { colors } from "../tokens";

export interface TimelineItem {
  key: string;
  title: string;
  detail?: string | null | undefined;
  time?: string | null | undefined;
  state: "done" | "current" | "upcoming";
}

/** Vertical progress list: done steps are ticked, the current one is highlighted. */
export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <View>
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <View key={item.key} className="flex-row gap-3">
            <View className="items-center">
              <View
                className={clsx(
                  "h-6 w-6 items-center justify-center rounded-full",
                  item.state === "done" && "bg-emerald-600",
                  item.state === "current" && "border-[3px] border-emerald-600 bg-white dark:bg-stone-900",
                  item.state === "upcoming" && "border-2 border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900"
                )}
              >
                {item.state === "done" ? <Check size={14} color={colors.white} strokeWidth={3} /> : null}
              </View>
              {!last ? (
                <View className={clsx("w-0.5 flex-1", item.state === "done" ? "bg-emerald-600" : "bg-stone-200 dark:bg-stone-700")} style={{ minHeight: 18 }} />
              ) : null}
            </View>
            <View className={clsx("flex-1", !last && "pb-4")}>
              <View className="flex-row items-center justify-between gap-2">
                <Text
                  className={clsx(
                    "text-[15px]",
                    item.state === "current" ? "font-bold text-emerald-800 dark:text-emerald-200" : item.state === "done" ? "font-medium text-stone-900 dark:text-stone-100" : "text-stone-400 dark:text-stone-500"
                  )}
                >
                  {item.title}
                </Text>
                {item.time ? <Text className="text-xs text-stone-400 dark:text-stone-500">{item.time}</Text> : null}
              </View>
              {item.detail ? <Text className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400">{item.detail}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
