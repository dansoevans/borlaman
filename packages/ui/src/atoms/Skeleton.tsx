import { useEffect, useRef } from "react";
import { Animated, View, type DimensionValue } from "react-native";

export function Skeleton({ width = "100%", height = 16, radius = 10 }: { width?: DimensionValue; height?: number; radius?: number }) {
  const opacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View className="bg-stone-200 dark:bg-stone-800" style={{ width, height, borderRadius: radius, opacity }} />;
}

/** Placeholder for a list of cards while data loads. */
export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <View className="gap-3">
      {Array.from({ length: count }, (_, index) => (
        <View key={index} className="gap-3 rounded-3xl border border-stone-200/70 bg-white p-5 dark:border-stone-800 dark:bg-stone-900">
          <Skeleton width={90} height={22} radius={999} />
          <Skeleton width="70%" height={18} />
          <Skeleton width="45%" height={14} />
        </View>
      ))}
    </View>
  );
}
