import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import { eq } from "drizzle-orm";
import type { AppContext } from "../context.js";
import { userSettings, users } from "../db/schema.js";
import { authenticateRequest } from "../middleware/auth.js";
import { NotFoundError } from "../lib/errors.js";
import { recordAudit } from "../services/audit/auditService.js";

async function loadFullSettings(ctx: AppContext, userId: string) {
  const [user] = await ctx.dbCtx.db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw new NotFoundError("User");

  let [settings] = await ctx.dbCtx.db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  if (!settings) {
    const [inserted] = await ctx.dbCtx.db
      .insert(userSettings)
      .values({ userId })
      .returning();
    settings = inserted;
  }

  const billingSummary = await ctx.billing.getSummary(ctx.dbCtx.db, userId);

  return {
    profile: {
      name: user.name,
      email: user.email,
      language: settings.language,
      timezone: settings.timezone,
      defaultPersonaId: settings.defaultPersonaId ?? "",
    },
    billing: billingSummary,
    memoryControls: {
      rememberNewConversations: settings.rememberNewConversations,
      proactiveFollowUps: settings.proactiveFollowUps,
      crossPersonaMemory: settings.crossPersonaMemory,
      disabledPersonaIds: settings.disabledPersonaIds,
    },
    voiceControls: {
      requireConsentCheck: settings.requireConsentCheck,
    },
    appearance: {
      mode: settings.appearanceMode as "light" | "dark" | "system",
      accentColor: settings.accentColor,
      bubbleStyle: settings.bubbleStyle as "soft" | "classic",
    },
    notifications: {
      proactiveMessages: settings.notifyProactiveMessages,
      memoryReminders: settings.notifyMemoryReminders,
      productUpdates: settings.notifyProductUpdates,
      emailSummaries: settings.notifyEmailSummaries,
    },
    privacy: {
      dataRetention: settings.dataRetention as "forever" | "1y" | "30d",
    },
  };
}

