import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import { Pressable, Text, View } from "react-native";

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  className?: string | undefined;
}) {
  return (
    <View className={clsx("flex-row rounded-2xl bg-stone-200/70 p-1 dark:bg-stone-800", className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              void Haptics.selectionAsync().catch(() => undefined);
              onChange(option.value);
            }}
            className={clsx("flex-1 flex-row items-center justify-center gap-1 rounded-xl py-2", active && "bg-white dark:bg-stone-950")}
          >
            <Text
              className={clsx(
                "text-sm font-semibold",
                active ? "text-stone-900 dark:text-stone-50" : "text-stone-500 dark:text-stone-400"
              )}
            >
              {option.label}
            </Text>
            {option.count ? <Text className="text-xs font-semibold text-emerald-700">{option.count}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
