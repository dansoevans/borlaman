import { clsx } from "clsx";
import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { PressableScale } from "../motion";
import { shadow } from "../tokens";

type Tone = "default" | "brand" | "tint" | "warning" | "muted";

const tones: Record<Tone, string> = {
  default: "bg-white border border-stone-200/70 dark:bg-stone-900 dark:border-stone-800",
  brand: "bg-emerald-800",
  tint: "bg-emerald-50 border border-emerald-100 dark:bg-emerald-950 dark:border-emerald-900",
  warning: "bg-amber-50 border border-amber-200 dark:bg-amber-950 dark:border-amber-900",
  muted: "bg-stone-100 dark:bg-stone-900"
};

/** The one surface used for grouped content. Pass onPress to make it tappable. */
export function Card({
  children,
  tone = "default",
  padded = true,
  onPress,
  className,
  style,
  accessibilityLabel
}: {
  children: ReactNode;
  tone?: Tone | undefined;
  padded?: boolean | undefined;
  onPress?: (() => void) | undefined;
  className?: string | undefined;
  style?: ViewStyle | undefined;
  accessibilityLabel?: string | undefined;
}) {
  const classes = clsx("rounded-3xl", padded && "p-5", tones[tone], className);
  const cardStyle = [tone === "default" ? shadow.card : tone === "brand" ? shadow.raised : null, style];
  if (onPress) {
    return (
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        scaleTo={0.985}
        haptics="selection"
        className={classes}
        style={cardStyle}
      >
        {children}
      </PressableScale>
    );
  }
  return (
    <View className={classes} style={cardStyle}>
      {children}
    </View>
  );
}

export function Divider({ className }: { className?: string }) {
  return <View className={clsx("h-px bg-stone-200/80 dark:bg-stone-800", className)} />;
}
