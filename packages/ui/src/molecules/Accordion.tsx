import { ChevronDown } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { Animated, MotionView, PressableScale } from "../motion";
import { colors } from "../tokens";

/** A question that opens to show its answer. Use inside SettingsGroup. */
export function AccordionItem({ title, body, defaultOpen = false }: { title: string; body: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const turn = useSharedValue(defaultOpen ? 1 : 0);
  useEffect(() => {
    turn.value = withTiming(open ? 1 : 0, { duration: 220 });
  }, [open, turn]);
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value * 180}deg` }] }));

  return (
    <MotionView layout={LinearTransition.duration(220)}>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        haptics="selection"
        scaleTo={0.99}
        className="flex-row items-center gap-3 py-4"
      >
        <Text className="flex-1 text-[15px] font-semibold text-stone-900 dark:text-stone-50">{title}</Text>
        <Animated.View style={chevron}>
          <ChevronDown size={18} color={colors.textSubtle} />
        </Animated.View>
      </PressableScale>
      {open ? (
        <MotionView entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)}>
          <Text className="pb-4 text-[14px] leading-5 text-stone-600 dark:text-stone-300">{body}</Text>
        </MotionView>
      ) : null}
    </MotionView>
  );
}
