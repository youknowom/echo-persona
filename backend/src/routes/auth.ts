import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { eq } from "drizzle-orm";
import type { AppContext } from "../context.js";
import { users } from "../db/schema.js";
import { authenticateRequest } from "../middleware/auth.js";
import { UnauthorizedError } from "../lib/errors.js";

const REFRESH_COOKIE = "echo_refresh";

export function registerAuthRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  const setRefreshCookie = (
    reply: import("fastify").FastifyReply,
    token: string
  ) => {
    reply.setCookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: ctx.env.COOKIE_SECURE,
      path: "/api/v1/auth",
      maxAge: ctx.env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60,
    });
  };

  server.post(
    "/api/v1/auth/register",
    {
      config: { rateLimit: { max: 15, timeWindow: "1 minute" } },
      schema: {
        tags: ["Auth"],
        summary: "Register new account",
        body: z.object({
          name: z.string().trim().min(1).max(100),
          email: z.string().trim().email(),
          password: z.string().min(8).max(128),
        }),
      },
    },
    async (req, reply) => {
      const result = await ctx.auth.register(ctx.dbCtx.db, app.jwt, {
        name: req.body.name,
        email: req.body.email,
        password: req.body.password,
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      });

      setRefreshCookie(reply, result.tokens.refreshToken);
      return reply.status(201).send({
        user: result.user,
        accessToken: result.tokens.accessToken,
        expiresIn: result.tokens.expiresIn,
        ...(result.verificationToken
          ? { verificationToken: result.verificationToken }
          : {}),
      });
    }
  );

  server.post(
    "/api/v1/auth/login",
    {
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
      schema: {
        tags: ["Auth"],
        summary: "Email and password login",
        body: z.object({
          email: z.string().trim().email(),
          password: z.string().min(1),
        }),
      },
    },
    async (req, reply) => {
      const result = await ctx.auth.login(ctx.dbCtx.db, app.jwt, {
        email: req.body.email,
        password: req.body.password,
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      });

      setRefreshCookie(reply, result.tokens.refreshToken);
      return {
        user: result.user,
        accessToken: result.tokens.accessToken,
        expiresIn: result.tokens.expiresIn,
      };
    }
  );

  server.get(
    "/api/v1/auth/google",
    {
      schema: {
        tags: ["Auth"],
        summary: "Initiate Google OAuth flow",
      },
    },
    async () => {
      if (ctx.env.GOOGLE_CLIENT_ID) {
        const params = new URLSearchParams({
          client_id: ctx.env.GOOGLE_CLIENT_ID,
          redirect_uri: ctx.env.GOOGLE_REDIRECT_URI,
          response_type: "code",
          scope: "openid email profile",
        });
        return {
          mode: "google",
          authorizationUrl: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
        };
      }
      return {
        mode: "mock",
        authorizationUrl: `/api/v1/auth/google/callback?mockEmail=om@echopersona.app&mockName=Om`,
      };
    }
  );

  server.post(
    "/api/v1/auth/google/callback",
    {
      config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
      schema: {
        tags: ["Auth"],
        summary: "Exchange Google OAuth code for Echo Persona session",
        body: z.object({
          code: z.string().optional(),
          mockProfile: z
            .object({
              sub: z.string().min(1),
              email: z.string().email(),
              name: z.string().min(1),
            })
            .optional(),
        }),
      },
    },
    async (req, reply) => {
      const result = await ctx.auth.googleOAuth(ctx.dbCtx.db, app.jwt, {
        code: req.body.code,
        mockProfile: req.body.mockProfile,
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      });
      setRefreshCookie(reply, result.tokens.refreshToken);
      return {
        user: result.user,
        accessToken: result.tokens.accessToken,
        expiresIn: result.tokens.expiresIn,
      };
    }
  );

  server.post(
    "/api/v1/auth/refresh",
    {
      config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
      schema: {
        tags: ["Auth"],
        summary: "Rotate refresh token cookie and issue new access JWT",
      },
    },
    async (req, reply) => {
      const rawCookie = req.cookies?.[REFRESH_COOKIE];
      const result = await ctx.auth.refresh(ctx.dbCtx.db, app.jwt, rawCookie, {
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      });
      setRefreshCookie(reply, result.tokens.refreshToken);
      return {
        user: result.user,
        accessToken: result.tokens.accessToken,
        expiresIn: result.tokens.expiresIn,
      };
    }
  );

  server.post(
    "/api/v1/auth/logout",
    {
      schema: {
        tags: ["Auth"],
        summary: "Revoke current refresh session and clear cookie",
      },
    },
    async (req, reply) => {
      const rawCookie = req.cookies?.[REFRESH_COOKIE];
      await ctx.auth.logout(ctx.dbCtx.db, rawCookie);
      reply.clearCookie(REFRESH_COOKIE, { path: "/api/v1/auth" });
      return { ok: true };
    }
  );

  server.post(
    "/api/v1/auth/verify-email",
    {
      schema: {
        tags: ["Auth"],
        summary: "Verify email address using token",
        body: z.object({ token: z.string().min(10) }),
      },
    },
    async (req) => {
      await ctx.auth.verifyEmail(ctx.dbCtx.db, req.body.token);
      return { verified: true };
    }
  );

  server.post(
    "/api/v1/auth/forgot-password",
    {
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
      schema: {
        tags: ["Auth"],
        summary: "Request password reset token",
        body: z.object({ email: z.string().trim().email() }),
      },
    },
    async (req) => ctx.auth.forgotPassword(ctx.dbCtx.db, req.body.email)
  );

  server.post(
    "/api/v1/auth/reset-password",
    {
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
      schema: {
        tags: ["Auth"],
        summary: "Reset password with token and revoke active sessions",
        body: z.object({
          token: z.string().min(10),
          newPassword: z.string().min(8).max(128),
        }),
      },
    },
    async (req) => {
      await ctx.auth.resetPassword(ctx.dbCtx.db, req.body.token, req.body.newPassword);
      return { reset: true };
    }
  );

  server.get(
    "/api/v1/me",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Auth"],
        summary: "Get current authenticated user profile",
      },
    },
    async (req) => {
      const [user] = await ctx.dbCtx.db
        .select()
        .from(users)
        .where(eq(users.id, req.auth.userId))
        .limit(1);
      if (!user) throw new UnauthorizedError("Account not found");
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: Boolean(user.emailVerifiedAt),
        createdAt: user.createdAt.toISOString(),
      };
    }
  );
}
