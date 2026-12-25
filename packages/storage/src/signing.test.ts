import { S3Client } from "@aws-sdk/client-s3";
import { beforeEach, describe, expect, test, vi } from "vitest";

/** These tests run the real AWS SDK (without network), because the signature details are what broke before. */

interface SentRequest {
  method: string;
  headers: Record<string, string>;
}

const sentRequests: SentRequest[] = [];

vi.mock("./constants", () => ({
  S3_ACCESS_KEY: "test-access-key",
  S3_SECRET_KEY: "test-secret-key",
  S3_REGION: "auto",
  S3_BUCKET_NAME: "test-bucket",
  S3_ENDPOINT_URL: "https://storage.invalid",
  S3_FORCE_PATH_STYLE: true,
}));

const getSignedHeaders = (request: SentRequest): string[] =>
  /SignedHeaders=(?<headers>[^,]+)/.exec(request.headers.authorization)?.groups?.headers.split(";") ?? [];

describe("request signing", () => {
  beforeEach(() => {
    sentRequests.length = 0;
    vi.restoreAllMocks();
  });

  test("the exact file size is part of a signed upload URL", async () => {
    const { getSignedUploadUrl } = await import("./service");
    const result = await getSignedUploadUrl("file.png", "env/public", 1234, 5000);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { searchParams, pathname } = new URL(result.data.signedUrl);
    expect(pathname).toBe("/test-bucket/env/public/file.png");
    expect(searchParams.get("X-Amz-SignedHeaders")).toBe("content-length;host");
    expect([...searchParams.keys()].filter((key) => key.toLowerCase().includes("checksum"))).toEqual([]);
  });

  test("a different size leads to a different signature", async () => {
    vi.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
    const { getSignedUploadUrl } = await import("./service");
    const urls = await Promise.all(
      [1234, 1235].map(async (size) => {
        const result = await getSignedUploadUrl("file.png", "env/public", size, 5000);
        return result.ok ? new URL(result.data.signedUrl).searchParams.get("X-Amz-Signature") : null;
      })
    );
    vi.useRealTimers();

    expect(urls[0]).toBeTruthy();
    expect(urls[0]).not.toBe(urls[1]);
  });

  test("every signed header is sent when a file is deleted", async () => {
    const { createS3ClientFromEnv } = await import("./client");
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    const client = createS3ClientFromEnv();
    expect(client.ok).toBe(true);
    if (!client.ok) return;
    expect(client.data).toBeInstanceOf(S3Client);

    client.data.config.requestHandler.handle = (request) => {
      sentRequests.push(request as unknown as SentRequest);
      return Promise.reject(new Error("no network in tests"));
    };
    await expect(
      client.data.send(new DeleteObjectCommand({ Bucket: "test-bucket", Key: "env/public/file.png" }))
    ).rejects.toThrow("no network in tests");

    const signedHeaders = getSignedHeaders(sentRequests[0]);
    expect(signedHeaders).toContain("x-amz-content-sha256");
    expect(Object.keys(sentRequests[0].headers)).toEqual(expect.arrayContaining(signedHeaders));
  });
});
