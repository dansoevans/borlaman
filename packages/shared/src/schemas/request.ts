import { z } from "zod";
import { requestStatuses } from "../constants/status";
import { binSizes, wasteTypes } from "../constants/waste";

export const requestStatusSchema = z.enum(requestStatuses);

// Same rule as the requests_contact_phone_format check in the database.
export const contactPhoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9 ()-]{6,19}$/, "Enter a phone number the collector can call, e.g. +233 24 123 4567");

// Prices are not part of the input: the database works them out.
export const createRequestSchema = z.object({
  business_id: z.string().uuid(),
  client_id: z.string().uuid(),
  waste_types: z.array(z.enum(wasteTypes)).min(1, "Choose at least one waste type"),
  bin_size: z.enum(binSizes),
  pickup_address: z.string().trim().min(5, "Enter the pickup address"),
  contact_phone: contactPhoneSchema,
  pickup_lat: z.number().optional(),
  pickup_lng: z.number().optional(),
  digital_address: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}-?[0-9]{3,4}-?[0-9]{3,4}$/, "Use the GhanaPostGPS format, e.g. GA-183-8164")
    .optional(),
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

// The per-kg rate and final price are set by the database from the collector's
// rate, so the app only sends the weight.
export const recordPickupDetailsSchema = z.object({
  weight_kg: z.number().positive("Enter the weight in kg"),
  pickup_photos: z.array(z.string()).default([]),
  note: z.string().max(500).optional()
});

export type CreateRequestInput = z.infer<typeof createRequestSchema>;
export type RequestFilters = z.infer<typeof requestFiltersSchema>;
export type RescheduleRequestInput = z.infer<typeof rescheduleRequestSchema>;
export type RecordPickupDetailsInput = z.infer<typeof recordPickupDetailsSchema>;
