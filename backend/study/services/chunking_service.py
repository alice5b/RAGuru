"""Split page text into overlapping chunks. Every chunk keeps its page number."""
from study.config import settings


def _cut_point(text, start, end):
    """Prefer to cut at a paragraph/sentence/space boundary near `end`."""
    if end >= len(text):
        return len(text)
    window = text[start:end]
    for sep in ("\n\n", ". ", "\n", " "):
        i = window.rfind(sep)
        if i > len(window) * 0.5:
            return start + i + len(sep)
    return end


def chunk_text(text, size=None, overlap=None):
    size = size or settings.chunk_size
    overlap = settings.chunk_overlap if overlap is None else overlap
    overlap = min(overlap, size // 2)
    out, start = [], 0
    while start < len(text):
        end = _cut_point(text, start, start + size)
        piece = text[start:end].strip()
        if piece:
            out.append(piece)
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return out


def chunk_pages(doc_id, doc_name, pages, size=None, overlap=None):
    chunks, idx = [], 0
    for page_no, text in pages:
        for piece in chunk_text(text, size, overlap):
            chunks.append({"document_id": doc_id, "document_name": doc_name, "page": page_no, "chunk_index": idx, "text": piece})
            idx += 1
    return chunks
