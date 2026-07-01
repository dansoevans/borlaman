import { clsx } from "clsx";
import { Children, type ReactNode } from "react";
import { Text, View } from "react-native";

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <View className={clsx("self-start flex-row items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 dark:bg-emerald-900", className)}>
      {Children.map(children, (child) =>
        typeof child === "string" || typeof child === "number" ? (
          <Text className="text-xs font-semibold text-emerald-800 dark:text-emerald-100">{child}</Text>
        ) : (
          child
        )
      )}
    </View>
  );
}
