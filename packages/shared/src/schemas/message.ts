import { z } from "zod";

export const sendMessageSchema = z.object({
  request_id: z.string().uuid(),
  sender_id: z.string().uuid(),
  content: z.string().min(1).max(1000)
});

export type SendMessageInput = z.infer<typeof sendMessageSchema>;
