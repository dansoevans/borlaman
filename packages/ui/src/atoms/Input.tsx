import { clsx } from "clsx";
import { Text, TextInput, View, type TextInputProps } from "react-native";

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
}

export function Input({ label, error, className, ...props }: InputProps) {
  return (
    <View className="gap-2">
      {label ? <Text className="text-sm font-medium text-stone-800 dark:text-slate-100">{label}</Text> : null}
      <TextInput
        className={clsx(
          "min-h-12 rounded-xl border border-stone-200 bg-white px-4 text-base text-stone-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-50",
          error && "border-rose-500",
          className
        )}
        placeholderTextColor="#78716C"
        {...props}
      />
      {error ? <Text className="text-sm text-rose-600 dark:text-rose-300">{error}</Text> : null}
    </View>
  );
}
