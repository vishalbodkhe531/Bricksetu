import { getSessionUser, type AuthUser } from "@/lib/auth/session";
import { AiServiceError } from "./errors";

const ALLOWED_AI_ROLES = new Set(["ADMIN", "OWNER"]);

export function isAiAdminRole(role?: string | null): boolean {
  if (!role) return false;
  return ALLOWED_AI_ROLES.has(role.trim().toUpperCase());
}

export async function requireAdminAiUser(): Promise<AuthUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AiServiceError("Unauthorized. Please log in.", 401, "UNAUTHORIZED");
  }

  if (!isAiAdminRole(user.role)) {
    throw new AiServiceError(
      "Forbidden. The AI Agent module is currently restricted to Admin users.",
      403,
      "FORBIDDEN_ADMIN_ONLY",
    );
  }

  return user;
}

