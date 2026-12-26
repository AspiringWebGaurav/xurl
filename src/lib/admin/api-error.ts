import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logger } from "@/lib/utils/logger";

export interface AdminErrorBody {
  success: false;
  code: string;
  message: string;
  error: string;
  issues?: Array<{ path: string; message: string }>;
}

/**
 * Standardized server-side error mapper for `/api/admin/**` routes.
 * Maps Zod validation errors -> 400, known domain errors -> caller status,
 * and unexpected failures -> 500 with a consistent JSON shape.
 */
export function handleAdminError(
  err: unknown,
  fallbackMessage = "An unexpected error occurred.",
  context?: { route?: string; action?: string; defaultStatus?: number }
): NextResponse<AdminErrorBody> {
  if (err instanceof ZodError) {
    const issues = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    const message = issues[0]?.message || "Invalid request payload.";
    return NextResponse.json(
      {
        success: false,
        code: "VALIDATION_ERROR",
        message,
        error: message,
        issues,
      },
      { status: 400 }
    );
  }

  const rawMessage = err instanceof Error ? err.message : fallbackMessage;
  const isNotFound = /not found/i.test(rawMessage);
  const status = isNotFound ? 404 : context?.defaultStatus ?? 500;
  const code = isNotFound
    ? "NOT_FOUND"
    : status >= 500
      ? "INTERNAL_ERROR"
      : "REQUEST_ERROR";

  logger.error("admin_api_error", fallbackMessage, {
    route: context?.route,
    action: context?.action,
    status,
    code,
    error: rawMessage,
  });

  const safeMessage =
    status >= 500 ? fallbackMessage : rawMessage || fallbackMessage;

  return NextResponse.json(
    {
      success: false,
      code,
      message: safeMessage,
      error: safeMessage,
    },
    { status }
  );
}
