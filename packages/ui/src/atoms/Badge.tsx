import { clsx } from "clsx";
import { Children, type ReactNode } from "react";
import { Text, View } from "react-native";

type Tone = "brand" | "neutral" | "warning" | "danger" | "info";

const tones: Record<Tone, [string, string]> = {
  brand: ["bg-emerald-100 dark:bg-emerald-900", "text-emerald-800 dark:text-emerald-100"],
  neutral: ["bg-stone-100 dark:bg-stone-800", "text-stone-700 dark:text-stone-200"],
  warning: ["bg-amber-100 dark:bg-amber-900", "text-amber-800 dark:text-amber-100"],
  danger: ["bg-rose-100 dark:bg-rose-900", "text-rose-700 dark:text-rose-100"],
  info: ["bg-sky-100 dark:bg-sky-900", "text-sky-800 dark:text-sky-100"]
};

export function Badge({ children, tone = "brand", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  const [bg, text] = tones[tone];
  return (
    <View className={clsx("self-start flex-row items-center gap-1 rounded-full px-2.5 py-1", bg, className)}>
      {Children.map(children, (child) =>
        typeof child === "string" || typeof child === "number" ? (
          <Text className={clsx("text-xs font-semibold", text)}>{child}</Text>
        ) : (
          child
        )
      )}
    </View>
  );
}
