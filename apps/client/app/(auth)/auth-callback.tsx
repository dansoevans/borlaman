import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { colors } from "@borlaman/ui";
import { completeGoogleSignIn } from "../../lib/googleAuth";

/**
 * Where Google sends people back to. On iOS the sign-in sheet hands the result
 * straight to the login screen, but Android opens this route too. Once the
 * session is set, the auth gate moves on to profile completion or the app.
 */
export default function AuthCallbackScreen() {
  const params = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const [failed, setFailed] = useState<string | null>(null);

  useEffect(() => {
    void completeGoogleSignIn(params).then((result) => {
      if (result.status === "cancelled") router.replace("/(auth)/login");
      else if (result.status === "error") setFailed(result.message);
    });
    // Runs once for the redirect that opened this screen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View className="flex-1 items-center justify-center gap-4 bg-[#F7F7F5] px-8 dark:bg-stone-950">
      {failed ? (
        <>
          <Text className="text-center text-base text-stone-600 dark:text-stone-300">{failed}</Text>
          <Pressable accessibilityRole="button" hitSlop={12} onPress={() => router.replace("/(auth)/login")}>
            <Text className="text-base font-semibold text-emerald-700 dark:text-emerald-300">Back to sign in</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.brand} />
          <Text className="text-base text-stone-600 dark:text-stone-300">Signing you in…</Text>
        </>
      )}
    </View>
  );
}
