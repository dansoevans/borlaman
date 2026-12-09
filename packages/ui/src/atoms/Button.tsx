import { clsx } from "clsx";
import { Children, type ComponentType, type ReactNode } from "react";
import { ActivityIndicator, Text, View, type GestureResponderEvent, type PressableProps } from "react-native";
import { haptic, PressableScale } from "../motion";
import { colors } from "../tokens";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger" | "inverse";
type ButtonSize = "md" | "lg" | "sm";

export interface ButtonProps extends Omit<PressableProps, "style"> {
  children: ReactNode;
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  loading?: boolean | undefined;
  icon?: ComponentType<{ size?: number; color?: string }> | undefined;
  iconRight?: ComponentType<{ size?: number; color?: string }> | undefined;
}

const container: Record<ButtonVariant, string> = {
  primary: "bg-emerald-700 active:bg-emerald-800",
  secondary: "bg-emerald-50 active:bg-emerald-100 dark:bg-emerald-950 dark:active:bg-emerald-900",
  outline: "border border-stone-300 bg-white active:bg-stone-100 dark:border-stone-700 dark:bg-stone-900",
  ghost: "bg-transparent active:bg-stone-100 dark:active:bg-stone-800",
  danger: "bg-rose-50 active:bg-rose-100 dark:bg-rose-950",
  inverse: "bg-white active:bg-stone-100"
};

const label: Record<ButtonVariant, string> = {
  primary: "text-white",
  secondary: "text-emerald-800 dark:text-emerald-200",
  outline: "text-stone-900 dark:text-stone-50",
  ghost: "text-emerald-700 dark:text-emerald-300",
  danger: "text-rose-700 dark:text-rose-300",
  inverse: "text-emerald-800"
};

const iconColor: Record<ButtonVariant, string> = {
  primary: colors.white,
  secondary: colors.brandStrong,
  outline: colors.text,
  ghost: colors.brand,
  danger: colors.danger,
  inverse: colors.brandStrong
};

const sizes: Record<ButtonSize, { box: string; text: string; icon: number }> = {
  sm: { box: "min-h-10 rounded-xl px-4", text: "text-sm", icon: 16 },
  md: { box: "min-h-[52px] rounded-2xl px-5", text: "text-base", icon: 18 },
  lg: { box: "min-h-14 rounded-2xl px-6", text: "text-[17px]", icon: 20 }
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  icon: Icon,
  iconRight: IconRight,
  disabled,
  className,
  onPress,
  ...props
}: ButtonProps) {
  const inactive = disabled || loading;
  const s = sizes[size];
  // "Pay {amount}" arrives as several pieces, so check every piece, not just one string.
  const pieces = Children.toArray(children);
  const isLabel = pieces.length > 0 && pieces.every((piece) => typeof piece === "string" || typeof piece === "number");

  function handlePress(event: GestureResponderEvent) {
    haptic(variant === "primary" ? "light" : "selection");
    onPress?.(event);
  }

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(inactive), busy: loading }}
      disabled={inactive}
      onPress={handlePress}
      className={clsx("flex-row items-center justify-center gap-2", s.box, container[variant], inactive && "opacity-50", className)}
      {...props}
    >
      {loading ? (
        <ActivityIndicator color={iconColor[variant]} />
      ) : Icon ? (
        <Icon size={s.icon} color={iconColor[variant]} />
      ) : null}
      {isLabel ? (
        <Text className={clsx("font-semibold", s.text, label[variant])}>{children}</Text>
      ) : (
        <View>{children}</View>
      )}
      {IconRight && !loading ? <IconRight size={s.icon} color={iconColor[variant]} /> : null}
    </PressableScale>
  );
}
