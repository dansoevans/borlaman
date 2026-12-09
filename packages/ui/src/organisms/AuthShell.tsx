import { ChevronLeft, Recycle } from "lucide-react-native";
import type { ComponentType, ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../tokens";
import { Appear } from "../motion";
import { IconButton } from "../atoms/IconButton";

/**
 * Layout for sign-in and onboarding: brand mark, title, then the form. Pass
 * `icon` to show a step icon instead of the brand mark, and `onBack` for a
 * back button on later steps.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  eyebrow = "Borlaman",
  icon: StepIcon,
  onBack
}: {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
  footer?: ReactNode | undefined;
  eyebrow?: string | undefined;
  icon?: ComponentType<{ size?: number; color?: string }> | undefined;
  onBack?: (() => void) | undefined;
}) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-[#F7F7F5] dark:bg-stone-950">
      <ScrollView
        contentContainerClassName="min-h-full px-6 pb-8"
        contentContainerStyle={{ paddingTop: insets.top + (onBack ? 12 : 48) }}
        keyboardShouldPersistTaps="handled"
      >
        {onBack ? <IconButton icon={ChevronLeft} label="Back" onPress={onBack} className="-ml-1 mb-6" /> : null}
        <Appear className="mb-10">
          {StepIcon ? (
            <View className="mb-6 h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 dark:bg-emerald-950">
              <StepIcon size={26} color={colors.brand} />
            </View>
          ) : (
            <View className="mb-6 flex-row items-center gap-2.5">
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-emerald-700">
                <Recycle size={22} color={colors.white} />
              </View>
              <Text className="text-lg font-bold tracking-tight text-stone-900 dark:text-stone-50">{eyebrow}</Text>
            </View>
          )}
          <Text className="text-[32px] font-bold leading-10 tracking-tight text-stone-900 dark:text-stone-50">{title}</Text>
          <Text className="mt-2 text-base leading-6 text-stone-500 dark:text-stone-400">{subtitle}</Text>
        </Appear>
        <Appear index={2} className="gap-4">
          {children}
        </Appear>
        {footer ? (
          <Appear index={4} className="mt-auto pt-8">
            {footer}
          </Appear>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
