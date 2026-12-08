import { clsx } from "clsx";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../tokens";

/**
 * The page container for every screen: safe-area aware, scrolling by default,
 * with optional pull-to-refresh and a footer pinned above the keyboard.
 */
export function Screen({
  children,
  scroll = true,
  refreshing,
  onRefresh,
  footer,
  keyboard = false,
  className,
  contentClassName
}: {
  children: ReactNode;
  scroll?: boolean | undefined;
  refreshing?: boolean | undefined;
  onRefresh?: (() => void) | undefined;
  footer?: ReactNode | undefined;
  keyboard?: boolean | undefined;
  className?: string | undefined;
  contentClassName?: string | undefined;
}) {
  const insets = useSafeAreaInsets();
  const top = insets.top + 12;
  // Screens reload on focus and on realtime events too. Only a pull shows the
  // spinner, so background reloads never shove the page down.
  const [pulled, setPulled] = useState(false);
  useEffect(() => {
    if (!refreshing) setPulled(false);
  }, [refreshing]);

  const body = scroll ? (
    <ScrollView
      className="flex-1"
      contentContainerClassName={clsx("px-5 pb-10", contentClassName)}
      contentContainerStyle={{ paddingTop: top }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={pulled && Boolean(refreshing)}
            onRefresh={() => {
              setPulled(true);
              onRefresh();
            }}
            tintColor={colors.brand}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View className={clsx("flex-1 px-5", contentClassName)} style={{ paddingTop: top }}>
      {children}
    </View>
  );

  const content = (
    <View className={clsx("flex-1 bg-[#F7F7F5] dark:bg-stone-950", className)}>
      {body}
      {/* Keeps scrolled content from showing through behind the status bar. */}
      <View
        pointerEvents="none"
        className="absolute left-0 right-0 top-0 bg-[#F7F7F5] dark:bg-stone-950"
        style={{ height: insets.top }}
      />
      {footer ? (
        <View
          className="border-t border-stone-200/80 bg-white px-5 pt-3 dark:border-stone-800 dark:bg-stone-900"
          style={{ paddingBottom: keyboard ? 12 : Math.max(insets.bottom, 12) }}
        >
          {footer}
        </View>
      ) : null}
    </View>
  );

  return keyboard ? (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      {content}
    </KeyboardAvoidingView>
  ) : (
    content
  );
}
