import tempfile
import unittest
from pathlib import Path

from fastapi import HTTPException
from app.modules.documents.storage import StorageManager


class StoragePathsTest(unittest.TestCase):
    def test_reject_sibling_prefix_and_absolute_path(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp) / "storage"
            sibling = Path(tmp) / "storage-private"
            sibling.mkdir()
            storage = StorageManager(str(base))
            self.assertEqual(storage.get_absolute_path("previews/test.png"),
                             str(base / "previews/test.png"))
            for path in ("../storage-private/file.png", str(sibling / "file.png")):
                with self.subTest(path=path), self.assertRaises(HTTPException):
                    storage.get_absolute_path(path)

    def test_reject_symlink_escape(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp) / "storage"
            other = Path(tmp) / "other"
            other.mkdir()
            storage = StorageManager(str(base))
            (base / "assets" / "link").symlink_to(other, target_is_directory=True)
            with self.assertRaises(HTTPException):
                storage.get_absolute_path("assets/link/file.png")
