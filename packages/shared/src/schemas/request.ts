import { z } from "zod";
import { requestStatuses } from "../constants/status";
import { binSizes, wasteTypes } from "../constants/waste";

export const requestStatusSchema = z.enum(requestStatuses);

export const createRequestSchema = z.object({
  business_id: z.string().uuid(),
  client_id: z.string().uuid(),
  waste_types: z.array(z.enum(wasteTypes)).min(1),
  bin_size: z.enum(binSizes),
  pickup_address: z.string().min(5),
  pickup_lat: z.number().optional(),
  pickup_lng: z.number().optional(),
  scheduled_date: z.string().min(10),
  scheduled_time: z.string().min(4),
  client_notes: z.string().max(500).optional()
});

export const requestFiltersSchema = z.object({
  status: requestStatusSchema.optional(),
  fromDate: z.string().optional(),
  toDate: z.string().optional()
});

export const rescheduleRequestSchema = z.object({
  scheduled_date: z.string().min(10),
  scheduled_time: z.string().min(4)
});

export const recordPickupDetailsSchema = z.object({
  weight_kg: z.number().positive(),
  per_kg_rate: z.number().positive(),
  pickup_photos: z.array(z.string()).default([]),
  note: z.string().max(500).optional()
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type RequestFilters = z.infer<typeof requestFiltersSchema>;
export type RescheduleRequestInput = z.infer<typeof rescheduleRequestSchema>;
export type RecordPickupDetailsInput = z.infer<typeof recordPickupDetailsSchema>;
