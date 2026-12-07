import { clsx } from "clsx";
import { View } from "react-native";

export function StepProgress({ step, total }: { step: number; total: number }) {
  return (
    <View className="flex-row gap-1.5" accessibilityLabel={`Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, index) => (
        <View key={index} className={clsx("h-1.5 flex-1 rounded-full", index < step ? "bg-emerald-600" : "bg-stone-200 dark:bg-stone-800")} />
      ))}
    </View>
  );
}
