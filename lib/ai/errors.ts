export class AiServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = "AI_INTERNAL_ERROR",
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AiServiceError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class AiConfigurationError extends AiServiceError {
  constructor(missingKeys: string[]) {
    super(
      `AI Agent is not configured yet. Missing environment variables: ${missingKeys.join(", ")}.`,
      503,
      "AI_NOT_CONFIGURED",
      { missingKeys },
    );
    this.name = "AiConfigurationError";
  }
}

export class AiRateLimitError extends AiServiceError {
  constructor(message?: string) {
    super(
      message ||
        "Gemini free-tier rate limit reached. Please wait a few seconds and try again.",
      429,
      "AI_RATE_LIMITED",
    );
    this.name = "AiRateLimitError";
  }
}

