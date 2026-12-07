import type { ComponentType } from "react";
import { Text, View } from "react-native";
import { Button } from "../atoms/Button";
import { colors } from "../tokens";

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  onAction
}: {
  icon: ComponentType<{ size?: number; color?: string }>;
  title: string;
  body?: string | undefined;
  action?: string | undefined;
  onAction?: (() => void) | undefined;
}) {
  return (
    <View className="items-center rounded-3xl border border-dashed border-stone-300 px-6 py-10 dark:border-stone-700">
      <View className="mb-4 h-16 w-16 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950">
        <Icon size={28} color={colors.brand} />
      </View>
      <Text className="text-center text-[17px] font-semibold text-stone-900 dark:text-stone-50">{title}</Text>
      {body ? <Text className="mt-1.5 text-center text-[15px] leading-[22px] text-stone-500 dark:text-stone-400">{body}</Text> : null}
      {action && onAction ? (
        <Button className="mt-5" size="sm" variant="secondary" onPress={onAction}>
          {action}
        </Button>
      ) : null}
    </View>
  );
}
