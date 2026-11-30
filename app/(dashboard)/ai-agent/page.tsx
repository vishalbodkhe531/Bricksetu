import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { isAiAdminRole } from "@/lib/ai/auth-guard";
import { AiAgentWorkspace } from "@/features/ai-agent/components/AiAgentWorkspace";

export const metadata: Metadata = {
  title: "AI Agent",
  description:
    "Conversational RAG AI assistant for querying live BrickSetu kiln batches, worker ledgers, stock levels, sales, and payments.",
};

export const dynamic = "force-dynamic";

export default async function AiAgentPage() {
  const user = await getSessionUser();
  const initialIsAdmin = user ? isAiAdminRole(user.role) : true;

  return <AiAgentWorkspace initialIsAdmin={initialIsAdmin} />;
}
