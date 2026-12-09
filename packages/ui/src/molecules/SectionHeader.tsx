import { Pressable, Text, View } from "react-native";

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View className="mb-3 mt-7 flex-row items-center justify-between">
      <Text className="text-[17px] font-semibold tracking-tight text-stone-900 dark:text-stone-50">{title}</Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={onAction}>
          <Text className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
