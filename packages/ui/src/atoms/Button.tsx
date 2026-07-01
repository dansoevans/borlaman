import { clsx } from "clsx";
import type { ComponentType, ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, type PressableProps } from "react-native";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

export interface ButtonProps extends PressableProps {
  children: ReactNode;
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: ComponentType<{ size?: number; color?: string }>;
}

const variantClassName: Record<ButtonVariant, string> = {
  primary: "bg-emerald-600 active:bg-emerald-700",
  secondary: "bg-stone-100 active:bg-stone-200 dark:bg-slate-800 dark:active:bg-slate-700",
  ghost: "bg-transparent active:bg-stone-100 dark:active:bg-slate-800",
  danger: "bg-rose-600 active:bg-rose-700"
};

const labelClassName: Record<ButtonVariant, string> = {
  primary: "text-white",
  secondary: "text-stone-950 dark:text-slate-50",
  ghost: "text-emerald-700 dark:text-emerald-300",
  danger: "text-white"
};

export function Button({
  children,
  variant = "primary",
  loading = false,
  icon: Icon,
  disabled,
  className,
  ...props
}: ButtonProps) {
  const iconColor = variant === "secondary" ? "#1C1917" : "#FFFFFF";

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      className={clsx(
        "min-h-12 flex-row items-center justify-center gap-2 rounded-xl px-5",
        variantClassName[variant],
        (disabled || loading) && "opacity-60",
        className
      )}
      {...props}
    >
      {loading ? <ActivityIndicator color={iconColor} /> : Icon ? <Icon size={18} color={iconColor} /> : null}
      <Text className={clsx("text-base font-semibold", labelClassName[variant])}>{children}</Text>
    </Pressable>
  );
}
