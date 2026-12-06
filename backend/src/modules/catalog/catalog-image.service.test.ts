import { CATALOG_IMAGE_MAX_BYTES } from "@academy/shared";
import { beforeEach, expect, it, vi } from "vitest";

import { getCatalogImage, removeCatalogImage, uploadCatalogImage, validateCatalogImage } from "./catalog-image.service.ts";

const { findCatalogImage, setCatalogImage, storeCatalogImage, discardCatalogImage, signCatalogImage } = vi.hoisted(() => ({
  findCatalogImage: vi.fn(), setCatalogImage: vi.fn(), storeCatalogImage: vi.fn(),
  discardCatalogImage: vi.fn(), signCatalogImage: vi.fn(),
}));
vi.mock("../../lib/db.ts", () => ({ withTransaction: (work: (client: object) => unknown) => work({}) }));
vi.mock("../../lib/catalog-image-storage.ts", () => ({ storeCatalogImage, discardCatalogImage, signCatalogImage }));
vi.mock("./catalog-image.repository.ts", () => ({ findCatalogImage, setCatalogImage }));

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aVrEAAAAASUVORK5CYII=", "base64");

beforeEach(() => vi.resetAllMocks());

it("accepts a PNG and refuses incorrect formats and oversized bodies", () => {
  expect(validateCatalogImage(png, "image/png")).toBe(png);
  expect(() => validateCatalogImage(png, "image/jpeg")).toThrow();
  expect(() => validateCatalogImage(Buffer.from("<svg/>"), "image/svg+xml")).toThrow();
  expect(() => validateCatalogImage(Buffer.alloc(CATALOG_IMAGE_MAX_BYTES + 1), "image/png")).toThrow();
});

it("keeps the previous record intact if the replacement upload fails", async () => {
  findCatalogImage.mockResolvedValue({ key: "previous", visible: true });
  storeCatalogImage.mockRejectedValue(new Error("upload failed"));
  await expect(uploadCatalogImage("courses", "id", png, "image/png")).rejects.toThrow("upload failed");
  expect(setCatalogImage).not.toHaveBeenCalled();
  expect(discardCatalogImage).not.toHaveBeenCalled();
});

it("saves the uploaded key before removing the previous image", async () => {
  findCatalogImage.mockResolvedValue({ key: "previous", visible: true });
  await uploadCatalogImage("teachers", "id", png, "image/png");
  expect(setCatalogImage).toHaveBeenCalledWith({}, "teachers", "id", expect.stringMatching(/^catalog-images\/teachers\/id\//));
  expect(storeCatalogImage.mock.invocationCallOrder[0]).toBeLessThan(setCatalogImage.mock.invocationCallOrder[0]);
  expect(setCatalogImage.mock.invocationCallOrder[0]).toBeLessThan(discardCatalogImage.mock.invocationCallOrder[0]);
  expect(discardCatalogImage).toHaveBeenCalledWith("previous");
});

it("refuses public access to draft images and removal of a published image", async () => {
  findCatalogImage.mockResolvedValueOnce({ key: "draft", visible: false });
  await expect(getCatalogImage("demos", "id", true)).rejects.toMatchObject({ status: 404 });
  expect(signCatalogImage).not.toHaveBeenCalled();
  findCatalogImage.mockResolvedValueOnce({ key: "published", visible: true });
  await expect(removeCatalogImage("demos", "id")).rejects.toMatchObject({ status: 409 });
  expect(setCatalogImage).not.toHaveBeenCalled();
  expect(discardCatalogImage).not.toHaveBeenCalled();
});
