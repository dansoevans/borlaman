import { binSizeDetails, type BinSize } from "../constants/waste";

export function estimatePickupPrice(binSize: BinSize) {
  return binSizeDetails[binSize].basePrice;
}

export function calculateFinalPrice(weightKg: number, perKgRate: number) {
  return Number((weightKg * perKgRate).toFixed(2));
}

export function calculateCommission(amount: number, commissionRate: number) {
  return Number(((amount * commissionRate) / 100).toFixed(2));
}
