import { z } from "zod";

export const userRoleSchema = z.enum(["client", "collector", "business_admin", "super_admin"]);

export const addressSchema = z.object({
  street: z.string().optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  postal_code: z.string().optional(),
  landmark: z.string().max(160).optional(),
  lat: z.number().optional(),
  lng: z.number().optional()
});

export const profileUpdateSchema = z.object({
  full_name: z.string().min(2).max(120).optional(),
  phone: z.string().min(7).max(30).optional(),
  avatar_url: z.string().url().nullable().optional(),
  address: addressSchema.nullable().optional(),
  push_token: z.string().nullable().optional(),
  notification_prefs: z.record(z.unknown()).optional()
});

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
