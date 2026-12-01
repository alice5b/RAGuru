"""Summaries and exam prep, grounded in the document's stored chunks."""
from study.services import embedding_service, llm_service, vector_service

STYLES = {
    "short": "Write a short summary (about 5 sentences).",
    "detailed": "Write a detailed, well-structured summary with headings and key details.",
    "exam": "Write an exam-oriented summary: definitions, formulas, key facts and likely-important topics, as concise revision notes.",
    "beginner": "Explain the content in beginner-friendly language with simple analogies. Avoid jargon or explain it.",
    "points": "List the important points as clear bullet points.",
}
EXAM_KINDS = {
    "concepts": "List the 8-12 most important concepts with a one or two sentence explanation each.",
    "short": "Write 6 short-answer practice questions (2-3 marks style), each followed by a model answer based on the material.",
    "long": "Write 3 long-answer practice questions (8-10 marks style), each followed by an outline of a good answer based on the material.",
    "revision": "Write concise revision points grouped by topic, suitable for last-minute revision.",
    "practice": "Write 8 mixed practice questions (a mix of short and conceptual) with brief answers.",
}
SYSTEM = ("You are RAGuru, a study assistant. Use ONLY the provided study material. Do not add facts that are not in it. "
          "Format with simple markdown (headings, bullet points). " + llm_service.SAFETY)
BATCH_CHARS = 9000


def _ctx(chunks):
    return "<context>\n" + "\n\n".join("(page %s) %s" % (c["page"], c["text"]) for c in chunks) + "\n</context>"


def _batches(chunks):
    cur, size, out = [], 0, []
    for c in chunks:
        if size + len(c["text"]) > BATCH_CHARS and cur:
            out.append(cur)
            cur, size = [], 0
        cur.append(c)
        size += len(c["text"])
    if cur:
        out.append(cur)
    return out


def summarize(doc_id, style, page_from=None, page_to=None):
    if style not in STYLES:
        raise ValueError("Unknown summary style.")
    if page_from and page_to and page_from > page_to:
        raise ValueError("Start page must not be after end page.")
    chunks = vector_service.get_document_chunks(doc_id, page_from, page_to)
    if not chunks:
        raise ValueError("No text found in that page range.")
    batches = _batches(chunks)
    if len(batches) == 1:
        text = llm_service.generate(SYSTEM, "%s\n\n%s" % (STYLES[style], _ctx(batches[0])))
        return {"summary": text, "parts": 1}
    # long content: summarise each part, then combine (map-reduce), nothing is silently dropped
    partials = [llm_service.generate(SYSTEM, "Summarise this part of a longer document, keeping all key facts.\n\n" + _ctx(b)) for b in batches]
    combined = "\n\n".join("Part %d summary:\n%s" % (i + 1, p) for i, p in enumerate(partials))
    text = llm_service.generate(SYSTEM, "%s\n\nCombine these part summaries into one final answer.\n\n<context>\n%s\n</context>" % (STYLES[style], combined))
    return {"summary": text, "parts": len(batches)}


def sample_chunks(doc_id, topic=None, n=10):
    """Chunks for generation: topic retrieval if a topic is given, else evenly spread across the document."""
    if topic:
        emb = embedding_service.embed([topic])[0]
        hits = vector_service.search(emb, n, [doc_id])
        if not hits:
            raise ValueError("Nothing about that topic was found in this document.")
        return hits
    chunks = vector_service.get_document_chunks(doc_id)
    if not chunks:
        raise ValueError("This document has no stored text.")
    if len(chunks) <= n:
        return chunks
    step = len(chunks) / n
    return [chunks[int(i * step)] for i in range(n)]


def exam(doc_id, kind, topic=None):
    if kind not in EXAM_KINDS:
        raise ValueError("Unknown exam preparation type.")
    chunks = sample_chunks(doc_id, topic, 12)
    text = llm_service.generate(SYSTEM, "%s\n\n%s" % (EXAM_KINDS[kind], _ctx(chunks)))
    return {"content": text, "kind": kind,
            "note": "These are practice questions made from your material. They are not guaranteed to appear in any exam."}
