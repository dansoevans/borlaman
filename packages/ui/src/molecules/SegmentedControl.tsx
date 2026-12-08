import { clsx } from "clsx";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { haptic, MotionView } from "../motion";

const spring = { damping: 22, stiffness: 260, mass: 0.7 } as const;

/** Tabs inside a pill. The white thumb slides to the selected option. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  className?: string | undefined;
}) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const segment = width > 0 ? (width - 8) / options.length : 0;
  const x = useSharedValue(0);

  useEffect(() => {
    x.value = segment ? withSpring(index * segment, spring) : 0;
  }, [index, segment, x]);

  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      className={clsx("flex-row rounded-2xl bg-stone-200/70 p-1 dark:bg-stone-800", className)}
    >
      {segment ? (
        <MotionView
          pointerEvents="none"
          className="absolute bottom-1 left-1 top-1 rounded-xl bg-white dark:bg-stone-950"
          style={{ width: segment, shadowColor: "#1C1917", shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 }}
          animatedStyle={thumb}
        />
      ) : null}
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              if (active) return;
              haptic("selection");
              onChange(option.value);
            }}
            className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl py-2"
          >
            <Text
              className={clsx(
                "text-sm font-semibold",
                active ? "text-stone-900 dark:text-stone-50" : "text-stone-500 dark:text-stone-400"
              )}
            >
              {option.label}
            </Text>
            {option.count ? (
              <View className={clsx("min-w-5 items-center rounded-full px-1.5", active ? "bg-emerald-700" : "bg-stone-300/80 dark:bg-stone-700")}>
                <Text className={clsx("text-[11px] font-bold", active ? "text-white" : "text-stone-600 dark:text-stone-300")}>{option.count}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
