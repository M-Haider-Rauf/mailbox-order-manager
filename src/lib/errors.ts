import { z, ZodError } from "zod";

export type ErrorCode =
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "INVALID_STATE_TRANSITION"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(
    statusCode: number,
    code: ErrorCode,
    message: string,
    details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationError extends AppError {
  constructor(message = "Validation failed", details?: unknown) {
    super(400, "VALIDATION_ERROR", message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required", details?: unknown) {
    super(401, "UNAUTHORIZED", message, details);
  }
}

export class ForbiddenError extends AppError {
  constructor(
    message = "You do not have permission to perform this action",
    details?: unknown,
  ) {
    super(403, "FORBIDDEN", message, details);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found", details?: unknown) {
    super(404, "NOT_FOUND", message, details);
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource conflict", details?: unknown) {
    super(409, "CONFLICT", message, details);
  }
}

export class InvalidStateTransitionError extends AppError {
  constructor(message = "Invalid state transition", details?: unknown) {
    super(409, "INVALID_STATE_TRANSITION", message, details);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(
    message = "Too many requests. Please try again later.",
    details?: unknown,
  ) {
    super(429, "RATE_LIMITED", message, details);
  }
}

export interface ActionErrorPayload {
  code: ErrorCode;
  message: string;
  details?: unknown;
}

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ActionErrorPayload };

export function actionOk<T>(data: T): ActionResult<T> {
  return { ok: true, data };
}

function isNextControlFlowError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("digest" in error)) {
    return false;
  }
  const digest = (error as { digest?: unknown }).digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") ||
      digest.startsWith("NEXT_NOT_FOUND") ||
      digest.startsWith("NEXT_HTTP_ERROR_FALLBACK"))
  );
}

function formatErrorPayload(error: unknown): {
  statusCode: number;
  payload: ActionErrorPayload;
} {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      payload: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    };
  }

  if (error instanceof ZodError) {
    return {
      statusCode: 400,
      payload: {
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        details: z.flattenError(error),
      },
    };
  }

  console.error("[unhandled-error]", error);
  return {
    statusCode: 500,
    payload: {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
    },
  };
}

export function handleActionError(error: unknown): ActionResult<never> {
  if (isNextControlFlowError(error)) {
    throw error;
  }

  const { payload } = formatErrorPayload(error);
  return { ok: false, error: payload };
}

export function handleApiError(error: unknown): Response {
  const { statusCode, payload } = formatErrorPayload(error);
  return Response.json(
    { error: payload },
    {
      status: statusCode,
      headers: {
        "Cache-Control": "no-store, private",
        Vary: "Cookie",
      },
    },
  );
}
