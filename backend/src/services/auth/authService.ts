import crypto from "node:crypto";
import { hash as argonHash, verify as argonVerify } from "@node-rs/argon2";
import { and, eq, isNull } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import {
  emailTokens,
  oauthAccounts,
  sessions,
  userSettings,
  users,
} from "../../db/schema.js";
import type { EnvConfig } from "../../config/env.js";
import { ConflictError, UnauthorizedError, ValidationError } from "../../lib/errors.js";
import { MeteringService } from "../billing/meteringService.js";
import { recordAudit } from "../audit/auditService.js";

export interface JwtSigner {
  sign(payload: { sub: string; email: string; type: "access" }, opts?: { expiresIn?: number | string }): string;
}

export function sha256Hex(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export class AuthService {
  constructor(
    private readonly env: EnvConfig,
    private readonly metering: MeteringService
  ) {}

  private async issueSessionTokens(
    db: AppDatabase,
    jwt: JwtSigner,
    user: { id: string; email: string },
    meta?: { userAgent?: string; ipAddress?: string }
  ) {
    const rawRefresh = crypto.randomBytes(48).toString("base64url");
    const refreshHash = sha256Hex(rawRefresh);
    const expiresAt = new Date(
      Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000
    );

    const [session] = await db
      .insert(sessions)
      .values({
        userId: user.id,
        refreshTokenHash: refreshHash,
        userAgent: meta?.userAgent ?? null,
        ipAddress: meta?.ipAddress ?? null,
        expiresAt,
      })
      .returning();

    const accessToken = jwt.sign(
      { sub: user.id, email: user.email, type: "access" },
      { expiresIn: this.env.ACCESS_TOKEN_TTL_SECONDS }
    );

    return {
      sessionId: session.id,
      accessToken,
      refreshToken: rawRefresh,
      expiresIn: this.env.ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  async register(
    db: AppDatabase,
    jwt: JwtSigner,
    input: {
      name: string;
      email: string;
      password: string;
      userAgent?: string;
      ipAddress?: string;
    }
  ) {
    const email = input.email.trim().toLowerCase();
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing[0]) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await argonHash(input.password);
    const verifyRaw = crypto.randomBytes(32).toString("hex");

    const user = await db.transaction(async (tx) => {
      const txDb = tx as unknown as AppDatabase;
      const [created] = await txDb
        .insert(users)
        .values({
          name: input.name.trim(),
          email,
          passwordHash,
        })
        .returning();

      await txDb.insert(userSettings).values({
        userId: created.id,
      });

      await txDb.insert(emailTokens).values({
        userId: created.id,
        kind: "verify_email",
        tokenHash: sha256Hex(verifyRaw),
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      });

      return created;
    });

    await this.metering.ensureSubscription(db, user.id);
    const tokens = await this.issueSessionTokens(db, jwt, user, {
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });

    await recordAudit(db, {
      userId: user.id,
      action: "auth.registered",
      resourceType: "user",
      resourceId: user.id,
      ipAddress: input.ipAddress,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: Boolean(user.emailVerifiedAt),
      },
      tokens,
      // Returned in test/dev only to exercise verify-email without SMTP setup
      ...(this.env.NODE_ENV !== "production" ? { verificationToken: verifyRaw } : {}),
    };
  }

  async login(
    db: AppDatabase,
    jwt: JwtSigner,
    input: {
      email: string;
      password: string;
      userAgent?: string;
      ipAddress?: string;
    }
  ) {
    const email = input.email.trim().toLowerCase();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !user.passwordHash) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const valid = await argonVerify(user.passwordHash, input.password);
    if (!valid) {
      throw new UnauthorizedError("Invalid email or password");
    }

    const tokens = await this.issueSessionTokens(db, jwt, user, {
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });

    await recordAudit(db, {
      userId: user.id,
      action: "auth.logged_in",
      resourceType: "session",
      resourceId: tokens.sessionId,
      ipAddress: input.ipAddress,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: Boolean(user.emailVerifiedAt),
      },
      tokens,
    };
  }

  async googleOAuth(
    db: AppDatabase,
    jwt: JwtSigner,
    input: {
      code?: string;
      mockProfile?: { sub: string; email: string; name: string };
      userAgent?: string;
      ipAddress?: string;
    }
  ) {
    let profile: { sub: string; email: string; name: string };

    if (this.env.GOOGLE_CLIENT_ID && this.env.GOOGLE_CLIENT_SECRET && input.code) {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code: input.code,
          client_id: this.env.GOOGLE_CLIENT_ID,
          client_secret: this.env.GOOGLE_CLIENT_SECRET,
          redirect_uri: this.env.GOOGLE_REDIRECT_URI,
          grant_type: "authorization_code",
        }),
      });
      if (!tokenRes.ok) {
        throw new UnauthorizedError("Google OAuth token exchange failed");
      }
      const tokenJson = (await tokenRes.json()) as { access_token?: string };
      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (!userInfoRes.ok) {
        throw new UnauthorizedError("Failed to fetch Google user profile");
      }
      const userInfo = (await userInfoRes.json()) as {
        id: string;
        email: string;
        name: string;
      };
      profile = { sub: userInfo.id, email: userInfo.email, name: userInfo.name };
    } else if (this.env.NODE_ENV !== "production" && input.mockProfile) {
      profile = input.mockProfile;
    } else {
      throw new ValidationError("Google OAuth is not configured or code missing");
    }

    const email = profile.email.toLowerCase();
    const [existingLink] = await db
      .select()
      .from(oauthAccounts)
      .where(
        and(
          eq(oauthAccounts.provider, "google"),
          eq(oauthAccounts.providerAccountId, profile.sub)
        )
      )
      .limit(1);

    let userId = existingLink?.userId;
    if (!userId) {
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

      if (existingUser) {
        userId = existingUser.id;
      } else {
        const created = await db.transaction(async (tx) => {
          const txDb = tx as unknown as AppDatabase;
          const [u] = await txDb
            .insert(users)
            .values({
              name: profile.name,
              email,
              emailVerifiedAt: new Date(),
            })
            .returning();
          await txDb.insert(userSettings).values({ userId: u.id });
          return u;
        });
        userId = created.id;
        await this.metering.ensureSubscription(db, userId);
      }

      await db.insert(oauthAccounts).values({
        userId,
        provider: "google",
        providerAccountId: profile.sub,
        email,
      });
    }

    const [user] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    const tokens = await this.issueSessionTokens(db, jwt, user, {
      userAgent: input.userAgent,
      ipAddress: input.ipAddress,
    });

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: true,
      },
      tokens,
    };
  }

  async refresh(
    db: AppDatabase,
    jwt: JwtSigner,
    rawRefreshToken: string | undefined,
    meta?: { userAgent?: string; ipAddress?: string }
  ) {
    if (!rawRefreshToken) {
      throw new UnauthorizedError("Missing refresh token");
    }
    const tokenHash = sha256Hex(rawRefreshToken);
    const [existing] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.refreshTokenHash, tokenHash))
      .limit(1);

    if (!existing) {
      throw new UnauthorizedError("Invalid refresh session");
    }

    // Refresh token reuse detection -> revoke all sessions for owner
    if (existing.revokedAt) {
      await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.userId, existing.userId));
      throw new UnauthorizedError("Refresh token already used; session revoked");
    }

    if (existing.expiresAt.getTime() < Date.now()) {
      await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.id, existing.id));
      throw new UnauthorizedError("Refresh token expired");
    }

    // Mark current session revoked and issue fresh rotated token
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(eq(sessions.id, existing.id));

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, existing.userId))
      .limit(1);

    if (!user) {
      throw new UnauthorizedError("User account not found");
    }

    const tokens = await this.issueSessionTokens(db, jwt, user, meta);
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: Boolean(user.emailVerifiedAt),
      },
      tokens,
    };
  }

  async logout(db: AppDatabase, rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    const tokenHash = sha256Hex(rawRefreshToken);
    await db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.refreshTokenHash, tokenHash), isNull(sessions.revokedAt)));
  }

  async revokeOtherSessions(db: AppDatabase, userId: string, keepSessionId?: string) {
    const all = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));

    for (const s of all) {
      if (keepSessionId && s.id === keepSessionId) continue;
      await db
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.id, s.id));
    }
  }

  async verifyEmail(db: AppDatabase, rawToken: string): Promise<void> {
    const tokenHash = sha256Hex(rawToken);
    const [row] = await db
      .select()
      .from(emailTokens)
      .where(and(eq(emailTokens.tokenHash, tokenHash), eq(emailTokens.kind, "verify_email")))
      .limit(1);

    if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
      throw new ValidationError("Invalid or expired verification token");
    }

    await db.transaction(async (tx) => {
      const txDb = tx as unknown as AppDatabase;
      await txDb
        .update(users)
        .set({ emailVerifiedAt: new Date(), updatedAt: new Date() })
        .where(eq(users.id, row.userId));
      await txDb
        .update(emailTokens)
        .set({ usedAt: new Date() })
        .where(eq(emailTokens.id, row.id));
    });
  }

  async forgotPassword(db: AppDatabase, emailInput: string) {
    const email = emailInput.trim().toLowerCase();
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) {
      return { sent: true };
    }

    const rawReset = crypto.randomBytes(32).toString("hex");
    await db.insert(emailTokens).values({
      userId: user.id,
      kind: "reset_password",
      tokenHash: sha256Hex(rawReset),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    return {
      sent: true,
      ...(this.env.NODE_ENV !== "production" ? { resetToken: rawReset } : {}),
    };
  }

  async resetPassword(db: AppDatabase, rawToken: string, newPassword: string): Promise<void> {
    const tokenHash = sha256Hex(rawToken);
    const [row] = await db
      .select()
      .from(emailTokens)
      .where(and(eq(emailTokens.tokenHash, tokenHash), eq(emailTokens.kind, "reset_password")))
      .limit(1);

    if (!row || row.usedAt || row.expiresAt.getTime() < Date.now()) {
      throw new ValidationError("Invalid or expired password reset token");
    }

    const passwordHash = await argonHash(newPassword);
    await db.transaction(async (tx) => {
      const txDb = tx as unknown as AppDatabase;
      await txDb
        .update(users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(users.id, row.userId));
      await txDb
        .update(emailTokens)
        .set({ usedAt: new Date() })
        .where(eq(emailTokens.id, row.id));
      await txDb
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(eq(sessions.userId, row.userId));
    });
  }
}
