import { View, type DimensionValue } from "react-native";

export function Skeleton({ width = "100%", height = 16 }: { width?: DimensionValue; height?: number }) {
  return <View className="rounded-md bg-stone-200 dark:bg-slate-700" style={{ width, height }} />;
}
