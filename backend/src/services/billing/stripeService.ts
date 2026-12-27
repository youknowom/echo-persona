import Stripe from "stripe";
import { and, desc, eq } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import { invoices, subscriptions, users } from "../../db/schema.js";
import { PLANS, type PlanId } from "../../config/plans.js";
import type { EnvConfig } from "../../config/env.js";
import { ValidationError } from "../../lib/errors.js";
import { MeteringService, formatRenewalDate } from "./meteringService.js";
import { recordAudit } from "../audit/auditService.js";

export class BillingService {
  private readonly stripe: Stripe | null;

  constructor(
    private readonly env: EnvConfig,
    private readonly metering: MeteringService
  ) {
    this.stripe =
      env.BILLING_MODE === "stripe" && env.STRIPE_SECRET_KEY
        ? new Stripe(env.STRIPE_SECRET_KEY)
        : null;
  }

  async getSummary(db: AppDatabase, userId: string) {
    const snap = await this.metering.getUsageSnapshot(db, userId);
    const plan = PLANS[snap.planId];
    const invRows = await db
      .select()
      .from(invoices)
      .where(eq(invoices.userId, userId))
      .orderBy(desc(invoices.invoiceDate))
      .limit(20);

    return {
      planName: plan.displayName,
      planId: snap.planId,
      priceLabel: plan.priceLabel,
      renewalDate: formatRenewalDate(snap.subscription.currentPeriodEnd),
      cardBrand: snap.subscription.cardBrand ?? (snap.planId === "pro" ? "Visa" : "None"),
      cardLast4: snap.subscription.cardLast4 ?? (snap.planId === "pro" ? "4242" : "----"),
      cardExpiry: snap.subscription.cardExpiry ?? (snap.planId === "pro" ? "09/29" : "--/--"),
      subscriptionCancelled: snap.subscription.cancelAtPeriodEnd,
      status: snap.subscription.status,
      metrics: snap.meters,
      invoices: invRows.map((i) => ({
        id: i.id,
        date: formatRenewalDate(i.invoiceDate),
        amount: i.amountLabel,
        status: i.status as "Paid" | "Failed",
      })),
    };
  }

  async createCheckout(
    db: AppDatabase,
    userId: string,
    targetPlan: PlanId,
    ipAddress?: string
  ): Promise<{ mode: "mock" | "stripe"; url?: string; planId: PlanId }> {
    const sub = await this.metering.ensureSubscription(db, userId);

    if (this.env.BILLING_MODE === "stripe" && this.stripe && targetPlan === "pro") {
      const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      const session = await this.stripe.checkout.sessions.create({
        mode: "subscription",
        customer_email: user?.email,
        line_items: [{ price: this.env.STRIPE_PRO_PRICE_ID, quantity: 1 }],
        metadata: { userId, planId: targetPlan },
        success_url: `${this.env.FRONTEND_ORIGIN}?billing=success`,
        cancel_url: `${this.env.FRONTEND_ORIGIN}?billing=canceled`,
      });
      await recordAudit(db, {
        userId,
        action: "billing.checkout_created",
        resourceType: "subscription",
        resourceId: sub.id,
        metadata: { targetPlan, stripeSessionId: session.id },
        ipAddress,
      });
      return { mode: "stripe", url: session.url ?? undefined, planId: targetPlan };
    }

    // Mock mode: apply upgrade/downgrade directly and generate invoice for Pro
    const nextEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await db
      .update(subscriptions)
      .set({
        planId: targetPlan,
        status: "active",
        cancelAtPeriodEnd: false,
        currentPeriodEnd: nextEnd,
        cardBrand: targetPlan === "pro" ? "Visa" : sub.cardBrand,
        cardLast4: targetPlan === "pro" ? "4242" : sub.cardLast4,
        cardExpiry: targetPlan === "pro" ? "09/29" : sub.cardExpiry,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, sub.id));

    if (targetPlan === "pro") {
      await db.insert(invoices).values({
        userId,
        subscriptionId: sub.id,
        stripeInvoiceId: `mock_inv_${Date.now()}`,
        amountCents: PLANS.pro.priceCents,
        amountLabel: "$18.00",
        status: "Paid",
      });
    }

    await recordAudit(db, {
      userId,
      action: "billing.plan_changed",
      resourceType: "subscription",
      resourceId: sub.id,
      metadata: { targetPlan, mode: "mock" },
      ipAddress,
    });

    return { mode: "mock", planId: targetPlan };
  }

  async createPortalSession(db: AppDatabase, userId: string): Promise<{ url: string }> {
    const sub = await this.metering.ensureSubscription(db, userId);
    if (this.env.BILLING_MODE === "stripe" && this.stripe && sub.stripeCustomerId) {
      const session = await this.stripe.billingPortal.sessions.create({
        customer: sub.stripeCustomerId,
        return_url: `${this.env.FRONTEND_ORIGIN}?billing=portal`,
      });
      return { url: session.url };
    }
    return { url: `${this.env.FRONTEND_ORIGIN}?billing=mock_portal` };
  }

