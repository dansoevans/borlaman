import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";

export function AuthShell({
  title,
  subtitle,
  children
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-stone-50 dark:bg-slate-950">
      <ScrollView contentContainerClassName="min-h-full justify-center px-6 py-10">
        <View className="mb-8">
          <View className="mb-6 h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600">
            <Text className="text-2xl font-bold text-white">B</Text>
          </View>
          <Text className="text-3xl font-bold text-stone-950 dark:text-slate-50">{title}</Text>
          <Text className="mt-2 text-base text-stone-600 dark:text-slate-400">{subtitle}</Text>
        </View>
        <View className="gap-4">{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
