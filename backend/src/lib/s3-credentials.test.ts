import { createServer } from "node:http";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllEnvs());

it("uses IMDSv2 role credentials for signed S3 requests and presigned URLs without static keys", async () => {
  for (const name of [
    "AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "AWS_SESSION_TOKEN", "AWS_PROFILE",
    "AWS_WEB_IDENTITY_TOKEN_FILE", "AWS_CONTAINER_CREDENTIALS_FULL_URI", "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI",
  ]) vi.stubEnv(name, undefined);

  for (const [name, value] of Object.entries({
    NODE_ENV: "production",
    PORT: "4000",
    FRONTEND_URL: "http://localhost:3000",
    DATABASE_URL: "postgresql://test@127.0.0.1/academy_test",
    DATABASE_POOL_MAX: "1",
    SUPABASE_URL: "https://example.test",
    SUPABASE_ANON_KEY: "fixture-anon-key",
    RAZORPAY_WEBHOOK_SECRET: "fixture-webhook-secret",
    RAZORPAY_KEY_ID: "",
    RAZORPAY_KEY_SECRET: "",
    S3_BUCKET: "academy-test-bucket",
    AWS_REGION: "ap-northeast-2",
    AWS_CONFIG_FILE: "nonexistent-test-aws-config",
    AWS_SHARED_CREDENTIALS_FILE: "nonexistent-test-aws-credentials",
    AWS_EC2_METADATA_DISABLED: "false",
    AWS_EC2_METADATA_V1_DISABLED: "true",
    AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: "false",
  })) vi.stubEnv(name, value);

  const key = "lectures/test/video.mp4";
  const rolePath = "/latest/meta-data/iam/security-credentials/";
  const sessionToken = "fixture-role-session";
  const requests: string[] = [];
  let objectBody: string | undefined;
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    requests.push(`${request.method} ${url.pathname}`);
    if (request.method === "PUT" && url.pathname === "/latest/api/token") {
      response.end("fixture-imds-token");
      return;
    }
    if (request.headers["x-aws-ec2-metadata-token"] === "fixture-imds-token") {
      if (url.pathname === rolePath) {
        response.end("academy-instance-role");
        return;
      }
      if (url.pathname === `${rolePath}academy-instance-role`) {
        response.end(JSON.stringify({
          AccessKeyId: "fixture-role-key",
          SecretAccessKey: "fixture-role-secret",
          Token: sessionToken,
          Expiration: new Date(Date.now() + 3_600_000).toISOString(),
        }));
        return;
      }
    }
    if (url.pathname === `/academy-test-bucket/${key}`) {
      if (request.method === "HEAD" && request.headers.authorization?.includes("Credential=fixture-role-key/") &&
          request.headers["x-amz-security-token"] === sessionToken) {
        response.writeHead(objectBody === undefined ? 404 : 200).end();
        return;
      }
      if (url.searchParams.get("X-Amz-Credential")?.startsWith("fixture-role-key/") &&
          url.searchParams.get("X-Amz-Security-Token") === sessionToken && url.searchParams.has("X-Amz-Signature")) {
        if (request.method === "PUT" && request.headers["if-none-match"] === "*" &&
            request.headers["content-type"] === "video/mp4") {
          let body = "";
          request.setEncoding("utf8");
          request.on("data", (chunk: string) => { body += chunk; });
          request.on("end", () => {
            objectBody = body;
            response.end();
          });
          return;
        }
        if (request.method === "GET" && objectBody !== undefined) {
          response.end(objectBody);
          return;
        }
      }
    }
    response.writeHead(403).end();
  });

  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    vi.stubEnv("AWS_EC2_METADATA_SERVICE_ENDPOINT", endpoint);
    vi.stubEnv("AWS_ENDPOINT_URL_S3", endpoint);

    const { s3, signVideoUpload, uploadHeaders, videoObjectExists } = await import("./s3.ts");
    try {
      const { getPlaybackUrl } = await import("./video-signer.ts");
      const uploadUrl = await signVideoUpload(key);
      const playbackUrl = await getPlaybackUrl(key, 900);
      for (const signedUrl of [uploadUrl, playbackUrl]) {
        const url = new URL(signedUrl);
        expect(url.pathname).toBe(`/academy-test-bucket/${key}`);
        expect(url.searchParams.get("X-Amz-Credential")).toMatch(/^fixture-role-key\//);
        expect(url.searchParams.get("X-Amz-Security-Token")).toBe(sessionToken);
        expect(url.searchParams.get("X-Amz-Signature")).toMatch(/^[0-9a-f]{64}$/);
      }
      const upload = await fetch(uploadUrl, { method: "PUT", headers: uploadHeaders, body: "test video" });
      expect(upload.status).toBe(200);
      await expect(videoObjectExists(key)).resolves.toBe(true);
      const playback = await fetch(playbackUrl);
      expect(playback.status).toBe(200);
      await expect(playback.text()).resolves.toBe("test video");
      expect(requests).toEqual([
        "PUT /latest/api/token", `GET ${rolePath}`, `GET ${rolePath}academy-instance-role`,
        `PUT /academy-test-bucket/${key}`, `HEAD /academy-test-bucket/${key}`, `GET /academy-test-bucket/${key}`,
      ]);
    } finally {
      s3.destroy();
    }
  } finally {
    if (server.listening) {
      server.close();
      server.closeAllConnections();
      await once(server, "close");
    }
  }
});
