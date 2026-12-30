import os
import shutil
from pathlib import Path
from typing import Optional, BinaryIO
from fastapi import HTTPException
from app.core.config import settings
from app.core.logging import logger


class StorageManager:
    """Manages secure, private, sandboxed local file and asset storage."""

    def __init__(self, base_dir: Optional[str] = None):
        self.base_dir = os.path.abspath(base_dir or settings.STORAGE_DIR)
        os.makedirs(self.base_dir, exist_ok=True)
        os.makedirs(os.path.join(self.base_dir, "documents"), exist_ok=True)
        os.makedirs(os.path.join(self.base_dir, "previews"), exist_ok=True)
        os.makedirs(os.path.join(self.base_dir, "assets"), exist_ok=True)
        os.makedirs(os.path.join(self.base_dir, "media"), exist_ok=True)

    def _get_secure_path(self, relative_key: str) -> str:
        """Resolves path and prevents directory traversal attacks."""
        base = Path(self.base_dir).resolve()
        key = Path(relative_key)
        target = (base / key).resolve()
        if key.is_absolute() or not target.is_relative_to(base) or target == base:
            raise HTTPException(
                status_code=400,
                detail="Security violation: Directory traversal attempt detected."
            )
        return str(target)

    def save_file(self, relative_key: str, file_bytes: bytes) -> str:
        """Saves bytes to storage key."""
        target_path = self._get_secure_path(relative_key)
        os.makedirs(os.path.dirname(target_path), exist_ok=True)
        with open(target_path, "wb") as f:
            f.write(file_bytes)
        logger.debug(f"Saved file to {target_path} ({len(file_bytes)} bytes)")
        return relative_key

    def read_file(self, relative_key: str) -> bytes:
        """Reads bytes from storage key."""
        target_path = self._get_secure_path(relative_key)
        if not os.path.exists(target_path):
            raise HTTPException(status_code=404, detail="Requested file not found in storage.")
        with open(target_path, "rb") as f:
            return f.read()

    def get_absolute_path(self, relative_key: str) -> str:
        """Returns safe absolute path on disk."""
        return self._get_secure_path(relative_key)

    def delete_file(self, relative_key: str) -> bool:
        """Deletes file from storage key."""
        try:
            target_path = self._get_secure_path(relative_key)
            if os.path.exists(target_path):
                os.remove(target_path)
                return True
            return False
        except Exception as e:
            logger.warning(f"Failed to delete {relative_key}: {e}")
            return False


storage = StorageManager()
