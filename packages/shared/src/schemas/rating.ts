import { z } from "zod";

export const submitRatingSchema = z.object({
  request_id: z.string().uuid(),
  from_user_id: z.string().uuid(),
  to_collector_id: z.string().uuid(),
  rating: z.number().int().min(1).max(5),
  review: z.string().max(200).optional()
});

export type SubmitRatingInput = z.infer<typeof submitRatingSchema>;
