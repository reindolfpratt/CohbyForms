/* eslint-disable @typescript-eslint/require-await -- used for mocking*/
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  type ListObjectsV2CommandOutput,
  PutObjectCommand,
  paginateListObjectsV2,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { beforeEach, describe, expect, test, vi } from "vitest";

type Paginator<T> = AsyncGenerator<T, undefined, unknown>;

// Mock AWS SDK modules
vi.mock("@aws-sdk/client-s3", () => ({
  DeleteObjectCommand: vi.fn(),
  GetObjectCommand: vi.fn(),
  HeadObjectCommand: vi.fn(),
  PutObjectCommand: vi.fn(),
  paginateListObjectsV2: vi.fn(),
}));

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: vi.fn(),
}));

// Mock client module
vi.mock("./client", () => ({
  createS3Client: vi.fn(() => ({
    send: vi.fn(),
  })),
}));

const mockDeleteObjectCommand = vi.mocked(DeleteObjectCommand);
const mockGetObjectCommand = vi.mocked(GetObjectCommand);
const mockHeadObjectCommand = vi.mocked(HeadObjectCommand);
const mockPutObjectCommand = vi.mocked(PutObjectCommand);
const mockPaginateListObjectsV2 = vi.mocked(paginateListObjectsV2);
const mockGetSignedUrl = vi.mocked(getSignedUrl);

