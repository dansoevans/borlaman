import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import type { ComponentType } from "react";
import { Pressable, Text, View } from "react-native";
import { colors } from "../tokens";

/** Selectable pill used for filters, waste types, days and time slots. */
export function Chip({
  label,
  selected = false,
  disabled = false,
  onPress,
  icon: Icon,
  sublabel,
  className
}: {
  label: string;
  selected?: boolean | undefined;
  disabled?: boolean | undefined;
  onPress?: (() => void) | undefined;
  icon?: ComponentType<{ size?: number; color?: string }> | undefined;
  sublabel?: string | undefined;
  className?: string | undefined;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => undefined);
        onPress?.();
      }}
      className={clsx(
        "flex-row items-center gap-2 rounded-2xl border px-4 py-2.5",
        selected
          ? "border-emerald-700 bg-emerald-700"
          : disabled
            ? "border-stone-100 bg-stone-100 dark:border-stone-900 dark:bg-stone-900"
            : "border-stone-200 bg-white active:bg-stone-50 dark:border-stone-700 dark:bg-stone-900",
        className
      )}
    >
      {Icon ? <Icon size={16} color={selected ? colors.white : disabled ? colors.textSubtle : colors.textMuted} /> : null}
      <View>
        <Text
          className={clsx(
            "text-[15px] font-semibold",
            selected ? "text-white" : disabled ? "text-stone-400 line-through dark:text-stone-600" : "text-stone-800 dark:text-stone-100"
          )}
        >
          {label}
        </Text>
        {sublabel ? (
          <Text className={clsx("text-xs", selected ? "text-emerald-100" : "text-stone-500 dark:text-stone-400")}>{sublabel}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}
