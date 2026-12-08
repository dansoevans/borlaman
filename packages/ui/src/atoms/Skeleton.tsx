import { useEffect } from "react";
import { View, type DimensionValue } from "react-native";
import { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { MotionView } from "../motion";

export function Skeleton({ width = "100%", height = 16, radius = 10 }: { width?: DimensionValue; height?: number; radius?: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, [t]);
  const style = useAnimatedStyle(() => ({ opacity: 0.45 + t.value * 0.5 }));
  return <MotionView className="bg-stone-200 dark:bg-stone-800" style={{ width, height, borderRadius: radius }} animatedStyle={style} />;
}

/** Placeholder for a list of cards while data loads. */
export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <View className="gap-3">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} className="gap-3 rounded-3xl border border-stone-200/70 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <View className="flex-row justify-between">
            <Skeleton width={90} height={22} radius={999} />
            <Skeleton width={56} height={18} />
          </View>
          <Skeleton width="70%" height={18} />
          <Skeleton width="45%" height={14} />
        </View>
      ))}
    </View>
  );
}
