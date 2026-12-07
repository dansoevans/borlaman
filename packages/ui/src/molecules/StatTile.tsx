import { clsx } from "clsx";
import type { ComponentType } from "react";
import { Text, View } from "react-native";
import { colors, shadow } from "../tokens";

export function StatTile({
  label,
  value,
  icon: Icon,
  className
}: {
  label: string;
  value: string | number;
  icon?: ComponentType<{ size?: number; color?: string }> | undefined;
  className?: string | undefined;
}) {
  return (
    <View
      className={clsx("flex-1 rounded-3xl border border-stone-200/70 bg-white p-4 dark:border-stone-800 dark:bg-stone-900", className)}
      style={shadow.card}
    >
      {Icon ? (
        <View className="mb-3 h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 dark:bg-emerald-950">
          <Icon size={18} color={colors.brand} />
        </View>
      ) : null}
      <Text className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-50" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400">{label}</Text>
    </View>
  );
}
