import * as Haptics from "expo-haptics";
import { cssInterop } from "nativewind";
import { forwardRef, useEffect, useRef, useState, type ComponentProps, type ReactElement, type ReactNode, type Ref } from "react";
import { Pressable, View, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming
} from "react-native-reanimated";

/**
 * Shared motion primitives. Every animation here respects the system
 * "Reduce motion" setting (Reanimated's default for layout animations, and
 * the springs are short enough not to matter).
 */

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/*
 * NativeWind merges a component's `style` prop into its class styles, which
 * flattens Reanimated's animated style objects and breaks both. These
 * wrappers let NativeWind style the wrapper from `className`, and take the
 * animated style on a separate `animatedStyle` prop it never touches.
 */
type AnimatedViewProps = Omit<ComponentProps<typeof Animated.View>, "className"> & {
  className?: string | undefined;
  /** A style from useAnimatedStyle. */
  animatedStyle?: object | undefined;
};

const MotionViewBase = forwardRef<unknown, AnimatedViewProps>(function MotionViewBase({ style, animatedStyle, ...rest }, ref) {
  return <Animated.View ref={ref as never} {...(rest as object)} style={animatedStyle ? [style, animatedStyle as never] : style} />;
});
cssInterop(MotionViewBase, { className: "style" });

/** Reanimated's Animated.View that also accepts NativeWind classes. */
export const MotionView = MotionViewBase as unknown as (props: AnimatedViewProps & { ref?: Ref<unknown> }) => ReactElement;

type MotionPressableProps = Omit<PressableProps, "style" | "className"> & {
  className?: string | undefined;
  style?: StyleProp<ViewStyle>;
  animatedStyle?: object | undefined;
};

const MotionPressableBase = forwardRef<unknown, MotionPressableProps>(function MotionPressableBase({ style, animatedStyle, ...rest }, ref) {
  return <AnimatedPressable ref={ref as never} {...(rest as object)} style={[style, animatedStyle as never]} />;
});
cssInterop(MotionPressableBase, { className: "style" });
const MotionPressable = MotionPressableBase as unknown as (props: MotionPressableProps & { ref?: Ref<unknown> }) => ReactElement;

const pressSpring = { damping: 20, stiffness: 420, mass: 0.6 } as const;

export type HapticKind = "selection" | "light" | "medium" | "success" | "warning" | "none";

export function haptic(kind: HapticKind = "selection") {
  const run = {
    selection: () => Haptics.selectionAsync(),
    light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
    medium: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
    success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
    warning: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
    none: () => Promise.resolve()
  }[kind];
  void run().catch(() => undefined);
}

export interface PressableScaleProps extends Omit<PressableProps, "style"> {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** How far the element shrinks while pressed. */
  scaleTo?: number | undefined;
  haptics?: HapticKind | undefined;
}

/** A Pressable that springs down slightly while held. Used by every tappable surface. */
export function PressableScale({
  children,
  className,
  style,
  scaleTo = 0.97,
  haptics = "none",
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...props
}: PressableScaleProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <MotionPressable
      {...props}
      disabled={disabled}
      {...(className ? { className } : {})}
      style={style}
      animatedStyle={animated}
      onPressIn={(event: GestureResponderEvent) => {
        scale.value = withSpring(scaleTo, pressSpring);
        onPressIn?.(event);
      }}
      onPressOut={(event: GestureResponderEvent) => {
        scale.value = withSpring(1, pressSpring);
        onPressOut?.(event);
      }}
      onPress={(event: GestureResponderEvent) => {
        if (haptics !== "none") haptic(haptics);
        onPress?.(event);
      }}
    >
      {children}
    </MotionPressable>
  );
}

/**
 * Fades content up into place when it mounts. Pass `index` inside lists for a
 * short stagger (capped so long lists don't wait).
 */
export function Appear({
  children,
  index = 0,
  delay = 0,
  className,
  style
}: {
  children: ReactNode;
  index?: number | undefined;
  delay?: number | undefined;
  className?: string | undefined;
  style?: StyleProp<ViewStyle>;
}) {
  const wait = delay + Math.min(index, 8) * 45;
  return (
    <MotionView
      entering={FadeInDown.duration(380).delay(wait).easing(Easing.out(Easing.cubic))}
      layout={LinearTransition.springify().damping(22).stiffness(220)}
      {...(className ? { className } : {})}
      style={style}
    >
      {children}
    </MotionView>
  );
}

/** Cross-fades content in and out, e.g. when a banner shows or hides. */
export function FadeView({
  children,
  className,
  style
}: {
  children: ReactNode;
  className?: string | undefined;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <MotionView entering={FadeIn.duration(220)} exiting={FadeOut.duration(160)} {...(className ? { className } : {})} style={style}>
      {children}
    </MotionView>
  );
}

/** A status dot with a soft pulsing ring, for "live" things (online, on the way). */
export function PulseDot({ color = "#10B981", size = 10, active = true }: { color?: string; size?: number; active?: boolean }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = active ? withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }), -1, false) : 0;
  }, [active, pulse]);
  const ring = useAnimatedStyle(() => ({
    opacity: active ? 0.55 * (1 - pulse.value) : 0,
    transform: [{ scale: 1 + pulse.value * 1.6 }]
  }));
  return (
    <Animated.View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Animated.View
        style={[{ position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color }, ring]}
      />
      <Animated.View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </Animated.View>
  );
}

/** Gently bobs its child; used to draw the eye to an empty state or a waiting state. */
export function Float({ children }: { children: ReactNode }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 1300, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 1300, easing: Easing.inOut(Easing.sin) })
      ),
      -1,
      false
    );
  }, [y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** A thin bar that fills to `progress` (0–1) with a spring. */
export function ProgressBar({
  progress,
  className,
  color = "#047857"
}: {
  progress: number;
  className?: string | undefined;
  color?: string;
}) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withSpring(Math.max(0, Math.min(1, progress)), { damping: 24, stiffness: 140 });
  }, [progress, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));
  return (
    <View {...(className ? { className } : {})} style={{ height: 6, borderRadius: 3, backgroundColor: "rgba(120,113,108,0.18)", overflow: "hidden" }}>
      <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: color }, fill]} />
    </View>
  );
}

/**
 * Counts a number up to `value` when it first appears or changes. Returns the
 * number to render this frame; format it yourself.
 */
export function useCountUp(value: number, duration = 700) {
  const [display, setDisplay] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    const start = from.current;
    const startedAt = Date.now();
    let frame = 0;
    const step = () => {
      const t = Math.min(1, (Date.now() - startedAt) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + (value - start) * eased);
      if (t < 1) frame = requestAnimationFrame(step);
      else from.current = value;
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);
  return display;
}

export { Animated };
