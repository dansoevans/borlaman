import type { ComponentType } from "react";
import { Text, View } from "react-native";
import { Button } from "../atoms/Button";
import { Appear, Float } from "../motion";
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
    <Appear className="items-center px-6 py-12">
      <Float>
        <View className="mb-5 h-20 w-20 items-center justify-center rounded-[28px] bg-emerald-50 dark:bg-emerald-950">
          <Icon size={34} color={colors.brand} />
        </View>
      </Float>
      <Text className="text-center text-lg font-bold tracking-tight text-stone-900 dark:text-stone-50">{title}</Text>
      {body ? <Text className="mt-1.5 max-w-[280px] text-center text-[15px] leading-[22px] text-stone-500 dark:text-stone-400">{body}</Text> : null}
      {action && onAction ? (
        <Button className="mt-6" size="sm" variant="secondary" onPress={onAction}>
          {action}
        </Button>
      ) : null}
    </Appear>
  );
}
