import { clsx } from "clsx";
import { useState, type ComponentType } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { colors } from "../tokens";

export interface InputProps extends TextInputProps {
  label?: string | undefined;
  hint?: string | undefined;
  error?: string | undefined;
  icon?: ComponentType<{ size?: number; color?: string }> | undefined;
}

export function Input({ label, hint, error, icon: Icon, className, multiline, onFocus, onBlur, ...props }: InputProps) {
  const [focused, setFocused] = useState(false);
  return (
    <View className="gap-1.5">
      {label ? <Text className="text-sm font-medium text-stone-700 dark:text-stone-200">{label}</Text> : null}
      <View
        className={clsx(
          "flex-row rounded-2xl border bg-white px-4 dark:bg-stone-900",
          multiline ? "items-start py-3" : "min-h-[52px] items-center",
          error
            ? "border-rose-400"
            : focused
              ? "border-emerald-600"
              : "border-stone-200 dark:border-stone-700"
        )}
      >
        {Icon ? (
          <View className={clsx("mr-3", multiline && "mt-0.5")}>
            <Icon size={18} color={focused ? colors.brand : colors.textSubtle} />
          </View>
        ) : null}
        <TextInput
          className={clsx("flex-1 text-base text-stone-900 dark:text-stone-50", multiline && "min-h-24", className)}
          placeholderTextColor={colors.textSubtle}
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...props}
        />
      </View>
      {error ? (
        <Text className="text-[13px] text-rose-600 dark:text-rose-300">{error}</Text>
      ) : hint ? (
        <Text className="text-[13px] text-stone-500 dark:text-stone-400">{hint}</Text>
      ) : null}
    </View>
  );
}