  async cancelSubscription(db: AppDatabase, userId: string, ipAddress?: string) {
    const sub = await this.metering.ensureSubscription(db, userId);
    await db
      .update(subscriptions)
      .set({ cancelAtPeriodEnd: true, updatedAt: new Date() })
      .where(eq(subscriptions.id, sub.id));

    await recordAudit(db, {
      userId,
      action: "billing.subscription_canceled",
      resourceType: "subscription",
      resourceId: sub.id,
      metadata: { planId: sub.planId },
      ipAddress,
    });
    return this.getSummary(db, userId);
  }

  async handleWebhook(
    db: AppDatabase,
    rawBody: string | Buffer,
    signatureHeader: string | undefined
  ): Promise<{ received: true; eventType: string }> {
    let eventType: string;
    let payloadData: Record<string, unknown>;

    if (this.env.BILLING_MODE === "stripe" && this.stripe) {
      if (!signatureHeader || !this.env.STRIPE_WEBHOOK_SECRET) {
        throw new ValidationError("Missing Stripe signature or webhook secret");
      }
      const event = this.stripe.webhooks.constructEvent(
        rawBody,
        signatureHeader,
        this.env.STRIPE_WEBHOOK_SECRET
      );
      eventType = event.type;
      payloadData = event.data.object as unknown as Record<string, unknown>;
    } else {
      // Mock webhook verification: if signature header provided, require mock secret or valid JSON
      if (
        this.env.STRIPE_WEBHOOK_SECRET &&
        signatureHeader &&
        signatureHeader !== `mock_sig=${this.env.STRIPE_WEBHOOK_SECRET}`
      ) {
        throw new ValidationError("Invalid mock Stripe webhook signature");
      }
      const parsed = JSON.parse(rawBody.toString("utf8")) as {
        type?: string;
        data?: { object?: Record<string, unknown> };
      };
      eventType = parsed.type ?? "unknown";
      payloadData = parsed.data?.object ?? {};
    }

    const metadata = (payloadData.metadata as Record<string, string> | undefined) ?? {};
    const userId = metadata.userId;

    if (userId && (eventType === "checkout.session.completed" || eventType === "invoice.paid")) {
      const sub = await this.metering.ensureSubscription(db, userId);
      const nextEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await db
        .update(subscriptions)
        .set({
          planId: (metadata.planId as PlanId) ?? "pro",
          status: "active",
          cancelAtPeriodEnd: false,
          stripeCustomerId: (payloadData.customer as string) ?? sub.stripeCustomerId,
          stripeSubscriptionId:
            (payloadData.subscription as string) ?? sub.stripeSubscriptionId,
          currentPeriodEnd: nextEnd,
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.userId, userId));

      const extInvoiceId = (payloadData.id as string) ?? `wh_inv_${Date.now()}`;
      const existingInv = await db
        .select()
        .from(invoices)
        .where(and(eq(invoices.userId, userId), eq(invoices.stripeInvoiceId, extInvoiceId)))
        .limit(1);
      if (!existingInv[0]) {
        await db.insert(invoices).values({
          userId,
          subscriptionId: sub.id,
          stripeInvoiceId: extInvoiceId,
          amountCents: Number(payloadData.amount_paid ?? 1800),
          amountLabel: "$18.00",
          status: "Paid",
        });
      }

      await recordAudit(db, {
        userId,
        action: `billing.webhook.${eventType}`,
        resourceType: "subscription",
        resourceId: sub.id,
        metadata: { eventType },
      });
    } else if (userId && eventType === "invoice.payment_failed") {
      const sub = await this.metering.ensureSubscription(db, userId);
      await db
        .update(subscriptions)
        .set({ status: "past_due", updatedAt: new Date() })
        .where(eq(subscriptions.userId, userId));
      await db.insert(invoices).values({
        userId,
        subscriptionId: sub.id,
        stripeInvoiceId: (payloadData.id as string) ?? `wh_fail_${Date.now()}`,
        amountCents: Number(payloadData.amount_due ?? 1800),
        amountLabel: "$18.00",
        status: "Failed",
      });
    } else if (userId && eventType === "customer.subscription.deleted") {
      await db
        .update(subscriptions)
        .set({
          planId: "free",
          status: "canceled",
          cancelAtPeriodEnd: true,
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.userId, userId));
    }

    return { received: true, eventType };
  }

  async getInvoiceDownload(db: AppDatabase, userId: string, invoiceId: string) {
    const [inv] = await db
      .select()
      .from(invoices)
      .where(and(eq(invoices.id, invoiceId), eq(invoices.userId, userId)))
      .limit(1);
    return inv ?? null;
  }
}
