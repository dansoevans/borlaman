import { colors } from "@borlaman/ui";
import { ActivityIndicator, View } from "react-native";

// The root layout's auth gate sends people to the tabs or the login screen once
// the saved session has been checked.
export default function Index() {
  return (
    <View className="flex-1 items-center justify-center bg-[#F7F7F5] dark:bg-stone-950">
      <ActivityIndicator size="large" color={colors.brand} />
    </View>
  );
}
