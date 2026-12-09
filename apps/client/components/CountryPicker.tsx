import { colors, haptic } from "@borlaman/ui";
import { Check, Search, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { FlatList, Modal, Platform, Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { countries, flagOf, type Country } from "../lib/countries";

const ROW_HEIGHT = 56;

/** A searchable sheet listing every country with its flag and calling code. */
export function CountryPicker({
  visible,
  selected,
  onSelect,
  onClose
}: {
  visible: boolean;
  selected: Country;
  onSelect: (country: Country) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const term = query.trim().toLowerCase().replace(/^\+/, "");
    if (!term) return countries;
    return countries.filter(
      (country) => country.name.toLowerCase().includes(term) || country.dial.startsWith(term) || country.iso.toLowerCase() === term
    );
  }, [query]);

  const selectedIndex = results.findIndex((country) => country.iso === selected.iso);

  function close() {
    setQuery("");
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View className="flex-1 bg-[#F7F7F5] dark:bg-stone-950" style={{ paddingTop: Platform.OS === "android" ? insets.top : 0 }}>
        <View className="flex-row items-center justify-between px-5 pb-3 pt-5">
          <Text className="text-xl font-bold tracking-tight text-stone-900 dark:text-stone-50">Choose your country</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={close}
            hitSlop={10}
            className="h-9 w-9 items-center justify-center rounded-full bg-stone-200/70 dark:bg-stone-800"
          >
            <X size={18} color={colors.textMuted} />
          </Pressable>
        </View>

        <View className="mx-5 mb-2 min-h-12 flex-row items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-4 dark:border-stone-700 dark:bg-stone-900">
          <Search size={18} color={colors.textSubtle} />
          <TextInput
            className="flex-1 py-3 text-base text-stone-900 dark:text-stone-50"
            placeholder="Search country or code"
            placeholderTextColor={colors.textSubtle}
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
            returnKeyType="search"
          />
        </View>

        <FlatList
          data={results}
          keyExtractor={(country) => country.iso}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialScrollIndex={selectedIndex > 4 ? selectedIndex - 2 : undefined}
          getItemLayout={(_, index) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * index, index })}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          ListEmptyComponent={
            <View className="items-center px-8 pt-16">
              <Text className="text-center text-[15px] text-stone-500 dark:text-stone-400">No country matches "{query.trim()}".</Text>
            </View>
          }
          renderItem={({ item }) => {
            const active = item.iso === selected.iso;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${item.name}, plus ${item.dial}`}
                onPress={() => {
                  haptic("selection");
                  onSelect(item);
                  close();
                }}
                style={{ height: ROW_HEIGHT }}
                className={`mx-3 flex-row items-center gap-3 rounded-xl px-3 active:bg-stone-200/60 dark:active:bg-stone-800 ${
                  active ? "bg-emerald-50 dark:bg-emerald-950" : ""
                }`}
              >
                <Text className="text-2xl">{flagOf(item.iso)}</Text>
                <Text numberOfLines={1} className="flex-1 text-base text-stone-900 dark:text-stone-50">
                  {item.name}
                </Text>
                <Text className="text-[15px] font-medium text-stone-500 dark:text-stone-400">+{item.dial}</Text>
                {active ? <Check size={18} color={colors.brand} /> : <View style={{ width: 18 }} />}
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}
