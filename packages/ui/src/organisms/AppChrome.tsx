import { RotateCcw, WifiOff } from "lucide-react-native";
import { Text, View } from "react-native";
import { SlideInUp, SlideOutUp } from "react-native-reanimated";
import { MotionView } from "../motion";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../atoms/Button";
import { colors } from "../tokens";

/** A slim bar under the status bar while the phone has no connection. */
export function OfflineBanner({ offline }: { offline: boolean }) {
  const insets = useSafeAreaInsets();
  if (!offline) return null;
  return (
    <MotionView
      entering={SlideInUp.duration(260)}
      exiting={SlideOutUp.duration(200)}
      pointerEvents="none"
      className="absolute left-0 right-0 top-0 flex-row items-center justify-center gap-2 bg-stone-900 pb-2"
      style={{ paddingTop: insets.top + 4 }}
      accessibilityLiveRegion="polite"
    >
      <WifiOff size={14} color={colors.white} />
      <Text className="text-[13px] font-semibold text-white">You're offline — changes will wait</Text>
    </MotionView>
  );
}

/** Shown by Expo Router's ErrorBoundary when a screen crashes, instead of a red screen. */
export function CrashScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="flex-1 items-center justify-center bg-[#F7F7F5] px-8 dark:bg-stone-950">
      <View className="mb-5 h-16 w-16 items-center justify-center rounded-3xl bg-rose-50 dark:bg-rose-950">
        <RotateCcw size={28} color={colors.danger} />
      </View>
      <Text className="text-center text-xl font-bold text-stone-900 dark:text-stone-50">Something went wrong</Text>
      <Text className="mt-2 text-center text-[15px] text-stone-500 dark:text-stone-400">Try again. If it keeps happening, restart the app.</Text>
      <Button className="mt-6" onPress={onRetry}>
        Try again
      </Button>
    </View>
  );
}
