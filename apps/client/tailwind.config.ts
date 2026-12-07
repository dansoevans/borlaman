import type { Config } from "tailwindcss";
import nativewindPreset from "nativewind/preset";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "../../packages/ui/src/**/*.{ts,tsx}"],
  presets: [nativewindPreset],
  darkMode: "class",
  theme: {
    extend: {

    }
  },
  plugins: []
} satisfies Config;
