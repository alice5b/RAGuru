"""PDF text extraction with page numbers (PyMuPDF) and upload validation."""
import hashlib
import re

import fitz  # PyMuPDF

from study.config import settings


class PDFError(ValueError):
    """A problem with the uploaded file that the user can understand."""


def clean(text):
    text = text.replace("\x00", " ")
    text = re.sub(r"-\n(?=[a-z])", "", text)  # join hyphenated line breaks
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def validate_upload(filename, data):
    if not filename or not filename.lower().endswith(".pdf"):
        raise PDFError("Only .pdf files are accepted.")
    if len(data) == 0:
        raise PDFError("The file is empty.")
    if len(data) > settings.max_upload_mb * 1024 * 1024:
        raise PDFError("The file is larger than %d MB." % settings.max_upload_mb)
    if not data.startswith(b"%PDF"):
        raise PDFError("This does not look like a valid PDF file.")


def extract_pages(data):
    """Return [(page_number, text)] for pages that contain text."""
    try:
        doc = fitz.open(stream=data, filetype="pdf")
    except Exception:
        raise PDFError("This PDF could not be opened. It may be corrupted.")
    if doc.is_encrypted:
        raise PDFError("This PDF is password protected.")
    pages = []
    for i, page in enumerate(doc, start=1):
        t = clean(page.get_text("text"))
        if t:
            pages.append((i, t))
    total = doc.page_count
    doc.close()
    if total == 0:
        raise PDFError("The PDF has no pages.")
    if not pages:
        raise PDFError("No text could be extracted. The PDF may be scanned images (OCR is not supported).")
    return total, pages


def file_hash(data):
    return hashlib.sha256(data).hexdigest()


def safe_name(name):
    name = re.sub(r"[^\w.\- ]+", "_", name.split("/")[-1].split("\\")[-1]).strip()
    return name[:120] or "document.pdf"
