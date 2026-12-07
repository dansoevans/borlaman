import { Star } from "lucide-react-native";
import { Pressable, View } from "react-native";

export function RatingStars({
  value,
  onChange,
  size = 18
}: {
  value: number;
  onChange?: ((value: number) => void) | undefined;
  size?: number | undefined;
}) {
  return (
    <View className="flex-row gap-1">
      {[1, 2, 3, 4, 5].map((star) => {
        const icon = <Star size={size} color="#D97706" fill={value >= star - 0.25 ? "#F59E0B" : "transparent"} />;
        return onChange ? (
          <Pressable key={star} accessibilityRole="button" accessibilityLabel={`${star} stars`} hitSlop={6} onPress={() => onChange(star)}>
            {icon}
          </Pressable>
        ) : (
          <View key={star}>{icon}</View>
        );
      })}
    </View>
  );
}
