"""
Async-compatible MinIO / S3 storage service.
Uses boto3 in a thread executor to avoid blocking the event loop.
"""
import asyncio
import io
import logging
from functools import partial
from typing import Optional

import boto3
from botocore.exceptions import ClientError

from app.core.config import settings

log = logging.getLogger(__name__)


class StorageService:
    def __init__(self):
        proto = "https" if settings.MINIO_USE_SSL else "http"
        self._client = boto3.client(
            "s3",
            endpoint_url=f"{proto}://{settings.MINIO_ENDPOINT}",
            aws_access_key_id=settings.MINIO_ACCESS_KEY,
            aws_secret_access_key=settings.MINIO_SECRET_KEY,
            region_name="us-east-1",
        )
        self.bucket_yara = settings.MINIO_BUCKET_YARA
        self.bucket_hayabusa = settings.MINIO_BUCKET_HAYABUSA

    async def _run(self, fn, *args, **kwargs):
        loop = asyncio.get_event_loop()
        return await loop.run_in_executor(None, partial(fn, *args, **kwargs))

    async def upload_bytes(
        self,
        bucket: str,
        key: str,
        data: bytes,
        content_type: str = "application/octet-stream",
    ) -> None:
        await self._run(
            self._client.put_object,
            Bucket=bucket,
            Key=key,
            Body=io.BytesIO(data),
            ContentType=content_type,
            ContentLength=len(data),
        )

    async def upload_file(self, bucket: str, key: str, file_path: str) -> None:
        await self._run(self._client.upload_file, file_path, bucket, key)

    async def download_bytes(self, bucket: str, key: str) -> bytes:
        response = await self._run(self._client.get_object, Bucket=bucket, Key=key)
        return response["Body"].read()

    async def presign_get(
        self,
        bucket: str,
        key: str,
        expires: int = settings.PRESIGNED_URL_EXPIRE_SECONDS,
    ) -> str:
        return await self._run(
            self._client.generate_presigned_url,
            "get_object",
            Params={"Bucket": bucket, "Key": key},
            ExpiresIn=expires,
        )

    async def presign_put(
        self,
        bucket: str,
        key: str,
        expires: int = settings.PRESIGNED_URL_EXPIRE_SECONDS,
    ) -> str:
        return await self._run(
            self._client.generate_presigned_url,
            "put_object",
            Params={"Bucket": bucket, "Key": key},
            ExpiresIn=expires,
        )

    async def delete_object(self, bucket: str, key: str) -> None:
        try:
            await self._run(self._client.delete_object, Bucket=bucket, Key=key)
        except ClientError as e:
            log.warning("Failed to delete %s/%s: %s", bucket, key, e)

    def ensure_buckets(self) -> None:
        """Create buckets if they don't exist (called at startup)."""
        for bucket in (self.bucket_yara, self.bucket_hayabusa):
            try:
                self._client.head_bucket(Bucket=bucket)
            except ClientError:
                try:
                    self._client.create_bucket(Bucket=bucket)
                    log.info("Created bucket: %s", bucket)
                except ClientError as e:
                    log.error("Could not create bucket %s: %s", bucket, e)


storage_service = StorageService()

