import { clsx } from "clsx";
import { Children, Fragment, type ComponentType, type ReactNode } from "react";
import { Switch, Text, View } from "react-native";
import { Card, Divider } from "../atoms/Card";
import { haptic } from "../motion";
import { colors } from "../tokens";
import { ListRow } from "./ListRow";

/**
 * A titled card of settings rows, with hairlines between them. Falsy children
 * are skipped, so rows can be shown conditionally inline.
 */
export function SettingsGroup({
  title,
  footer,
  children,
  className
}: {
  title?: string | undefined;
  footer?: string | undefined;
  children: ReactNode;
  className?: string | undefined;
}) {
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View className={clsx("mt-6", className)}>
      {title ? (
        <Text className="mb-2 ml-1 text-[13px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
          {title}
        </Text>
      ) : null}
      <Card padded={false} className="px-4">
        {rows.map((row, index) => (
          <Fragment key={index}>
            {index > 0 ? <Divider className="ml-[52px]" /> : null}
            {row}
          </Fragment>
        ))}
      </Card>
      {footer ? <Text className="ml-1 mt-2 text-[12px] leading-4 text-stone-500 dark:text-stone-400">{footer}</Text> : null}
    </View>
  );
}

/** A settings row with a switch on the right. */
export function SwitchRow({
  icon,
  iconTone,
  title,
  subtitle,
  value,
  onValueChange,
  disabled = false
}: {
  icon?: ComponentType<{ size?: number; color?: string }> | undefined;
  iconTone?: "brand" | "neutral" | "warning" | "danger" | "info" | undefined;
  title: string;
  subtitle?: string | null | undefined;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean | undefined;
}) {
  return (
    <ListRow
      icon={icon}
      iconTone={iconTone ?? (value ? "brand" : "neutral")}
      title={title}
      subtitle={subtitle}
      right={
        <Switch
          value={value}
          disabled={disabled}
          onValueChange={(next) => {
            haptic("selection");
            onValueChange(next);
          }}
          trackColor={{ true: colors.brand, false: "#D6D3D1" }}
          accessibilityLabel={title}
        />
      }
    />
  );
}
