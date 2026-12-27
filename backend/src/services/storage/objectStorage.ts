import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
  HeadBucketCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { EnvConfig } from "../../config/env.js";

export interface ObjectStorage {
  putObject(params: {
    key: string;
    body: Buffer;
    contentType: string;
  }): Promise<void>;
  getObject(key: string): Promise<Buffer | null>;
  deleteObject(key: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
  getSignedUploadUrl(params: {
    key: string;
    contentType: string;
    expiresInSeconds?: number;
  }): Promise<string>;
  getSignedDownloadUrl(params: {
    key: string;
    expiresInSeconds?: number;
  }): Promise<string>;
  verifyLocalToken?: (token: string, key: string, mode: "up" | "down") => boolean;
  ping(): Promise<boolean>;
}

export class S3ObjectStorage implements ObjectStorage {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(env: Pick<EnvConfig, "S3_ENDPOINT" | "S3_REGION" | "S3_BUCKET" | "S3_ACCESS_KEY" | "S3_SECRET_KEY" | "S3_FORCE_PATH_STYLE">) {
    this.bucket = env.S3_BUCKET;
    this.client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY,
        secretAccessKey: env.S3_SECRET_KEY,
      },
    });
  }

  async putObject(params: { key: string; body: Buffer; contentType: string }): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: params.key,
        Body: params.body,
        ContentType: params.contentType,
      })
    );
  }

  async getObject(key: string): Promise<Buffer | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key })
      );
      if (!res.Body) return null;
      const chunks: Uint8Array[] = [];
      for await (const chunk of res.Body as AsyncIterable<Uint8Array>) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    } catch {
      return null;
    }
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  async deletePrefix(prefix: string): Promise<void> {
    const listed = await this.client.send(
      new ListObjectsV2Command({ Bucket: this.bucket, Prefix: prefix })
    );
    const items = listed.Contents ?? [];
    await Promise.all(
      items
        .map((item) => item.Key)
        .filter((k): k is string => Boolean(k))
        .map((key) => this.deleteObject(key))
    );
  }

  async getSignedUploadUrl(params: {
    key: string;
    contentType: string;
    expiresInSeconds?: number;
  }): Promise<string> {
    const cmd = new PutObjectCommand({
      Bucket: this.bucket,
      Key: params.key,
      ContentType: params.contentType,
    });
    return getSignedUrl(this.client, cmd, { expiresIn: params.expiresInSeconds ?? 300 });
  }

  async getSignedDownloadUrl(params: {
    key: string;
    expiresInSeconds?: number;
  }): Promise<string> {
    const cmd = new GetObjectCommand({ Bucket: this.bucket, Key: params.key });
    return getSignedUrl(this.client, cmd, { expiresIn: params.expiresInSeconds ?? 900 });
  }

  async ping(): Promise<boolean> {
    await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    return true;
  }
}

export class LocalObjectStorage implements ObjectStorage {
  private readonly memoryFallback = new Map<string, Buffer>();
  private readonly dir: string | null;
  private readonly signingSecret: string;

  constructor(options: { dir?: string; inMemory?: boolean; signingSecret: string }) {
    this.signingSecret = options.signingSecret;
    if (options.inMemory) {
      this.dir = null;
    } else {
      this.dir = path.resolve(options.dir ?? "./.local-storage");
      fs.mkdirSync(this.dir, { recursive: true });
    }
  }

  private resolveSafePath(key: string): string {
    const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
    if (normalized.includes("..")) {
      throw new Error("Invalid storage key");
    }
    if (!this.dir) return normalized;
    const full = path.resolve(this.dir, normalized);
    if (!full.startsWith(this.dir)) {
      throw new Error("Storage key traversal blocked");
    }
    return full;
  }

  async putObject(params: { key: string; body: Buffer; contentType: string }): Promise<void> {
    const target = this.resolveSafePath(params.key);
    if (!this.dir) {
      this.memoryFallback.set(target, Buffer.from(params.body));
      return;
    }
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, params.body);
  }

  async getObject(key: string): Promise<Buffer | null> {
    const target = this.resolveSafePath(key);
    if (!this.dir) {
      return this.memoryFallback.get(target) ?? null;
    }
    if (!fs.existsSync(target)) return null;
    return fs.readFileSync(target);
  }

  async deleteObject(key: string): Promise<void> {
    const target = this.resolveSafePath(key);
    if (!this.dir) {
      this.memoryFallback.delete(target);
      return;
    }
    if (fs.existsSync(target)) {
      fs.unlinkSync(target);
    }
  }

  async deletePrefix(prefix: string): Promise<void> {
    const clean = prefix.replace(/\\/g, "/").replace(/^\/+/, "");
    if (!this.dir) {
      for (const k of [...this.memoryFallback.keys()]) {
        if (k.startsWith(clean)) this.memoryFallback.delete(k);
      }
      return;
    }
    const targetDir = this.resolveSafePath(clean);
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
  }

  private sign(key: string, mode: "up" | "down", exp: number): string {
    return crypto
      .createHmac("sha256", this.signingSecret)
      .update(`${mode}:${key}:${exp}`)
      .digest("hex");
  }

  public verifyLocalToken(token: string, key: string, mode: "up" | "down"): boolean {
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const exp = Number(parts[0]);
    const sig = parts[1];
    if (!Number.isFinite(exp) || Date.now() > exp) return false;
    const expected = this.sign(key, mode, exp);
    if (sig.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  }

  async getSignedUploadUrl(params: {
    key: string;
    contentType: string;
    expiresInSeconds?: number;
  }): Promise<string> {
    const exp = Date.now() + (params.expiresInSeconds ?? 300) * 1000;
    const token = `${exp}.${this.sign(params.key, "up", exp)}`;
    return `/api/v1/storage/signed?mode=up&key=${encodeURIComponent(params.key)}&token=${encodeURIComponent(token)}`;
  }

  async getSignedDownloadUrl(params: {
    key: string;
    expiresInSeconds?: number;
  }): Promise<string> {
    const exp = Date.now() + (params.expiresInSeconds ?? 900) * 1000;
    const token = `${exp}.${this.sign(params.key, "down", exp)}`;
    return `/api/v1/storage/signed?mode=down&key=${encodeURIComponent(params.key)}&token=${encodeURIComponent(token)}`;
  }

  async ping(): Promise<boolean> {
    return true;
  }
}

export function createObjectStorage(
  env: EnvConfig,
  options?: { inMemory?: boolean }
): ObjectStorage {
  if (env.STORAGE_MODE === "local" || options?.inMemory) {
    return new LocalObjectStorage({
      dir: env.LOCAL_STORAGE_DIR,
      inMemory: options?.inMemory ?? env.NODE_ENV === "test",
      signingSecret: env.JWT_ACCESS_SECRET,
    });
  }
  return new S3ObjectStorage(env);
}
