import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { z } from "zod";
import type { AppContext } from "../context.js";
import { authenticateRequest } from "../middleware/auth.js";
import { NotFoundError } from "../lib/errors.js";

export function registerBillingRoutes(app: FastifyInstance, ctx: AppContext) {
  const server = app.withTypeProvider<ZodTypeProvider>();

  server.get(
    "/api/v1/billing/summary",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Billing & Usage"],
        summary: "Get current plan, usage bars (with amber/red thresholds), card, and invoices",
      },
    },
    async (req) => ctx.billing.getSummary(ctx.dbCtx.db, req.auth.userId)
  );

  server.post(
    "/api/v1/billing/checkout",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Billing & Usage"],
        summary: "Create Stripe checkout or apply plan change in mock mode",
        body: z.object({
          planId: z.enum(["free", "pro"]),
        }),
      },
    },
    async (req) =>
      ctx.billing.createCheckout(ctx.dbCtx.db, req.auth.userId, req.body.planId, req.ip)
  );

  server.post(
    "/api/v1/billing/portal",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Billing & Usage"],
        summary: "Create Stripe customer billing portal URL",
      },
    },
    async (req) => ctx.billing.createPortalSession(ctx.dbCtx.db, req.auth.userId)
  );

  server.post(
    "/api/v1/billing/cancel",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Billing & Usage"],
        summary: "Cancel subscription at period end",
      },
    },
    async (req) => ctx.billing.cancelSubscription(ctx.dbCtx.db, req.auth.userId, req.ip)
  );

  server.get(
    "/api/v1/billing/invoices/:invoiceId/download",
    {
      preHandler: [authenticateRequest],
      schema: {
        tags: ["Billing & Usage"],
        summary: "Download invoice receipt",
        params: z.object({ invoiceId: z.string().uuid() }),
      },
    },
    async (req) => {
      const inv = await ctx.billing.getInvoiceDownload(
        ctx.dbCtx.db,
        req.auth.userId,
        req.params.invoiceId
      );
      if (!inv) throw new NotFoundError("Invoice");
      return {
        invoiceId: inv.id,
        date: inv.invoiceDate.toISOString(),
        amount: inv.amountLabel,
        status: inv.status,
        currency: "USD",
      };
    }
  );

  // Webhook uses raw JSON body parser in isolated scope so Stripe signature check sees exact payload
  app.register(async (whApp) => {
    whApp.removeContentTypeParser("application/json");
    whApp.addContentTypeParser(
      "application/json",
      { parseAs: "buffer" },
      (_req, body, done) => {
        done(null, body);
      }
    );

    whApp.post("/api/v1/billing/webhook", async (req, reply) => {
      const sig = req.headers["stripe-signature"] as string | undefined;
      const rawBody = req.body as Buffer;
      const res = await ctx.billing.handleWebhook(ctx.dbCtx.db, rawBody, sig);
      return reply.status(200).send(res);
    });
  });
}
