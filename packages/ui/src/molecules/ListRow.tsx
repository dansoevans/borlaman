import { clsx } from "clsx";
import { ChevronRight } from "lucide-react-native";
import type { ComponentType, ReactNode } from "react";
import { Text, View } from "react-native";
import { PressableScale } from "../motion";
import { colors } from "../tokens";

/** A row with an icon tile, title, optional subtitle and a trailing value or chevron. */
export function ListRow({
  icon: Icon,
  iconTone = "brand",
  title,
  subtitle,
  value,
  right,
  onPress,
  destructive = false,
  className
}: {
  icon?: ComponentType<{ size?: number; color?: string }> | undefined;
  iconTone?: "brand" | "neutral" | "warning" | "danger" | "info" | undefined;
  title: string;
  subtitle?: string | null | undefined;
  value?: string | undefined;
  right?: ReactNode | undefined;
  onPress?: (() => void) | undefined;
  destructive?: boolean | undefined;
  className?: string | undefined;
}) {
  const tile = {
    brand: ["bg-emerald-50 dark:bg-emerald-950", colors.brand],
    neutral: ["bg-stone-100 dark:bg-stone-800", colors.textMuted],
    warning: ["bg-amber-50 dark:bg-amber-950", colors.warning],
    danger: ["bg-rose-50 dark:bg-rose-950", colors.danger],
    info: ["bg-sky-50 dark:bg-sky-950", colors.info]
  }[destructive ? "danger" : iconTone] as [string, string];

  const content = (
    <>
      {Icon ? (
        <View className={clsx("h-10 w-10 items-center justify-center rounded-2xl", tile[0])}>
          <Icon size={20} color={tile[1]} />
        </View>
      ) : null}
      <View className="flex-1">
        <Text
          className={clsx("text-[15px] font-semibold", destructive ? "text-rose-600" : "text-stone-900 dark:text-stone-50")}
          numberOfLines={1}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 text-[13px] text-stone-500 dark:text-stone-400" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? <Text className="text-[15px] text-stone-500 dark:text-stone-400">{value}</Text> : null}
      {right}
      {onPress && !right ? <ChevronRight size={18} color={colors.textSubtle} /> : null}
    </>
  );

  const classes = clsx("flex-row items-center gap-3 py-3", className);
  return onPress ? (
    <PressableScale accessibilityRole="button" onPress={onPress} scaleTo={0.98} haptics="selection" className={classes}>
      {content}
    </PressableScale>
  ) : (
    <View className={classes}>{content}</View>
  );
}
