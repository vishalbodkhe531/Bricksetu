import type { Metadata } from "next";
import { AiAgentWorkspace } from "@/features/ai-agent/components/AiAgentWorkspace";

export const metadata: Metadata = {
  title: "AI Agent",
  description:
    "Conversational RAG AI assistant for querying live BrickSetu kiln batches, worker ledgers, stock levels, sales, and payments.",
};

export default function AiAgentPage() {
  return <AiAgentWorkspace />;
}

