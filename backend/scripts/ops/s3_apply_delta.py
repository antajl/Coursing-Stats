"""Apply S3 batch uploads and deletes from newline-delimited manifest files via boto3."""

import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import gzip
import mimetypes
import os
import re
import sys
import boto3
from botocore.config import Config

CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".xml": "application/xml; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".avif": "image/avif",
    ".webmanifest": "application/manifest+json; charset=utf-8",
}


UNCOMPRESSED_HTML_KEYS = {"index.html", "404.html", "spa-shell/index.html"}

_ARCHIVE_MAX_YEAR = max(2025, datetime.now(timezone.utc).year - 1)
_ARCHIVE_YEARS_PATTERN = "|".join(str(y) for y in range(2015, _ARCHIVE_MAX_YEAR + 1))

ARCHIVE_DATA_RE = re.compile(
    rf"^data/v1/(competitions/(?:{_ARCHIVE_YEARS_PATTERN})/|calendar/(?:{_ARCHIVE_YEARS_PATTERN})\.json$|shows/indexes/(dog-ranking-(?:{_ARCHIVE_YEARS_PATTERN})-|exhibitions-(?:{_ARCHIVE_YEARS_PATTERN})\.json$|top-dogs-(?:{_ARCHIVE_YEARS_PATTERN})\.json$)|indexes/(top-placement-(?:{_ARCHIVE_YEARS_PATTERN})\.json$|top-speed-(?:{_ARCHIVE_YEARS_PATTERN})\.json$))"
)


def guess_content_type(rel_key: str) -> str:
    _, ext = os.path.splitext(rel_key.lower())
    if ext in CONTENT_TYPES:
        return CONTENT_TYPES[ext]
    guessed, _ = mimetypes.guess_type(rel_key)
    return guessed or "application/octet-stream"


def read_lines(path: str | None) -> list[str]:
    if not path or not os.path.exists(path):
        return []
    with open(path, "r", encoding="utf-8") as f:
        return [line.rstrip("\r\n") for line in f if line.strip()]


def make_client():
    return boto3.client(
        "s3",
        endpoint_url="https://storage.yandexcloud.net",
        config=Config(
            max_pool_connections=80,
            retries={"max_attempts": 5, "mode": "standard"},
        ),
    )


def upload_one(
    client,
    bucket: str,
    root_dir: str,
    rel_key: str,
    cache_control: str,
    gzip_json: bool = False,
    gzip_html: bool = False,
    precompressed_gzip: bool = False,
    archive_cache_control: str = "",
) -> None:
    local_path = os.path.join(root_dir, *rel_key.split("/"))
    if not os.path.isfile(local_path):
        print(f"[s3_apply_delta] WARNING: missing local file skipped: {rel_key}", file=sys.stderr)
        return
    with open(local_path, "rb") as f:
        body = f.read()
    content_type = guess_content_type(rel_key)
    effective_cache = (
        archive_cache_control
        if archive_cache_control and ARCHIVE_DATA_RE.match(rel_key)
        else cache_control
    )
    put_kwargs = {
        "Bucket": bucket,
        "Key": rel_key,
        "Body": body,
        "ACL": "public-read",
        "ContentType": content_type,
        "CacheControl": effective_cache,
    }
    lower_key = rel_key.lower()
    if precompressed_gzip:
        put_kwargs["ContentEncoding"] = "gzip"
    elif gzip_json and lower_key.endswith(".json"):
        put_kwargs["Body"] = gzip.compress(body, compresslevel=9)
        put_kwargs["ContentEncoding"] = "gzip"
    elif gzip_html and lower_key.endswith(".html") and rel_key not in UNCOMPRESSED_HTML_KEYS:
        put_kwargs["Body"] = gzip.compress(body, compresslevel=9)
        put_kwargs["ContentEncoding"] = "gzip"
    client.put_object(**put_kwargs)


def delete_batch(client, bucket: str, keys: list[str]) -> int:
    deleted = 0
    for i in range(0, len(keys), 1000):
        chunk = [{"Key": k} for k in keys[i : i + 1000]]
        resp = client.delete_objects(Bucket=bucket, Delete={"Objects": chunk, "Quiet": True})
        errors = resp.get("Errors") or []
        if errors:
            raise RuntimeError(f"S3 delete_objects failed for {len(errors)} keys: {errors[:3]}")
        deleted += len(chunk)
    return deleted


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--bucket", required=True)
    parser.add_argument("--root-dir", default="frontend/dist")
    parser.add_argument("--upload-list", action="append", default=[])
    parser.add_argument("--delete-list", action="append", default=[])
    parser.add_argument("--cache-control", default="public, max-age=0, must-revalidate")
    parser.add_argument("--archive-cache-control", default="")
    parser.add_argument("--workers", type=int, default=64)
    parser.add_argument("--gzip-json", action="store_true")
    parser.add_argument("--gzip-html", action="store_true")
    parser.add_argument("--precompressed-gzip", action="store_true")
    args = parser.parse_args()

    uploads: list[str] = []
    for p in args.upload_list:
        uploads.extend(read_lines(p))

    deletes: list[str] = []
    for p in args.delete_list:
        deletes.extend(read_lines(p))

    if not uploads and not deletes:
        print("[s3_apply_delta] Nothing to upload or delete.")
        return 0

    client = make_client()

    if uploads:
        done = 0
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            futs = [
                pool.submit(
                    upload_one,
                    client,
                    args.bucket,
                    args.root_dir,
                    key,
                    args.cache_control,
                    args.gzip_json,
                    args.gzip_html,
                    args.precompressed_gzip,
                    args.archive_cache_control,
                )
                for key in uploads
            ]
            for fut in as_completed(futs):
                fut.result()
                done += 1
                if done % 1000 == 0:
                    print(f"[s3_apply_delta] Uploaded {done}/{len(uploads)}...", flush=True)
        print(f"[s3_apply_delta] Uploaded {done} objects.", flush=True)

    if deletes:
        removed = delete_batch(client, args.bucket, deletes)
        print(f"[s3_apply_delta] Deleted {removed} objects.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
