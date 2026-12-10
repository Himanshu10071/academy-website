import { DeleteObjectCommand, S3ServiceException } from "@aws-sdk/client-s3";
import { ERROR_CODE, VIDEO_CONTENT_TYPE } from "@academy/shared";
import { afterEach, expect, it, vi } from "vitest";

import { deleteLectureVideo, s3, signVideoUpload, uploadHeaders } from "./s3.ts";

vi.mock("../config/env.ts", () => ({
  env: { AWS_REGION: "ap-south-1", S3_BUCKET: "academy-test-bucket" },
}));

const key = "lectures/course-id/lecture-id.mp4";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

it("presigns MP4 PUTs for 15 minutes and signs both required headers", async () => {
  vi.stubEnv("AWS_PROFILE", undefined);
  vi.stubEnv("AWS_ACCESS_KEY_ID", "fake-key");
  vi.stubEnv("AWS_SECRET_ACCESS_KEY", "fake-secret");
  vi.stubEnv("AWS_SESSION_TOKEN", undefined);
  const key = "lectures/test-course/test-lecture.mp4";
  const url = new URL(await signVideoUpload(key));
  expect(url.pathname).toBe(`/${key}`);
  expect(url.searchParams.get("X-Amz-Expires")).toBe("900");
  expect(url.searchParams.get("X-Amz-Credential")).toMatch(/^fake-key\//);
  expect(url.searchParams.get("X-Amz-SignedHeaders")?.split(";")).toEqual(expect.arrayContaining(["content-type", "if-none-match"]));
  expect(uploadHeaders).toEqual({ "Content-Type": VIDEO_CONTENT_TYPE, "If-None-Match": "*" });
});

it.each([404, 412])("treats an absent current object as success after S3 returns %s", async (httpStatusCode) => {
  const send = vi.spyOn(s3, "send").mockRejectedValue(new S3ServiceException({
    name: "Fixture", $fault: "client", $metadata: { httpStatusCode },
  }));
  await expect(deleteLectureVideo(key)).resolves.toBeUndefined();
  expect(send.mock.calls[0]?.[0]).toBeInstanceOf(DeleteObjectCommand);
  expect(send.mock.calls[0]?.[0].input).toEqual({ Bucket: "academy-test-bucket", Key: key, IfMatch: "*" });
});

it("returns a safe retryable error when S3 denies deletion", async () => {
  vi.spyOn(s3, "send").mockRejectedValue(new S3ServiceException({
    name: "AccessDenied", $fault: "client", $metadata: { httpStatusCode: 403 },
  }));
  await expect(deleteLectureVideo(key)).rejects.toMatchObject({
    status: 503, code: ERROR_CODE.UPSTREAM_FAILED, message: "Could not delete the lecture video. Please try again.",
  });
});
