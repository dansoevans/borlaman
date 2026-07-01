export const wasteTypes = [
  "household",
  "plastic",
  "organic",
  "paper",
  "electronic",
  "hazardous"
] as const;

export type WasteType = (typeof wasteTypes)[number];

export const wasteTypeLabels: Record<WasteType, string> = {
  household: "Household",
  plastic: "Plastic",
  organic: "Organic",
  paper: "Paper",
  electronic: "Electronic",
  hazardous: "Hazardous"
};

export const binSizes = ["small", "medium", "large"] as const;

export type BinSize = (typeof binSizes)[number];

export const binSizeDetails: Record<BinSize, { label: string; litres: number; basePrice: number }> = {
  small: { label: "Small", litres: 20, basePrice: 15 },
  medium: { label: "Medium", litres: 60, basePrice: 30 },
  large: { label: "Large", litres: 120, basePrice: 50 }
};
