import { clsx } from "clsx";
import type { ComponentType } from "react";
import { Text, View } from "react-native";
import { haptic, PressableScale } from "../motion";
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
    <PressableScale
      accessibilityRole="button"
      scaleTo={0.95}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={() => {
        haptic("selection");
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
    </PressableScale>
  );
}
