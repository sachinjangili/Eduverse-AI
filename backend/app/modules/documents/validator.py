import io
import os
import zipfile
from typing import Tuple
from fastapi import HTTPException
from app.core.config import settings


def sanitize_filename(filename: str) -> str:
    """Removes path components and special characters to prevent directory traversal."""
    base_name = os.path.basename(filename)
    # Strip dangerous characters
    clean_name = "".join(c for c in base_name if c.isalnum() or c in "._- ")
    if not clean_name:
        clean_name = "uploaded_document"
    return clean_name


def validate_file_content(file_bytes: bytes, filename: str) -> Tuple[str, str]:
    """
    Validates file size, extension, magic bytes, and checks for zip bombs.
    Returns: (detected_extension, mime_type)
    """
    # 1. Size constraint
    size_mb = len(file_bytes) / (1024 * 1024)
    if size_mb > settings.MAX_UPLOAD_SIZE_MB:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB}MB."
        )

    if len(file_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    # 2. Extension validation
    clean_name = sanitize_filename(filename)
    parts = clean_name.rsplit(".", 1)
    if len(parts) < 2:
        raise HTTPException(status_code=400, detail="Uploaded file missing extension.")
    
    ext = parts[1].lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"File extension '.{ext}' is unsupported. Allowed: {', '.join(settings.ALLOWED_EXTENSIONS)}"
        )

    # 3. Magic Byte & Signature Verification
    mime_type = "application/octet-stream"
    
    if ext == "pdf":
        if not file_bytes.startswith(b"%PDF-"):
            raise HTTPException(
                status_code=400,
                detail="Invalid file signature: File claims to be PDF but lacks '%PDF-' magic header."
            )
        mime_type = "application/pdf"

    elif ext in ["png"]:
        if not file_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
            raise HTTPException(status_code=400, detail="Invalid PNG signature header.")
        mime_type = "image/png"

    elif ext in ["jpg", "jpeg"]:
        if not file_bytes.startswith(b"\xff\xd8\xff"):
            raise HTTPException(status_code=400, detail="Invalid JPEG signature header.")
        mime_type = "image/jpeg"

    elif ext in ["webp"]:
        if not (file_bytes.startswith(b"RIFF") and file_bytes[8:12] == b"WEBP"):
            raise HTTPException(status_code=400, detail="Invalid WEBP signature header.")
        mime_type = "image/webp"

    elif ext in ["docx", "pptx", "xlsx"]:
        if not file_bytes.startswith(b"PK\x03\x04"):
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file signature for Microsoft Office {ext.upper()} archive container."
            )
        # Check for zip bomb
        try:
            with zipfile.ZipFile(io.BytesIO(file_bytes)) as z:
                total_uncompressed = sum(info.file_size for info in z.infolist())
                ratio = total_uncompressed / max(len(file_bytes), 1)
                max_uncompressed = max(settings.MAX_UPLOAD_SIZE_MB * 4 * 1024 * 1024, 500 * 1024 * 1024)
                if ratio > 50 and total_uncompressed > max_uncompressed:
                    raise HTTPException(
                        status_code=400,
                        detail="Security rejection: Detected suspicious ZIP compression ratio (possible ZIP bomb)."
                    )
        except zipfile.BadZipFile:
            raise HTTPException(status_code=400, detail="Corrupted Office document archive.")

        if ext == "docx":
            mime_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        elif ext == "pptx":
            mime_type = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
        elif ext == "xlsx":
            mime_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

    elif ext in ["txt", "md", "csv"]:
        # Verify text encoding
        try:
            file_bytes.decode("utf-8")
        except UnicodeDecodeError:
            try:
                file_bytes.decode("latin-1")
            except Exception:
                raise HTTPException(status_code=400, detail="Text file must be valid UTF-8 or ASCII encoded.")
        mime_type = "text/plain" if ext != "csv" else "text/csv"

    return ext, mime_type
