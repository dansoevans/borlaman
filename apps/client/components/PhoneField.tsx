import { colors } from "@borlaman/ui";
import { ChevronDown } from "lucide-react-native";
import { useState } from "react";
import { Pressable, Text, TextInput, View, type TextInputProps } from "react-native";
import { countryForDigits, flagOf, type Country } from "../lib/countries";
import { CountryPicker } from "./CountryPicker";

/**
 * Phone number entry with a country picker in front. Pasting or typing a
 * number that starts with "+code" switches the country to match.
 */
export function PhoneField({
  label,
  hint,
  error,
  country,
  onCountryChange,
  onChangeText,
  onFocus,
  onBlur,
  ...props
}: Omit<TextInputProps, "onChangeText"> & {
  label?: string;
  hint?: string;
  error?: string | undefined;
  country: Country;
  onCountryChange: (country: Country) => void;
  onChangeText: (text: string) => void;
}) {
  const [focused, setFocused] = useState(false);
  const [picking, setPicking] = useState(false);

  function handleChange(text: string) {
    if (text.startsWith("+")) {
      const digits = text.replace(/\D/g, "");
      const match = countryForDigits(digits);
      // Wait for a few digits so "+1" doesn't jump before "+1876" is typed.
      if (match && digits.length > match.dial.length + 3) {
        onCountryChange(match);
        onChangeText(digits.slice(match.dial.length));
        return;
      }
    }
    onChangeText(text.replace(/[^\d+\s()-]/g, ""));
  }

  return (
    <View className="gap-1.5">
      {label ? <Text className="text-sm font-medium text-stone-700 dark:text-stone-200">{label}</Text> : null}
      <View
        className={`min-h-14 flex-row items-stretch rounded-2xl border bg-white dark:bg-stone-900 ${
          error ? "border-rose-400" : focused ? "border-emerald-600" : "border-stone-200 dark:border-stone-700"
        }`}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Country: ${country.name}, plus ${country.dial}. Change country`}
          onPress={() => setPicking(true)}
          className="flex-row items-center gap-1.5 rounded-l-2xl border-r border-stone-200 pl-3.5 pr-3 active:bg-stone-100 dark:border-stone-700 dark:active:bg-stone-800"
        >
          <Text className="text-[22px]">{flagOf(country.iso)}</Text>
          <Text className="text-base font-semibold text-stone-800 dark:text-stone-100">+{country.dial}</Text>
          <ChevronDown size={16} color={colors.textSubtle} />
        </Pressable>
        <TextInput
          className="flex-1 px-4 text-[17px] tracking-wide text-stone-900 dark:text-stone-50"
          placeholderTextColor={colors.textSubtle}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
          accessibilityLabel={label ?? "Phone number"}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          onChangeText={handleChange}
          {...props}
        />
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" className="text-[13px] leading-[18px] text-rose-600 dark:text-rose-300">
          {error}
        </Text>
      ) : hint ? (
        <Text className="text-[13px] leading-[18px] text-stone-500 dark:text-stone-400">{hint}</Text>
      ) : null}
      <CountryPicker visible={picking} selected={country} onSelect={onCountryChange} onClose={() => setPicking(false)} />
    </View>
  );
}
