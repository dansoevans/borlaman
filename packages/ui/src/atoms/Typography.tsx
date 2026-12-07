import { clsx } from "clsx";
import { Text, type TextProps } from "react-native";

type Props = TextProps & { className?: string };

/** Screen and hero titles. */
export function Title({ className, ...props }: Props) {
  return <Text className={clsx("text-[28px] font-bold leading-9 tracking-tight text-stone-900 dark:text-stone-50", className)} {...props} />;
}

/** Card and section headings. */
export function Heading({ className, ...props }: Props) {
  return <Text className={clsx("text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50", className)} {...props} />;
}

/** Default reading text. */
export function Body({ className, ...props }: Props) {
  return <Text className={clsx("text-[15px] leading-[22px] text-stone-700 dark:text-stone-300", className)} {...props} />;
}

/** Secondary, smaller text. */
export function Caption({ className, ...props }: Props) {
  return <Text className={clsx("text-[13px] leading-[18px] text-stone-500 dark:text-stone-400", className)} {...props} />;
}

/** Uppercase label above groups of content. */
export function Overline({ className, ...props }: Props) {
  return <Text className={clsx("text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400", className)} {...props} />;
}