export function registerSettingsRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/api/v1/me/settings",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Settings"],
        summary: "Fetch complete user settings matching the Settings UI",
      },
    },
    async (req) => loadFullSettings(ctx, req.auth.userId)
  );

  server.patch(
    "/api/v1/me/settings/general",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Settings"],
        summary: "Update profile name, email, language, timezone, or default persona",
        body: z.object({
          name: z.string().trim().min(1).max(100).optional(),
          email: z.string().trim().email().optional(),
          language: z.string().min(1).max(60).optional(),
          timezone: z.string().min(1).max(80).optional(),
          defaultPersonaId: z.string().uuid().nullable().optional(),
        }),
      },
    },
    async (req) => {
      const { name, email, language, timezone, defaultPersonaId } = req.body;
      if (name !== undefined || email !== undefined) {
        await ctx.dbCtx.db
          .update(users)
          .set({
            ...(name !== undefined ? { name } : {}),
            ...(email !== undefined ? { email: email.toLowerCase() } : {}),
            updatedAt: new Date(),
          })
          .where(eq(users.id, req.auth.userId));
      }
      if (
        language !== undefined ||
        timezone !== undefined ||
        defaultPersonaId !== undefined
      ) {
        await ctx.dbCtx.db
          .update(userSettings)
          .set({
            ...(language !== undefined ? { language } : {}),
            ...(timezone !== undefined ? { timezone } : {}),
            ...(defaultPersonaId !== undefined ? { defaultPersonaId } : {}),
            updatedAt: new Date(),
          })
          .where(eq(userSettings.userId, req.auth.userId));
      }
      return loadFullSettings(ctx, req.auth.userId);
    }
  );

  server.patch(
    "/api/v1/me/settings/memory-controls",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Settings"],
        summary: "Update memory recording, proactive follow-up, cross-persona & disabled personas",
        body: z.object({
          rememberNewConversations: z.boolean().optional(),
          proactiveFollowUps: z.boolean().optional(),
          crossPersonaMemory: z.boolean().optional(),
          disabledPersonaIds: z.array(z.string().uuid()).optional(),
        }),
      },
    },
    async (req) => {
      await ctx.dbCtx.db
        .update(userSettings)
        .set({
          ...(req.body.rememberNewConversations !== undefined
            ? { rememberNewConversations: req.body.rememberNewConversations }
            : {}),
          ...(req.body.proactiveFollowUps !== undefined
            ? { proactiveFollowUps: req.body.proactiveFollowUps }
            : {}),
          ...(req.body.crossPersonaMemory !== undefined
            ? { crossPersonaMemory: req.body.crossPersonaMemory }
            : {}),
          ...(req.body.disabledPersonaIds !== undefined
            ? { disabledPersonaIds: req.body.disabledPersonaIds }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(userSettings.userId, req.auth.userId));

      await recordAudit(ctx.dbCtx.db, {
        userId: req.auth.userId,
        action: "settings.memory_controls_updated",
        resourceType: "user_settings",
        resourceId: req.auth.userId,
        metadata: req.body,
        ipAddress: req.ip,
      });

      return loadFullSettings(ctx, req.auth.userId);
    }
  );

  server.patch(
    "/api/v1/me/settings/voice-controls",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Settings"],
        summary: "Update requireConsentCheck setting (audited)",
        body: z.object({
          requireConsentCheck: z.boolean(),
        }),
      },
    },
    async (req) => {
      await ctx.dbCtx.db
        .update(userSettings)
        .set({
          requireConsentCheck: req.body.requireConsentCheck,
          updatedAt: new Date(),
        })
        .where(eq(userSettings.userId, req.auth.userId));

      await recordAudit(ctx.dbCtx.db, {
        userId: req.auth.userId,
        action: "settings.voice_consent_policy_changed",
        resourceType: "user_settings",
        resourceId: req.auth.userId,
        metadata: { requireConsentCheck: req.body.requireConsentCheck },
        ipAddress: req.ip,
      });

      return loadFullSettings(ctx, req.auth.userId);
    }
  );

  server.patch(
    "/api/v1/me/settings/appearance",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Settings"],
        summary: "Update theme mode, accent color, and bubble style",
        body: z.object({
          mode: z.enum(["light", "dark", "system"]).optional(),
          accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
          bubbleStyle: z.enum(["soft", "classic"]).optional(),
        }),
      },
    },
    async (req) => {
      await ctx.dbCtx.db
        .update(userSettings)
        .set({
          ...(req.body.mode !== undefined ? { appearanceMode: req.body.mode } : {}),
          ...(req.body.accentColor !== undefined ? { accentColor: req.body.accentColor } : {}),
          ...(req.body.bubbleStyle !== undefined ? { bubbleStyle: req.body.bubbleStyle } : {}),
          updatedAt: new Date(),
        })
        .where(eq(userSettings.userId, req.auth.userId));
      return loadFullSettings(ctx, req.auth.userId);
    }
  );

  server.patch(
    "/api/v1/me/settings/notifications",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Settings"],
        summary: "Update notification preferences",
        body: z.object({
          proactiveMessages: z.boolean().optional(),
          memoryReminders: z.boolean().optional(),
          productUpdates: z.boolean().optional(),
          emailSummaries: z.boolean().optional(),
        }),
      },
    },
    async (req) => {
      await ctx.dbCtx.db
        .update(userSettings)
        .set({
          ...(req.body.proactiveMessages !== undefined
            ? { notifyProactiveMessages: req.body.proactiveMessages }
            : {}),
          ...(req.body.memoryReminders !== undefined
            ? { notifyMemoryReminders: req.body.memoryReminders }
            : {}),
          ...(req.body.productUpdates !== undefined
            ? { notifyProductUpdates: req.body.productUpdates }
            : {}),
          ...(req.body.emailSummaries !== undefined
            ? { notifyEmailSummaries: req.body.emailSummaries }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(userSettings.userId, req.auth.userId));
      return loadFullSettings(ctx, req.auth.userId);
    }
  );

  server.patch(
    "/api/v1/me/settings/privacy",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Settings"],
        summary: "Update data retention policy",
        body: z.object({
          dataRetention: z.enum(["forever", "1y", "30d"]),
        }),
      },
    },
    async (req) => {
      await ctx.dbCtx.db
        .update(userSettings)
        .set({ dataRetention: req.body.dataRetention, updatedAt: new Date() })
        .where(eq(userSettings.userId, req.auth.userId));
      return loadFullSettings(ctx, req.auth.userId);
    }
  );

  server.post(
    "/api/v1/me/settings/sessions/revoke-others",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Settings"],
        summary: "Sign out of all other sessions",
      },
    },
    async (req) => {
      await ctx.auth.revokeOtherSessions(ctx.dbCtx.db, req.auth.userId);
      return { ok: true };
    }
  );

  server.post(
    "/api/v1/me/export",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Privacy"],
        summary: "Trigger asynchronous GDPR personal archive export",
      },
    },
    async (req) => ctx.lifecycle.createExportJob(ctx.dbCtx.db, req.auth.userId, req.ip)
  );

  server.get(
    "/api/v1/me/export/:jobId",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Privacy"],
        summary: "Get export job status and signed archive URL",
        params: z.object({ jobId: z.string().uuid() }),
      },
    },
    async (req) => {
      const job = await ctx.lifecycle.getExportJob(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.jobId
      );
      if (!job) throw new NotFoundError("Export job");
      return job;
    }
  );

  server.post(
    "/api/v1/me/delete-account",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Privacy"],
        summary: "Permanently purge user account and all private data/files/memories/clones",
        body: z.object({ confirmation: z.string() }),
      },
    },
    async (req, reply) => {
      await ctx.lifecycle.deleteAccount(
        ctx.dbCtx.db,
        req.auth.userId,
        req.body.confirmation,
        req.ip
      );
      reply.clearCookie("echo_refresh", { path: "/api/v1/auth" });
      return { deleted: true };
    }
  );
}
