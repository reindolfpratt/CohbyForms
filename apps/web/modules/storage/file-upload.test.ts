import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import * as fileUploadModule from "./file-upload";

// Mock global fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock File object
const createMockFile = (name: string, type: string, size: number) => {
  const file = new File([], name, { type });
  Object.defineProperty(file, "size", {
    value: size,
    writable: false,
  });
  return file;
};

describe("fileUpload", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  test("should return error when no file is provided", async () => {
    const result = await fileUploadModule.handleFileUpload(null as any, "test-env");
    expect(result.error).toBe(fileUploadModule.FileUploadError.NO_FILE);
    expect(result.url).toBe("");
  });

  test("should return FILE_SIZE_EXCEEDED if arrayBuffer is > 10MB even if file.size is OK", async () => {
    const file = createMockFile("test.jpg", "image/jpeg", 1000); // file.size = 1KB

    // Mock arrayBuffer to return >10MB buffer
    file.arrayBuffer = vi.fn().mockResolvedValueOnce(new ArrayBuffer(11 * 1024 * 1024)); // 11MB

    const result = await fileUploadModule.handleFileUpload(file, "env-oversize-buffer");

    expect(result.error).toBe(fileUploadModule.FileUploadError.FILE_SIZE_EXCEEDED);
    expect(result.url).toBe("");
  });

  test("should handle API error when getting signed URL", async () => {
    const file = createMockFile("test.jpg", "image/jpeg", 1000);

    // Mock failed API response
    mockFetch.mockResolvedValueOnce({
      ok: false,
    });

    const result = await fileUploadModule.handleFileUpload(file, "test-env");
    expect(result.error).toBe("Upload failed. Please try again.");
    expect(result.url).toBe("");
  });

  test("should send the file itself to the signed URL", async () => {
    const file = createMockFile("test.jpg", "image/jpeg", 1000);

    // Mock successful API response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          signedUrl: "https://s3.example.com/upload",
          fileUrl: "https://s3.example.com/file.jpg",
          presignedFields: {},
        },
      }),
    });

    // Mock successful upload response
    mockFetch.mockResolvedValueOnce({
      ok: true,
    });

    const result = await fileUploadModule.handleFileUpload(file, "test-env");
    expect(result.error).toBeUndefined();
    expect(result.url).toBe("https://s3.example.com/file.jpg");
    expect(mockFetch).toHaveBeenLastCalledWith(
      "https://s3.example.com/upload",
      expect.objectContaining({ method: "PUT" })
    );
  });

  test("should handle a connection that breaks off during the upload", async () => {
    const file = createMockFile("test.jpg", "image/jpeg", 1000);
    // Mock successful API response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          signedUrl: "https://s3.example.com/upload",
          fileUrl: "https://s3.example.com/file.jpg",
          presignedFields: {},
        },
      }),
    });

    // The connection to the storage breaks off
    mockFetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));

    const result = await fileUploadModule.handleFileUpload(file, "test-env");
    expect(result.error).toBe("Upload failed. Please try again.");
    expect(result.url).toBe("");
  });

  test("should handle upload error", async () => {
    const file = createMockFile("test.jpg", "image/jpeg", 1000);

    // Mock successful API response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: {
          signedUrl: "https://s3.example.com/upload",
          fileUrl: "https://s3.example.com/file.jpg",
          presignedFields: {},
        },
      }),
    });

    // Mock failed upload response
    mockFetch.mockResolvedValueOnce({
      ok: false,
    });

    const result = await fileUploadModule.handleFileUpload(file, "test-env");
    expect(result.error).toBe("Upload failed. Please try again.");
    expect(result.url).toBe("");
  });

  test("should catch unexpected errors and return UPLOAD_FAILED", async () => {
    const file = createMockFile("test.jpg", "image/jpeg", 1000);

    // Force arrayBuffer() to throw
    file.arrayBuffer = vi.fn().mockImplementation(() => {
      throw new Error("Unexpected crash in arrayBuffer");
    });

    const result = await fileUploadModule.handleFileUpload(file, "env-crash");

    expect(result.error).toBe(fileUploadModule.FileUploadError.UPLOAD_FAILED);
    expect(result.url).toBe("");
  });
});
