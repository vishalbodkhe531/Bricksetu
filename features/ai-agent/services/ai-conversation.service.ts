import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  ChatConversation,
  ChatMessage,
  ChatMetricHighlight,
  CitationSource,
  KnowledgeDomain,
  MessageFeedback,
} from "../types/ai-agent.types";

function isMissingTableError(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    return err.code === "P2021" || err.code === "P2022";
  }
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /relation .* does not exist|does not exist in the current database/i.test(
    msg,
  );
}

function mapDbMessage(row: {
  id: string;
  role: string;
  content: string;
  domain: string;
  status: string;
  metrics: unknown;
  citations: unknown;
  follow_ups: unknown;
  feedback: string | null;
  created_at: Date;
}): ChatMessage {
  return {
    id: row.id,
    role: row.role === "user" ? "user" : "assistant",
    content: row.content,
    createdAt: row.created_at.toISOString(),
    domain: (row.domain as KnowledgeDomain) || "all",
    status:
      row.status === "error" || row.status === "streaming"
        ? row.status
        : "complete",
    metrics: Array.isArray(row.metrics)
      ? (row.metrics as ChatMetricHighlight[])
      : undefined,
    citations: Array.isArray(row.citations)
      ? (row.citations as CitationSource[])
      : undefined,
    followUps: Array.isArray(row.follow_ups)
      ? (row.follow_ups as string[])
      : undefined,
    feedback:
      row.feedback === "up" || row.feedback === "down" ? row.feedback : null,
  };
}

export async function listUserConversations(
  businessUnitId: string,
  userId: string,
): Promise<{ conversations: ChatConversation[]; storageReady: boolean }> {
  try {
    const rows = await prisma.ai_conversations.findMany({
      where: {
        business_unit_id: businessUnitId,
        user_id: userId,
      },
      include: {
        messages: {
          orderBy: { created_at: "asc" },
        },
      },
      orderBy: [{ pinned: "desc" }, { updated_at: "desc" }],
      take: 40,
    });

    return {
      storageReady: true,
      conversations: rows.map((r) => ({
        id: r.id,
        title: r.title,
        domain: (r.domain as KnowledgeDomain) || "all",
        createdAt: r.created_at.toISOString(),
        updatedAt: r.updated_at.toISOString(),
        pinned: r.pinned,
        messages: r.messages.map(mapDbMessage),
      })),
    };
  } catch (error) {
    if (isMissingTableError(error)) {
      return { conversations: [], storageReady: false };
    }
    throw error;
  }
}

export async function createDbConversation(params: {
  businessUnitId: string;
  userId: string;
  title?: string;
  domain?: KnowledgeDomain;
}): Promise<ChatConversation | null> {
  try {
    const created = await prisma.ai_conversations.create({
      data: {
        business_unit_id: params.businessUnitId,
        user_id: params.userId,
        title: params.title?.trim() || "New Kiln Inquiry",
        domain: params.domain ?? "all",
      },
    });

    return {
      id: created.id,
      title: created.title,
      domain: (created.domain as KnowledgeDomain) || "all",
      createdAt: created.created_at.toISOString(),
      updatedAt: created.updated_at.toISOString(),
      pinned: created.pinned,
      messages: [],
    };
  } catch (error) {
    if (isMissingTableError(error)) return null;
    throw error;
  }
}

export async function updateDbConversation(params: {
  id: string;
  businessUnitId: string;
  userId: string;
  pinned?: boolean;
  title?: string;
  domain?: KnowledgeDomain;
}): Promise<boolean> {
  try {
    const result = await prisma.ai_conversations.updateMany({
      where: {
        id: params.id,
        business_unit_id: params.businessUnitId,
        user_id: params.userId,
      },
      data: {
        ...(params.pinned !== undefined ? { pinned: params.pinned } : {}),
        ...(params.title !== undefined ? { title: params.title.slice(0, 255) } : {}),
        ...(params.domain !== undefined ? { domain: params.domain } : {}),
      },
    });
    return result.count > 0;
  } catch (error) {
    if (isMissingTableError(error)) return false;
    throw error;
  }
}

