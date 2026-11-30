import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AiServiceError } from "./errors";

export function handleAiRouteError(
  context: string,
  error: unknown,
): NextResponse {
  if (error instanceof AiServiceError) {
    return NextResponse.json(
      {
        error: error.message,
        code: error.code,
        details: error.details ?? null,
      },
      { status: error.statusCode },
    );
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Invalid request payload",
        code: "VALIDATION_ERROR",
        details: error.flatten(),
      },
      { status: 400 },
    );
  }

  const message =
    error instanceof Error ? error.message : "Internal server error";
  console.error(`[${context}]`, error);
  return NextResponse.json(
    { error: message, code: "AI_INTERNAL_ERROR" },
    { status: 500 },
  );
}

