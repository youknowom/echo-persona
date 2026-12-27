import type { FastifyReply, FastifyRequest } from "fastify";
import { UnauthorizedError } from "../lib/errors.js";

export interface AuthPrincipal {
  userId: string;
  email: string;
}

declare module "fastify" {
  interface FastifyRequest {
    auth: AuthPrincipal;
  }
}

export async function authenticateRequest(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  try {
    const payload = await request.jwtVerify<{ sub?: string; email?: string; type?: string }>();
    if (!payload?.sub || payload.type !== "access") {
      throw new UnauthorizedError("Invalid access token");
    }
    request.auth = {
      userId: payload.sub,
      email: payload.email ?? "",
    };
  } catch (err) {
    if (err instanceof UnauthorizedError) throw err;
    throw new UnauthorizedError("Authentication required");
  }
}
