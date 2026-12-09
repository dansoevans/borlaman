import { Image, Text, View } from "react-native";

export function Avatar({ name, uri, size = 44 }: { name: string; uri?: string | null; size?: number }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  if (uri) {
    return <Image accessibilityLabel={`${name} photo`} source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  }

  return (
    <View className="items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900" style={{ width: size, height: size }}>
      <Text className="font-bold text-emerald-800 dark:text-emerald-100" style={{ fontSize: Math.max(12, size * 0.36) }}>
        {initials || "B"}
      </Text>
    </View>
  );
}
