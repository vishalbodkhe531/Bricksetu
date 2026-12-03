import { z } from "zod";

export const knowledgeDomainSchema = z.enum([
  "all",
  "production",
  "workers",
  "inventory",
  "sales",
  "payments",
  "transport",
]);

export const chatRequestSchema = z.object({
  conversationId: z.string().min(1).max(120),
  query: z.string().trim().min(1, "Question cannot be empty").max(2000),
  domain: knowledgeDomainSchema.default("all"),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(4000),
      }),
    )
    .max(20)
    .default([]),
});

export const syncRequestSchema = z.object({
  domain: knowledgeDomainSchema.default("all"),
});

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  domain: knowledgeDomainSchema.default("all"),
});

export const updateConversationSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
  pinned: z.boolean().optional(),
  domain: knowledgeDomainSchema.optional(),
});

export const messageFeedbackSchema = z.object({
  feedback: z.enum(["up", "down"]).nullable(),
});

