import { Button, colors, Float, haptic, PulseDot, shadow } from "@borlaman/ui";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  ArrowRight,
  BellRing,
  CalendarCheck,
  CircleCheck,
  Recycle,
  ShoppingBag,
  Star,
  Truck,
  Wallet,
  type LucideIcon
} from "lucide-react-native";
import { useRef, useState, type ReactNode } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { markWelcomeSeen } from "../../lib/onboarding";

interface Slide {
  key: string;
  icon: LucideIcon;
  title: string;
  body: string;
  cards: [ReactNode, ReactNode];
}

function MiniCard({ icon: Icon, tint, title, detail, trailing }: { icon: LucideIcon; tint: string; title: string; detail: string; trailing?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-3 rounded-2xl bg-white px-3.5 py-3 dark:bg-stone-900" style={shadow.card}>
      <View className="h-9 w-9 items-center justify-center rounded-xl" style={{ backgroundColor: tint }}>
        <Icon size={18} color={colors.brandStrong} />
      </View>
      <View>
        <Text className="text-[14px] font-semibold text-stone-900 dark:text-stone-50">{title}</Text>
        <Text className="text-[12px] text-stone-500 dark:text-stone-400">{detail}</Text>
      </View>
      {trailing}
    </View>
  );
}

const slides: Slide[] = [
  {
    key: "book",
    icon: CalendarCheck,
    title: "Book a pickup in seconds",
    body: "Tell us what you're throwing out and when. A trusted local collector picks it up from your door.",
    cards: [
      <MiniCard key="a" icon={CircleCheck} tint="#D1FAE5" title="Pickup booked" detail="Tomorrow · 8:00 AM" />,
      <MiniCard key="b" icon={ShoppingBag} tint="#FEF3C7" title="2 bags" detail="General household waste" />
    ]
  },
  {
    key: "track",
    icon: Truck,
    title: "Follow your collector live",
    body: "See who's coming, watch them on the map and get an alert the moment they reach your gate.",
    cards: [
      <MiniCard key="a" icon={Truck} tint="#D1FAE5" title="Your collector is close" detail="About 4 minutes away" trailing={<PulseDot />} />,
      <MiniCard key="b" icon={BellRing} tint="#E0F2FE" title="Collector has arrived" detail="They'll wait at your gate" />
    ]
  },
  {
    key: "pay",
    icon: Wallet,
    title: "Pay your way, easily",
    body: "Pay with mobile money or cash once the job is done. Your ratings keep every pickup clean and on time.",
    cards: [
      <MiniCard key="a" icon={Wallet} tint="#FEF3C7" title="Paid with MoMo" detail="Receipt saved to History" />,
      <MiniCard
        key="b"
        icon={Star}
        tint="#FFE4E6"
        title="You rated 5 stars"
        detail="Thanks for the feedback"
      />
    ]
  }
];

function Illustration({ slide, size }: { slide: Slide; size: number }) {
  const Icon = slide.icon;
  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <View className="absolute rounded-full bg-emerald-100/70 dark:bg-emerald-950" style={{ width: size, height: size }} />
      <View className="absolute rounded-full bg-emerald-200/50 dark:bg-emerald-900/60" style={{ width: size * 0.68, height: size * 0.68 }} />
      <View className="h-28 w-28 items-center justify-center rounded-[32px] bg-emerald-700" style={shadow.raised}>
        <Icon size={52} color={colors.white} strokeWidth={1.75} />
      </View>
      <View className="absolute" style={{ top: size * 0.06, left: -8 }}>
        <Float>{slide.cards[0]}</Float>
      </View>
      <View className="absolute" style={{ bottom: size * 0.04, right: -8 }}>
        <Float>{slide.cards[1]}</Float>
      </View>
    </View>
  );
}

function Dot({ index, progress }: { index: number; progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const distance = Math.abs(progress.value - index);
    return {
      width: interpolate(distance, [0, 1], [26, 8], Extrapolation.CLAMP),
      opacity: interpolate(distance, [0, 1], [1, 0.3], Extrapolation.CLAMP)
    };
  });
  return <Animated.View style={[{ height: 8, borderRadius: 4, backgroundColor: colors.brand }, style]} />;
}

/** First-run welcome: three slides on what Borlaman does, then on to sign in. */
export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const scroll = useRef<Animated.ScrollView>(null);
  const progress = useSharedValue(0);
  const [page, setPage] = useState(0);
  const last = page === slides.length - 1;
  const art = Math.min(width - 96, height * 0.36, 340);

  const onScroll = useAnimatedScrollHandler((event) => {
    progress.value = event.contentOffset.x / width;
  });

  function finish() {
    void markWelcomeSeen();
    // Opened from the sign-in screen: go back to it rather than stacking another.
    if (router.canGoBack()) router.back();
    else router.replace("/(auth)/login");
  }

  function next() {
    if (last) {
      haptic("success");
      finish();
      return;
    }
    scroll.current?.scrollTo({ x: width * (page + 1), animated: true });
  }

  return (
    <View className="flex-1 bg-[#F7F7F5] dark:bg-stone-950" style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}>
      <StatusBar style="auto" />
      <View className="h-11 flex-row items-center justify-between px-6">
        <View className="flex-row items-center gap-2">
          <View className="h-8 w-8 items-center justify-center rounded-[10px] bg-emerald-700">
            <Recycle size={17} color={colors.white} />
          </View>
          <Text className="text-[17px] font-bold tracking-tight text-stone-900 dark:text-stone-50">Borlaman</Text>
        </View>
        {last ? null : (
          <Pressable accessibilityRole="button" onPress={finish} hitSlop={12} className="rounded-full px-3 py-1.5 active:bg-stone-200/60">
            <Text className="text-[15px] font-semibold text-stone-500 dark:text-stone-400">Skip</Text>
          </Pressable>
        )}
      </View>

      <Animated.ScrollView
        ref={scroll}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width);
          if (next !== page) haptic("selection");
          setPage(next);
        }}
        className="flex-1"
      >
        {slides.map((slide) => (
          <View key={slide.key} style={{ width }} className="flex-1 justify-center px-8">
            <View className="items-center">
              <Illustration slide={slide} size={art} />
            </View>
            <Text className="mt-12 text-center text-[30px] font-bold leading-[36px] tracking-tight text-stone-900 dark:text-stone-50">
              {slide.title}
            </Text>
            <Text className="mt-3 text-center text-base leading-6 text-stone-500 dark:text-stone-400">{slide.body}</Text>
          </View>
        ))}
      </Animated.ScrollView>

      <View className="gap-5 px-6">
        <View className="flex-row items-center justify-center gap-2" accessibilityLabel={`Slide ${page + 1} of ${slides.length}`}>
          {slides.map((slide, index) => (
            <Dot key={slide.key} index={index} progress={progress} />
          ))}
        </View>
        <Button size="lg" iconRight={ArrowRight} onPress={next}>
          {last ? "Get started" : "Next"}
        </Button>
        <Pressable accessibilityRole="button" onPress={finish} hitSlop={8} className="items-center py-1">
          <Text className="text-[15px] text-stone-500 dark:text-stone-400">
            Already have an account? <Text className="font-semibold text-emerald-700 dark:text-emerald-300">Sign in</Text>
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
