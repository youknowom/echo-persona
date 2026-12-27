export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(400, "VALIDATION_ERROR", message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(401, "UNAUTHORIZED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Forbidden", code = "FORBIDDEN") {
    super(403, code, message);
  }
}

export class ConsentRequiredError extends AppError {
  constructor(
    message = "Explicit verified consent is required before creating a cloned voice"
  ) {
    super(403, "CONSENT_REQUIRED", message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = "Resource") {
    super(404, "NOT_FOUND", `${resource} not found`);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, "CONFLICT", message);
  }
}

export class QuotaExceededError extends AppError {
  constructor(meter: string, limit: number, planId: string) {
    super(
      402,
      "QUOTA_EXCEEDED",
      `You have reached your ${planId} plan limit for ${meter} (${limit}). Upgrade to continue.`,
      { meter, limit, planId, upgradeRequired: true }
    );
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = "Rate limit exceeded. Please try again shortly.") {
    super(429, "RATE_LIMITED", message);
  }
}
