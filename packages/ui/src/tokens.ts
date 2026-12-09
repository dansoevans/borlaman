/**
 * Borlaman design tokens. Use these for anything Tailwind classes can't reach
 * (icon colours, shadows, native props). Class names in components use the
 * matching Tailwind colours: emerald for brand, stone for neutrals.
 */
export const colors = {
  brand: "#047857",
  brandStrong: "#065F46",
  brandSoft: "#D1FAE5",
  brandTint: "#ECFDF5",
  accent: "#F59E0B",
  background: "#F7F7F5",
  surface: "#FFFFFF",
  text: "#1C1917",
  textMuted: "#57534E",
  textSubtle: "#A8A29E",
  border: "#E7E5E4",
  danger: "#E11D48",
  dangerSoft: "#FFE4E6",
  warning: "#B45309",
  warningSoft: "#FEF3C7",
  info: "#0369A1",
  infoSoft: "#E0F2FE",
  success: "#047857",
  white: "#FFFFFF",
  // Kept for existing imports.
  primary: "#10B981",
  primaryDark: "#047857",
  darkBackground: "#0C0A09",
  darkSurface: "#1C1917",
  darkText: "#FAFAF9",
  textSecondary: "#57534E",
  darkTextSecondary: "#A8A29E",
  darkBorder: "#292524",
  error: "#E11D48"
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, "2xl": 24, "3xl": 32 } as const;

export const radius = { sm: 10, md: 14, lg: 20, xl: 24, full: 9999 } as const;

/** Soft card shadow; NativeWind shadow classes are unreliable on Android. */
export const shadow = {
  card: {
    shadowColor: "#1C1917",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2
  },
  raised: {
    shadowColor: "#064E3B",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6
  }
} as const;
