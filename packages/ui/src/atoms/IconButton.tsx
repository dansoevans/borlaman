import { clsx } from "clsx";
import type { ComponentType } from "react";
import { Text } from "react-native";
import { ZoomIn } from "react-native-reanimated";
import { MotionView, PressableScale } from "../motion";
import { colors } from "../tokens";

/** Round icon-only button, with an optional count badge. */
export function IconButton({
  icon: Icon,
  label,
  onPress,
  badge,
  tone = "surface",
  className
}: {
  icon: ComponentType<{ size?: number; color?: string }>;
  label: string;
  onPress?: (() => void) | undefined;
  badge?: number | undefined;
  tone?: "surface" | "plain" | "brand" | undefined;
  className?: string | undefined;
}) {
  const box = {
    surface: "bg-white border border-stone-200 dark:bg-stone-900 dark:border-stone-800",
    plain: "bg-transparent",
    brand: "bg-emerald-700"
  }[tone];
  return (
    <PressableScale
      accessibilityRole="button"
      scaleTo={0.9}
      haptics="selection"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onPress}
      className={clsx("h-11 w-11 items-center justify-center rounded-full ", box, className)}
    >
      <Icon size={22} color={tone === "brand" ? colors.white : colors.text} />
      {badge ? (
        <MotionView entering={ZoomIn.springify().damping(14)} className="absolute -right-0.5 -top-0.5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-rose-600 px-1 dark:border-stone-900">
          <Text className="text-[10px] font-bold text-white">{badge > 9 ? "9+" : badge}</Text>
        </MotionView>
      ) : null}
    </PressableScale>
  );
}
