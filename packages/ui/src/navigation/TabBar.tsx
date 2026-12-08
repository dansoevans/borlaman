import type { ReactNode } from "react";
import { useEffect } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { haptic, MotionView } from "../motion";
import { colors } from "../tokens";

/**
 * The bottom tab bar for both apps. Typed structurally so this package does
 * not depend on React Navigation; pass the props Expo Router's <Tabs tabBar>
 * gives you straight through.
 */
interface TabRoute {
  key: string;
  name: string;
  params?: object | undefined;
}

interface TabOptions {
  title?: string | undefined;
  tabBarLabel?: unknown;
  tabBarIcon?: ((props: { focused: boolean; color: string; size: number }) => ReactNode) | undefined;
  tabBarBadge?: string | number | undefined;
  tabBarAccessibilityLabel?: string | undefined;
  tabBarItemStyle?: unknown;
  /** `{ display: "none" }` hides the whole bar while that screen is focused. */
  tabBarStyle?: unknown;
  hidden?: boolean | undefined;
}

type Emit = (event: { type: "tabPress" | "tabLongPress"; target: string; canPreventDefault?: boolean }) => { defaultPrevented?: boolean };

/**
 * Expo Router 58 hands a custom tab bar `emitter` + `navigateToTab(routeKey)`;
 * React Navigation 7 hands it `navigation`. Both shapes are accepted.
 */
export interface TabBarProps {
  state: { index: number; routes: TabRoute[] };
  descriptors: Record<string, { options: TabOptions }>;
  emitter?: { emit: Emit } | undefined;
  navigateToTab?: ((routeKey: string) => void) | undefined;
  navigation?: { emit: Emit; navigate: (name: string, params?: object) => void } | undefined;
  insets?: { bottom: number } | undefined;
}

function isHidden(route: TabRoute, options: TabOptions) {
  const style = options.tabBarItemStyle as { display?: string } | undefined;
  return options.hidden === true || style?.display === "none" || route.name.includes("/") || route.name.includes("[");
}

const spring = { damping: 16, stiffness: 260, mass: 0.7 } as const;

function TabItem({
  label,
  focused,
  badge,
  icon,
  onPress,
  onLongPress,
  accessibilityLabel
}: {
  label: string;
  focused: boolean;
  badge?: string | number | undefined;
  icon?: TabOptions["tabBarIcon"];
  onPress: () => void;
  onLongPress: () => void;
  accessibilityLabel?: string | undefined;
}) {
  const active = useSharedValue(focused ? 1 : 0);
  const bump = useSharedValue(1);

  useEffect(() => {
    active.value = withSpring(focused ? 1 : 0, spring);
    if (focused) bump.value = withSequence(withTiming(0.86, { duration: 90 }), withSpring(1, spring));
  }, [focused, active, bump]);

  const pill = useAnimatedStyle(() => ({
    opacity: active.value,
    transform: [{ scaleX: 0.55 + active.value * 0.45 }]
  }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  const color = focused ? colors.brandStrong : colors.textSubtle;

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      onLongPress={onLongPress}
      className="flex-1 items-center pb-1 pt-2"
    >
      <View className="h-8 w-16 items-center justify-center">
        <MotionView pointerEvents="none" className="absolute inset-0 rounded-full bg-emerald-100 dark:bg-emerald-900" animatedStyle={pill} />
        <Animated.View style={iconStyle}>{icon?.({ focused, color, size: 22 })}</Animated.View>
        {badge !== undefined && badge !== "" && badge !== 0 ? (
          <View className="absolute -top-0.5 right-2.5 min-w-[18px] items-center rounded-full border-2 border-white bg-rose-600 px-1 dark:border-stone-900">
            <Text className="text-[10px] font-bold text-white">{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        className={focused ? "mt-1 text-[11px] font-bold text-emerald-900 dark:text-emerald-100" : "mt-1 text-[11px] font-medium text-stone-500 dark:text-stone-400"}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function TabBar({ state, descriptors, emitter, navigateToTab, navigation, insets: givenInsets }: TabBarProps) {
  const safeInsets = useSafeAreaInsets();
  const bottomInset = givenInsets?.bottom ?? safeInsets.bottom;
  const emit: Emit = (event) => (emitter ?? navigation)?.emit(event) ?? {};
  const go = (route: TabRoute) => {
    if (navigateToTab) navigateToTab(route.key);
    else navigation?.navigate(route.name, route.params);
  };

  const focusedRoute = state.routes[state.index];
  const focusedStyle = (focusedRoute ? descriptors[focusedRoute.key]?.options.tabBarStyle : undefined) as { display?: string } | undefined;
  if (focusedStyle?.display === "none") return null;
  return (
    <View
      className="flex-row border-t border-stone-200/80 bg-white px-2 dark:border-stone-800 dark:bg-stone-900"
      style={{ paddingBottom: Math.max(bottomInset, 8) }}
    >
      {state.routes.map((route, index) => {
        const options = descriptors[route.key]?.options ?? {};
        if (isHidden(route, options)) return null;
        const focused = state.index === index;
        const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : options.title ?? route.name;
        return (
          <TabItem
            key={route.key}
            label={label}
            focused={focused}
            badge={options.tabBarBadge}
            icon={options.tabBarIcon}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            onPress={() => {
              const event = emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) {
                haptic("selection");
                go(route);
              }
            }}
            onLongPress={() => emit({ type: "tabLongPress", target: route.key })}
          />
        );
      })}
    </View>
  );
}