describe("service.ts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
  });

  const mockConstants = {
    S3_BUCKET_NAME: "test-bucket",
  };

  const mockMaxSize = 1024 * 1024 * 10; // 10MB

  describe("getSignedUploadUrl", () => {
    test("should create a presigned upload URL for the exact file size", async () => {
      vi.doMock("./constants", () => mockConstants);
      mockGetSignedUrl.mockResolvedValueOnce("https://example.com/upload");

      const { getSignedUploadUrl } = await import("./service");
      const result = await getSignedUploadUrl("test-file.jpg", "uploads/images", 1234, mockMaxSize);

      expect(mockPutObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "uploads/images/test-file.jpg",
        ContentLength: 1234,
      });
      expect(mockGetSignedUrl).toHaveBeenCalledWith(expect.any(Object), expect.any(Object), {
        expiresIn: 2 * 60,
        signableHeaders: new Set(["host", "content-length"]),
      });
      expect(result).toEqual({
        ok: true,
        data: { signedUrl: "https://example.com/upload", presignedFields: {} },
      });
    });

    test.each([
      ["the given limit", 101, 100],
      ["the default limit of 10 MB", 1024 * 1024 * 10 + 1, undefined],
    ])("should reject a file above %s", async (_, fileSize, maxSize) => {
      vi.doMock("./constants", () => mockConstants);

      const { getSignedUploadUrl } = await import("./service");
      const result = await getSignedUploadUrl("test.txt", "text", fileSize, maxSize);

      expect(result).toEqual({ ok: false, error: { code: "file_too_large_error" } });
      expect(mockGetSignedUrl).not.toHaveBeenCalled();
    });

    test.each([0, -1, 1.5, Number.NaN])("should reject the invalid file size %s", async (fileSize) => {
      vi.doMock("./constants", () => mockConstants);

      const { getSignedUploadUrl } = await import("./service");

      expect(await getSignedUploadUrl("test.txt", "text", fileSize, mockMaxSize)).toEqual({
        ok: false,
        error: { code: "invalid_input" },
      });
    });

    test("should return error if bucket name is not set", async () => {
      vi.doMock("./constants", () => ({ ...mockConstants, S3_BUCKET_NAME: undefined }));

      const { getSignedUploadUrl } = await import("./service");

      expect(await getSignedUploadUrl("test.txt", "text", 10, mockMaxSize)).toEqual({
        ok: false,
        error: { code: "s3_credentials_error" },
      });
    });

    test("should return error if s3Client is null", async () => {
      vi.doMock("./constants", () => mockConstants);
      vi.doMock("./client", () => ({ createS3Client: vi.fn(() => undefined) }));

      const { getSignedUploadUrl } = await import("./service");

      expect(await getSignedUploadUrl("test.txt", "text", 10, mockMaxSize)).toEqual({
        ok: false,
        error: { code: "s3_client_error" },
      });
    });

    test("should handle getSignedUrl throwing an error", async () => {
      vi.doMock("./constants", () => mockConstants);
      vi.doMock("./client", () => ({ createS3Client: vi.fn(() => ({ send: vi.fn() })) }));
      mockGetSignedUrl.mockRejectedValueOnce(new Error("AWS Error"));

      const { getSignedUploadUrl } = await import("./service");

      expect(await getSignedUploadUrl("test.txt", "text", 10, mockMaxSize)).toEqual({
        ok: false,
        error: { code: "unknown" },
      });
    });
  });

  describe("getSignedDownloadUrl", () => {
    test("should return error if bucket name is not set", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
        S3_BUCKET_NAME: undefined,
      }));
      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => ({
          send: vi.fn(),
        })),
      }));

      const { getSignedDownloadUrl } = await import("./service");

      const result = await getSignedDownloadUrl("documents/important-file.pdf");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("s3_credentials_error");
      }
    });

    test("should create signed download URL", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi
          .fn()
          .mockResolvedValueOnce({}) // HeadObjectCommand response (file exists)
          .mockResolvedValueOnce({}), // Any other send calls
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      const mockSignedUrl = "https://example.com/important-file.pdf?signature=abc123";
      mockGetSignedUrl.mockResolvedValueOnce(mockSignedUrl);

      const { getSignedDownloadUrl } = await import("./service");

      const result = await getSignedDownloadUrl("documents/important-file.pdf");

      expect(mockHeadObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "documents/important-file.pdf",
      });

      expect(mockGetObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "documents/important-file.pdf",
      });

      expect(mockGetSignedUrl).toHaveBeenCalledWith(
        expect.any(Object), // s3Client
        expect.any(Object), // GetObjectCommand instance
        { expiresIn: 60 * 30 } // 30 minutes
      );

      expect(result.ok).toBe(true);

      if (result.ok) {
        expect(result.data).toBe(mockSignedUrl);
      }
    });

    test("should set the content type of the download when it is given", async () => {
      vi.doMock("./constants", () => mockConstants);
      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => ({ send: vi.fn().mockResolvedValue({}) })),
      }));
      mockGetSignedUrl.mockResolvedValueOnce("https://example.com/file.pdf");

      const { getSignedDownloadUrl } = await import("./service");
      await getSignedDownloadUrl("documents/file.pdf", "application/pdf");

      expect(mockGetObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "documents/file.pdf",
        ResponseContentType: "application/pdf",
      });
    });

    test("should handle different file keys", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi
          .fn()
          .mockResolvedValueOnce({}) // HeadObjectCommand response (file exists)
          .mockResolvedValueOnce({}), // Any other send calls
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      mockGetSignedUrl.mockResolvedValueOnce("https://example.com/nested/file.jpg");

      const { getSignedDownloadUrl } = await import("./service");

      await getSignedDownloadUrl("path/to/nested/file.jpg");

      expect(mockHeadObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "path/to/nested/file.jpg",
      });

      expect(mockGetObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "path/to/nested/file.jpg",
      });
    });

    test("should return error if s3Client is null", async () => {
      vi.doMock("./constants", () => mockConstants);
      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => undefined),
      }));

      const { getSignedDownloadUrl } = await import("./service");

      const result = await getSignedDownloadUrl("test-file.pdf");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("s3_client_error");
      }
    });

    test("should handle getSignedUrl throwing an error", async () => {
      vi.doMock("./constants", () => mockConstants);

      const mockS3Client = {
        send: vi
          .fn()
          .mockResolvedValueOnce({}) // HeadObjectCommand response (file exists)
          .mockResolvedValueOnce({}), // Any other send calls
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      mockGetSignedUrl.mockRejectedValueOnce(new Error("AWS Error"));

      const { getSignedDownloadUrl } = await import("./service");

      const result = await getSignedDownloadUrl("test-file.pdf");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("unknown");
      }
    });

    test("should return file not found error when file does not exist", async () => {
      vi.doMock("./constants", () => mockConstants);

      const notFoundError = new Error("Not Found");
      notFoundError.name = "NotFound";

      const mockS3Client = {
        send: vi.fn().mockRejectedValueOnce(notFoundError),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      const { getSignedDownloadUrl } = await import("./service");

      const result = await getSignedDownloadUrl("non-existent-file.pdf");

      expect(mockHeadObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "non-existent-file.pdf",
      });

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("file_not_found_error");
      }
    });

    test("should return file not found error when S3 returns 404", async () => {
      vi.doMock("./constants", () => mockConstants);

      const notFoundError = {
        $metadata: { httpStatusCode: 404 },
      };

      const mockS3Client = {
        send: vi.fn().mockRejectedValueOnce(notFoundError),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      const { getSignedDownloadUrl } = await import("./service");

      const result = await getSignedDownloadUrl("another-non-existent-file.pdf");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("file_not_found_error");
      }
    });
  });

  describe("deleteFile", () => {
    test("should return error if bucket name is not set", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
        S3_BUCKET_NAME: undefined,
      }));
      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => ({
          send: vi.fn(),
        })),
      }));

      const { deleteFile } = await import("./service");

      const result = await deleteFile("test-file.txt");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("s3_credentials_error");
      }
    });

    test("should delete file from S3", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValueOnce({}),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      const { deleteFile } = await import("./service");

      const result = await deleteFile("files/to-delete.txt");

      expect(mockDeleteObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "files/to-delete.txt",
      });

      expect(mockS3Client.send).toHaveBeenCalledWith(expect.any(Object));

      expect(result.ok).toBe(true);

      if (result.ok) {
        expect(result.data).toBeUndefined();
      }
    });

    test("should handle different file keys for deletion", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValueOnce({}),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      const { deleteFile } = await import("./service");

      const result = await deleteFile("deep/nested/path/file.zip");

      expect(mockDeleteObjectCommand).toHaveBeenCalledWith({
        Bucket: mockConstants.S3_BUCKET_NAME,
        Key: "deep/nested/path/file.zip",
      });

      expect(result.ok).toBe(true);

      if (result.ok) {
        expect(result.data).toBeUndefined();
      }
    });

    test("should not return anything", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValueOnce({}),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      const { deleteFile } = await import("./service");

      const result = await deleteFile("test-file.txt");

      expect(mockS3Client.send).toHaveBeenCalledWith(expect.any(Object));

      expect(result.ok).toBe(true);

      if (result.ok) {
        expect(result.data).toBeUndefined();
      }
    });

    test("should return error if s3Client is null", async () => {
      vi.doMock("./constants", () => mockConstants);
      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => undefined),
      }));

      const { deleteFile } = await import("./service");

      const result = await deleteFile("test-file.txt");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("s3_client_error");
      }
    });

    test("should handle s3Client.send throwing an error", async () => {
      vi.doMock("./constants", () => mockConstants);

      const mockS3Client = {
        send: vi.fn().mockRejectedValueOnce(new Error("AWS Error")),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      const { deleteFile } = await import("./service");

      const result = await deleteFile("test-file.txt");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("unknown");
      }
    });
  });

  describe("deleteFilesByPrefix", () => {
    test("should return error if bucket name is not set", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
        S3_BUCKET_NAME: undefined,
      }));
      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => ({
          send: vi.fn(),
        })),
      }));

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("uploads/images/");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("s3_credentials_error");
      }
    });

    test("should return error if s3Client is null", async () => {
      vi.doMock("./constants", () => mockConstants);
      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => undefined),
      }));

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("uploads/images/");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("s3_client_error");
      }
    });

    test("should delete multiple files with given prefix", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValue({}), // DeleteObjectCommand responses
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return pages with files
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          yield {
            Contents: [
              { Key: "uploads/images/file1.jpg" },
              { Key: "uploads/images/file2.png" },
              { Key: "uploads/images/subfolder/file3.gif" },
            ],
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("uploads/images/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "uploads/images/",
        }
      );

      expect(mockDeleteObjectCommand.mock.calls).toEqual(
        ["uploads/images/file1.jpg", "uploads/images/file2.png", "uploads/images/subfolder/file3.gif"].map(
          (Key) => [{ Bucket: mockConstants.S3_BUCKET_NAME, Key }]
        )
      );

      expect(mockS3Client.send).toHaveBeenCalledTimes(3);

      expect(result.ok).toBe(true);

      if (result.ok) {
        expect(result.data).toBeUndefined();
      }
    });

    test("should handle empty result list (no files found)", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn(),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return empty pages
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          yield {
            Contents: undefined, // No files found
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("uploads/non-existent/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "uploads/non-existent/",
        }
      );

      // Should not call DeleteObjectCommand when no files found
      expect(mockDeleteObjectCommand).not.toHaveBeenCalled();
      expect(mockS3Client.send).not.toHaveBeenCalled();

      expect(result.ok).toBe(true);

      if (result.ok) {
        expect(result.data).toBeUndefined();
      }
    });

    test("should handle empty Contents array", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn(),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return empty array
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          yield {
            Contents: [], // Empty array
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("uploads/empty/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "uploads/empty/",
        }
      );

      // Should not call DeleteObjectCommand when Contents is empty
      expect(mockDeleteObjectCommand).not.toHaveBeenCalled();
      expect(mockS3Client.send).not.toHaveBeenCalled();

      expect(result.ok).toBe(true);

      if (result.ok) {
        expect(result.data).toBeUndefined();
      }
    });

    test("should handle different prefix patterns", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValue({}), // DeleteObjectCommand responses
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return a single file
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          yield {
            Contents: [{ Key: "surveys/123/responses/response1.json" }],
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("surveys/123/responses/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "surveys/123/responses/",
        }
      );

      expect(mockDeleteObjectCommand.mock.calls).toEqual(
        ["surveys/123/responses/response1.json"].map((Key) => [{ Bucket: mockConstants.S3_BUCKET_NAME, Key }])
      );

      expect(result.ok).toBe(true);
    });

    test("should handle ListObjectsCommand throwing an error", async () => {
      vi.doMock("./constants", () => mockConstants);

      const mockS3Client = {
        send: vi.fn().mockRejectedValueOnce(new Error("AWS ListObjects Error")),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("uploads/test/");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("unknown");
      }
    });

    test("should handle DeleteObjectCommand throwing an error", async () => {
      vi.doMock("./constants", () => mockConstants);

      const mockS3Client = {
        send: vi.fn().mockRejectedValueOnce(new Error("AWS Delete Error")), // DeleteObjectCommand fails
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return files
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          yield {
            Contents: [{ Key: "test-file.txt" }],
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("uploads/test/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "uploads/test/",
        }
      );

      expect(mockDeleteObjectCommand.mock.calls).toEqual(
        ["test-file.txt"].map((Key) => [{ Bucket: mockConstants.S3_BUCKET_NAME, Key }])
      );

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("unknown");
      }
    });

    test("should handle pagination with multiple pages", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValue({}), // DeleteObjectCommand responses
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return multiple pages
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          // First page
          yield {
            Contents: [{ Key: "page1/file1.jpg" }, { Key: "page1/file2.png" }],
          };
          // Second page
          yield {
            Contents: [{ Key: "page2/file3.gif" }, { Key: "page2/file4.pdf" }],
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("uploads/paginated/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "uploads/paginated/",
        }
      );

      // Should delete all objects from both pages
      expect(mockDeleteObjectCommand.mock.calls).toEqual(
        ["page1/file1.jpg", "page1/file2.png", "page2/file3.gif", "page2/file4.pdf"].map((Key) => [
          { Bucket: mockConstants.S3_BUCKET_NAME, Key },
        ])
      );

      expect(result.ok).toBe(true);
    });

    test("should delete every file of a large list", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      // Create 1500 files to test batching
      const files = Array.from({ length: 1500 }, (_, i) => ({
        Key: `batch/file${(i + 1).toString()}.txt`,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValue({}),
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return large file set
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          yield {
            Contents: files,
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("batch/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "batch/",
        }
      );

      expect(mockS3Client.send).toHaveBeenCalledTimes(files.length);
      expect(mockDeleteObjectCommand.mock.calls.map(([input]) => input.Key)).toEqual(files.map((f) => f.Key));

      expect(result.ok).toBe(true);
    });

    test("should handle empty prefix", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("invalid_input");
      }
    });

    test("should handle root prefix", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("/");

      expect(result.ok).toBe(false);

      if (!result.ok) {
        expect(result.error.code).toBe("invalid_input");
      }
    });

    test("should handle pagination with empty pages", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValue({}), // DeleteObjectCommand responses
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return mixed pages (one with files, one empty)
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          // First page with files
          yield {
            Contents: [{ Key: "file1.txt" }],
          };
          // Second page empty
          yield {
            Contents: [], // Empty page
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("mixed/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "mixed/",
        }
      );

      // Should only delete the file from first page
      expect(mockDeleteObjectCommand.mock.calls).toEqual(
        ["file1.txt"].map((Key) => [{ Bucket: mockConstants.S3_BUCKET_NAME, Key }])
      );

      expect(result.ok).toBe(true);
    });

    test("should handle files with undefined Key gracefully", async () => {
      vi.doMock("./constants", () => ({
        ...mockConstants,
      }));

      const mockS3Client = {
        send: vi.fn().mockResolvedValue({}), // DeleteObjectCommand responses
      };

      vi.doMock("./client", () => ({
        createS3Client: vi.fn(() => mockS3Client),
      }));

      // Mock paginator to return mixed valid and invalid keys
      const mockPaginator = {
        async *[Symbol.asyncIterator]() {
          yield {
            Contents: [
              { Key: "valid-file.txt" },
              { Key: undefined }, // Invalid key
              { Key: "another-valid-file.pdf" },
              {}, // Object without Key property
            ],
          };
        },
      } as unknown as Paginator<ListObjectsV2CommandOutput>;

      mockPaginateListObjectsV2.mockReturnValueOnce(mockPaginator);

      const { deleteFilesByPrefix } = await import("./service");

      const result = await deleteFilesByPrefix("mixed-keys/");

      expect(mockPaginateListObjectsV2).toHaveBeenCalledWith(
        { client: mockS3Client },
        {
          Bucket: mockConstants.S3_BUCKET_NAME,
          Prefix: "mixed-keys/",
        }
      );

      // Should only delete objects with valid keys
      expect(mockDeleteObjectCommand.mock.calls).toEqual(
        ["valid-file.txt", "another-valid-file.pdf"].map((Key) => [
          { Bucket: mockConstants.S3_BUCKET_NAME, Key },
        ])
      );

      expect(result.ok).toBe(true);
    });
  });
});
