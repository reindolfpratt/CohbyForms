import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  paginateListObjectsV2,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { logger } from "@formbricks/logger";
import { type Result, type StorageError, StorageErrorCode, err, ok } from "../types/error";
import { createS3Client } from "./client";
import { S3_BUCKET_NAME } from "./constants";

const DELETE_CONCURRENCY = 25;

/**
 * Get a signed URL for uploading one file to S3 with a PUT request.
 * The exact size is part of the signature, so the storage rejects a body of any other size.
 * (Cloudflare R2 does not support presigned POST, which could check a size range.)
 * @param fileName - The name of the file to upload
 * @param filePath - The path to the file in S3
 * @param fileSize - The size of the file in bytes
 * @param maxSize - The maximum size of the file in bytes
 * @returns A Result containing the signed URL and presigned fields or an error: StorageError
 */
export const getSignedUploadUrl = async (
  fileName: string,
  filePath: string,
  fileSize: number,
  maxSize: number = 1024 * 1024 * 10 // 10MB
): Promise<
  Result<
    {
      signedUrl: string;
      presignedFields: Record<string, string>;
    },
    StorageError
  >
> => {
  try {
    if (!Number.isInteger(fileSize) || fileSize < 1) {
      return err({ code: StorageErrorCode.InvalidInput });
    }

    if (fileSize > maxSize) {
      return err({ code: StorageErrorCode.FileTooLargeError });
    }

    const s3Client = createS3Client();

    if (!s3Client) {
      logger.error("Failed to get signed upload URL: S3 client is not set");
      return err({
        code: StorageErrorCode.S3ClientError,
      });
    }

    if (!S3_BUCKET_NAME) {
      logger.error("Failed to get signed upload URL: S3 bucket name is not set");
      return err({
        code: StorageErrorCode.S3CredentialsError,
      });
    }

    // Do NOT sign 'content-type': browsers can append a charset to it, which breaks the signature.
    // The type of a file is set from its extension when it is downloaded instead.
    const command = new PutObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: `${filePath}/${fileName}`,
      ContentLength: fileSize,
    });

    const signedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: 2 * 60,
      signableHeaders: new Set(["host", "content-length"]),
    });

    return ok({
      signedUrl,
      presignedFields: {},
    });
  } catch (error) {
    logger.error({ error }, "Failed to get signed upload URL");

    return err({
      code: StorageErrorCode.Unknown,
    });
  }
};

/**
 * Get a signed URL for a file in S3
 * @param fileKey - The key of the file in S3
 * @param contentType - The content type to serve the file with, instead of the one set by the uploader
 * @returns A Result containing the signed URL or an error: StorageError
 */
export const getSignedDownloadUrl = async (
  fileKey: string,
  contentType?: string
): Promise<Result<string, StorageError>> => {
  try {
    const s3Client = createS3Client();

    if (!s3Client) {
      return err({
        code: StorageErrorCode.S3ClientError,
      });
    }

    if (!S3_BUCKET_NAME) {
      return err({
        code: StorageErrorCode.S3CredentialsError,
      });
    }

    // Check if file exists before generating signed URL
    const headObjectCommand = new HeadObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: fileKey,
    });

    try {
      await s3Client.send(headObjectCommand);
    } catch (error: unknown) {
      logger.error({ error }, "Failed to check if file exists");
      if (
        (error as Error).name === "NotFound" ||
        (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404
      ) {
        return err({
          code: StorageErrorCode.FileNotFoundError,
        });
      }

      logger.warn({ error, fileKey }, "HeadObject check failed; proceeding to sign download URL");
    }

    const getObjectCommand = new GetObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: fileKey,
      ...(contentType && { ResponseContentType: contentType }),
    });

    return ok(await getSignedUrl(s3Client, getObjectCommand, { expiresIn: 60 * 30 }));
  } catch (error) {
    logger.error({ error }, "Failed to get signed download URL");
    return err({
      code: StorageErrorCode.Unknown,
    });
  }
};

/**
 * Delete a file from S3
 * @param fileKey - The key of the file in S3 (e.g. "surveys/123/responses/456/file.pdf")
 * @returns A Result containing the void or an error: StorageError
 */
export const deleteFile = async (fileKey: string): Promise<Result<void, StorageError>> => {
  try {
    const s3Client = createS3Client();

    if (!s3Client) {
      return err({
        code: StorageErrorCode.S3ClientError,
      });
    }

    if (!S3_BUCKET_NAME) {
      return err({
        code: StorageErrorCode.S3CredentialsError,
      });
    }

    const deleteObjectCommand = new DeleteObjectCommand({
      Bucket: S3_BUCKET_NAME,
      Key: fileKey,
    });

    await s3Client.send(deleteObjectCommand);

    return ok(undefined);
  } catch (error) {
    logger.error({ error }, "Failed to delete file");

    return err({
      code: StorageErrorCode.Unknown,
    });
  }
};

/**
 * Delete all files by prefix
 * @param prefix - The prefix of the files to delete
 * @returns A Result containing the void or an error: StorageError
 */
export const deleteFilesByPrefix = async (prefix: string): Promise<Result<void, StorageError>> => {
  try {
    const s3Client = createS3Client();

    if (!s3Client) {
      return err({
        code: StorageErrorCode.S3ClientError,
      });
    }

    if (!S3_BUCKET_NAME) {
      return err({
        code: StorageErrorCode.S3CredentialsError,
      });
    }

    const normalizedPrefix = prefix.trim();
    if (!normalizedPrefix || normalizedPrefix === "/") {
      logger.error({ prefix }, "Refusing to delete files with an empty or root prefix");
      return err({
        code: StorageErrorCode.InvalidInput,
      });
    }

    const paginator = paginateListObjectsV2(
      { client: s3Client },
      {
        Bucket: S3_BUCKET_NAME,
        Prefix: normalizedPrefix,
      }
    );

    const keys: string[] = [];
    for await (const page of paginator) {
      keys.push(...(page.Contents?.flatMap((obj) => (obj.Key ? [obj.Key] : [])) ?? []));
    }

    // One request per file: the bulk DeleteObjects call always sends a checksum header
    // that S3-compatible storages such as Cloudflare R2 may not support.
    let failedCount = 0;
    for (let i = 0; i < keys.length; i += DELETE_CONCURRENCY) {
      const results = await Promise.allSettled(
        keys
          .slice(i, i + DELETE_CONCURRENCY)
          .map((key) => s3Client.send(new DeleteObjectCommand({ Bucket: S3_BUCKET_NAME, Key: key })))
      );

      for (const result of results) {
        if (result.status === "rejected") {
          failedCount++;
          logger.error({ error: result.reason as unknown }, "Failed to delete file");
        }
      }
    }

    if (failedCount > 0) {
      logger.error({ failedCount, total: keys.length }, "Some files could not be deleted");
      return err({ code: StorageErrorCode.Unknown });
    }

    return ok(undefined);
  } catch (error) {
    logger.error({ error }, "Failed to delete files by prefix");

    return err({
      code: StorageErrorCode.Unknown,
    });
  }
};
