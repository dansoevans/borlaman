import { useRef, useState } from "react";
import { Pressable, Text, TextInput, View, type TextInputInstance } from "react-native";

/** One-time-code entry shown as separate digit boxes over a hidden input. */
export function CodeInput({
  value,
  onChange,
  length = 6,
  error = false
}: {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  error?: boolean;
}) {
  const input = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(true);

  return (
    <Pressable accessibilityLabel="Verification code" onPress={() => input.current?.focus()}>
      <View className="flex-row justify-between gap-2">
        {Array.from({ length }, (_, index) => {
          const digit = value[index] ?? "";
          const active = focused && index === Math.min(value.length, length - 1);
          return (
            <View
              key={index}
              className={`h-16 flex-1 items-center justify-center rounded-2xl border-2 bg-white dark:bg-stone-900 ${
                error ? "border-rose-400" : active ? "border-emerald-600" : digit ? "border-stone-300 dark:border-stone-600" : "border-stone-200 dark:border-stone-800"
              }`}
            >
              <Text className="text-2xl font-bold text-stone-900 dark:text-stone-50">{digit}</Text>
            </View>
          );
        })}
      </View>
      <TextInput
        ref={input}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, "").slice(0, length))}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        maxLength={length}
        autoFocus
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        style={{ position: "absolute", opacity: 0, width: 1, height: 1 }}
      />
    </Pressable>
  );
}
