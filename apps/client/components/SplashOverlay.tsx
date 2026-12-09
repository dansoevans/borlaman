import { colors } from "@borlaman/ui";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { Recycle } from "lucide-react-native";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Matches the native splash (assets/splash-icon.png at 120pt wide), so the
// hand-over from the native screen to this one is invisible.
const MARK = 94;
const BACKGROUND = "#065F46";
const MIN_SHOW_MS = 1500;

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

/**
 * The launch screen: the logo turns while the saved session loads, the name
 * and tagline rise in, then it all fades away to reveal the app once `ready`.
 */
export function SplashOverlay({ ready }: { ready: boolean }) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [shownLongEnough, setShownLongEnough] = useState(false);
  const [gone, setGone] = useState(false);

  const markScale = useSharedValue(1);
  const spin = useSharedValue(0);
  const text = useSharedValue(0);
  const exit = useSharedValue(0);

  // Hand over from the native splash as soon as this one is on screen.
  useEffect(() => {
    const frame = requestAnimationFrame(() => void SplashScreen.hideAsync().catch(() => undefined));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    markScale.value = withSequence(withTiming(0.9, { duration: 180 }), withSpring(1, { damping: 9, stiffness: 160 }));
    if (!reduceMotion) {
      spin.value = withDelay(250, withRepeat(withTiming(1, { duration: 2400, easing: Easing.inOut(Easing.cubic) }), -1, false));
    }
    text.value = withDelay(200, withTiming(1, { duration: 600, easing: Easing.out(Easing.cubic) }));
    const timer = setTimeout(() => setShownLongEnough(true), MIN_SHOW_MS);
    return () => clearTimeout(timer);
  }, [markScale, spin, text, reduceMotion]);

  useEffect(() => {
    if (!ready || !shownLongEnough) return;
    exit.value = withTiming(1, { duration: 420, easing: Easing.in(Easing.cubic) }, (finished) => {
      if (finished) runOnJS(setGone)(true);
    });
  }, [ready, shownLongEnough, exit]);

  const overlayStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: markScale.value * (1 + exit.value * 0.35) }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: text.value * (1 - exit.value),
    transform: [{ translateY: (1 - text.value) * 14 }]
  }));
  const footerStyle = useAnimatedStyle(() => ({ opacity: text.value * 0.8 * (1 - exit.value) }));

  if (gone) return null;

  return (
    <Animated.View
      pointerEvents={ready && shownLongEnough ? "none" : "auto"}
      style={[StyleSheet.absoluteFill, { backgroundColor: BACKGROUND, zIndex: 100 }, overlayStyle]}
      accessibilityLabel="Borlaman is loading"
    >
      <StatusBar style="light" />
      {/* Soft rings behind the logo. */}
      <View pointerEvents="none" style={[styles.center, StyleSheet.absoluteFill]}>
        <View style={[styles.ring, { width: 420, height: 420, borderRadius: 210, opacity: 0.07 }]} />
        <View style={[styles.ring, { width: 280, height: 280, borderRadius: 140, opacity: 0.1 }]} />
      </View>

      <View style={[styles.center, StyleSheet.absoluteFill]}>
        <Animated.View style={[styles.mark, markStyle]}>
          <Animated.View style={iconStyle}>
            <Recycle size={58} color={colors.brand} strokeWidth={2} />
          </Animated.View>
        </Animated.View>
      </View>

      <Animated.View style={[styles.center, StyleSheet.absoluteFill, { paddingTop: MARK + 96 }, textStyle]} pointerEvents="none">
        <Text style={styles.name}>Borlaman</Text>
        <Text style={styles.tagline}>Clean streets start at your door</Text>
      </Animated.View>

      <Animated.View style={[styles.footer, { bottom: insets.bottom + 28 }, footerStyle]} pointerEvents="none">
        <Text style={styles.footerText}>Waste pickup made simple</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  ring: { position: "absolute", backgroundColor: "#FFFFFF" },
  mark: {
    width: MARK,
    height: MARK,
    borderRadius: 27,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#022C22",
    shadowOpacity: 0.35,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10
  },
  name: { color: "#FFFFFF", fontSize: 30, fontWeight: "800", letterSpacing: -0.6 },
  tagline: { color: "#A7F3D0", fontSize: 15, marginTop: 6, fontWeight: "500" },
  footer: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  footerText: { color: "#D1FAE5", fontSize: 13, fontWeight: "600", letterSpacing: 1.2, textTransform: "uppercase" }
});
