import { z } from 'zod';

// Common types shared across packages

export const EmailSchema = z.object({
  to: z.string().email(),
  subject: z.string().min(1),
  html: z.string(),
  text: z.string(),
  from: z.string().optional(),
  replyTo: z.string().email().optional(),
});

export type Email = z.infer<typeof EmailSchema>;

export const EngagementScores = {
  CREATOR: 100,
  ASSIGNEE: 80,
  MULTI_COMMENTER: 60,
  COMMENTER: 40,
  MULTI_REACTOR: 30,
  REACTOR: 10,
  MENTIONED: 20,
} as const;
