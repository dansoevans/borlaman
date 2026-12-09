import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { colors } from "../tokens";

/**
 * Header for every screen. Tab screens show a large title; pushed screens pass
 * onBack and get a compact title with a back button.
 */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right
}: {
  title: string;
  subtitle?: string | undefined;
  onBack?: (() => void) | undefined;
  right?: ReactNode | undefined;
}) {
  if (onBack) {
    return (
      <View className="mb-5 flex-row items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={10}
          onPress={onBack}
          className="h-11 w-11 items-center justify-center rounded-full border border-stone-200 bg-white active:opacity-70 dark:border-stone-800 dark:bg-stone-900"
        >
          <ChevronLeft size={22} color={colors.text} />
        </Pressable>
        <View className="flex-1">
          <Text className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-50" numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text className="text-[13px] text-stone-500 dark:text-stone-400" numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    );
  }

  return (
    <View className="mb-6 flex-row items-end justify-between gap-3">
      <View className="flex-1">
        <Text className="text-[30px] font-bold tracking-tight text-stone-900 dark:text-stone-50" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? <Text className="mt-1 text-[15px] text-stone-500 dark:text-stone-400">{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}