export async function deleteDbConversation(params: {
  id: string;
  businessUnitId: string;
  userId: string;
}): Promise<boolean> {
  try {
    const result = await prisma.ai_conversations.deleteMany({
      where: {
        id: params.id,
        business_unit_id: params.businessUnitId,
        user_id: params.userId,
      },
    });
    return result.count > 0;
  } catch (error) {
    if (isMissingTableError(error)) return false;
    throw error;
  }
}

export async function saveChatExchange(params: {
  conversationId: string;
  businessUnitId: string;
  userId: string;
  userQuery: string;
  domain: KnowledgeDomain;
  assistantMessage: {
    content: string;
    metrics?: ChatMetricHighlight[];
    citations?: CitationSource[];
    followUps?: string[];
  };
}): Promise<{
  conversationId: string;
  userMessageId?: string;
  assistantMessageId?: string;
}> {
  const buildTitle = (q: string) => {
    const clean = q.trim().replace(/\s+/g, " ");
    return clean.length > 44 ? `${clean.slice(0, 44)}...` : clean || "New Kiln Inquiry";
  };

  try {
    // Check if the supplied conversationId is a valid UUID owned by this user
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        params.conversationId,
      );

    let conv = isUuid
      ? await prisma.ai_conversations.findFirst({
          where: {
            id: params.conversationId,
            business_unit_id: params.businessUnitId,
            user_id: params.userId,
          },
          include: { _count: { select: { messages: true } } },
        })
      : null;

    if (!conv) {
      conv = await prisma.ai_conversations.create({
        data: {
          business_unit_id: params.businessUnitId,
          user_id: params.userId,
          title: buildTitle(params.userQuery),
          domain: params.domain,
        },
        include: { _count: { select: { messages: true } } },
      });
    } else if (conv._count.messages === 0) {
      await prisma.ai_conversations.update({
        where: { id: conv.id },
        data: {
          title: buildTitle(params.userQuery),
          domain: params.domain,
        },
      });
    }

    const [userMsg, assistantMsg] = await prisma.$transaction([
      prisma.ai_messages.create({
        data: {
          conversation_id: conv.id,
          role: "user",
          content: params.userQuery,
          domain: params.domain,
          status: "complete",
        },
      }),
      prisma.ai_messages.create({
        data: {
          conversation_id: conv.id,
          role: "assistant",
          content: params.assistantMessage.content,
          domain: params.domain,
          status: "complete",
          metrics: (params.assistantMessage.metrics ?? []) as unknown as Prisma.InputJsonValue,
          citations: (params.assistantMessage.citations ?? []) as unknown as Prisma.InputJsonValue,
          follow_ups: (params.assistantMessage.followUps ?? []) as unknown as Prisma.InputJsonValue,
        },
      }),
      prisma.ai_conversations.update({
        where: { id: conv.id },
        data: { updated_at: new Date(), domain: params.domain },
      }),
    ]);

    return {
      conversationId: conv.id,
      userMessageId: userMsg.id,
      assistantMessageId: assistantMsg.id,
    };
  } catch (error) {
    if (isMissingTableError(error)) {
      return { conversationId: params.conversationId };
    }
    throw error;
  }
}

export async function updateDbMessageFeedback(params: {
  messageId: string;
  businessUnitId: string;
  userId: string;
  feedback: MessageFeedback;
}): Promise<boolean> {
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      params.messageId,
    );
  if (!isUuid) return false;

  try {
    const msg = await prisma.ai_messages.findFirst({
      where: {
        id: params.messageId,
        conversation: {
          business_unit_id: params.businessUnitId,
          user_id: params.userId,
        },
      },
      select: { id: true },
    });
    if (!msg) return false;

    await prisma.ai_messages.update({
      where: { id: msg.id },
      data: { feedback: params.feedback },
    });
    return true;
  } catch (error) {
    if (isMissingTableError(error)) return false;
    throw error;
  }
}

