"""The RAG pipeline: embed question -> retrieve top-K chunks -> build grounded prompt -> Gemini."""
from study.config import settings
from study.services import embedding_service, llm_service, vector_service

SYSTEM = (
    "You are RAGuru, a patient study assistant for students.\n"
    "Answer primarily using the retrieved context. Do not invent facts.\n"
    "If the context does not contain the answer, say clearly: 'Your uploaded material does not seem to contain this.' "
    "You may then add a short general explanation, but label it 'General explanation (not from your notes):'.\n"
    "Keep retrieved facts separate from general explanations. Never claim unsupported information came from the student's notes.\n"
    "Explain in simple, understandable language. Cite sources inline like [1] or [2] using the numbers in the context.\n"
    + llm_service.SAFETY
)

NO_CONTEXT = ("I could not find anything relevant to that question in the selected documents. "
              "Try rephrasing, pick different documents, or upload material that covers this topic.")


def retrieve(question, doc_ids=None, k=None):
    k = k or settings.top_k
    emb = embedding_service.embed([question])[0]
    hits = vector_service.search(emb, k, doc_ids)
    good = [h for h in hits if h["similarity"] >= settings.min_relevance]
    # Vague questions ("explain the hardest concept") match nothing strongly: fall back to the best chunks
    # and let the model decide, instead of refusing. Only an empty library gives "nothing found".
    return good or hits[:k]


def format_context(hits):
    return "<context>\n" + "\n\n".join("[%d] (%s, page %s)\n%s" % (i + 1, h["document_name"], h["page"], h["text"]) for i, h in enumerate(hits)) + "\n</context>"


def to_sources(hits):
    return [{"document_id": h["document_id"], "document_name": h["document_name"], "page": h["page"],
             "excerpt": h["text"][:400], "similarity": h["similarity"]} for h in hits]


def answer(question, doc_ids=None, history=None):
    """Returns {answer, sources, grounded}. No relevant chunks -> honest reply, no LLM call."""
    hits = retrieve(question, doc_ids)
    if not hits:
        return {"answer": NO_CONTEXT, "sources": [], "grounded": False}
    convo = ""
    if history:
        convo = "Recent conversation:\n" + "\n".join("%s: %s" % (m["role"], m["content"][:500]) for m in history[-6:]) + "\n\n"
    prompt = "%s%s\n\nStudent question: %s" % (convo, format_context(hits), question)
    text = llm_service.generate(SYSTEM, prompt)
    return {"answer": text, "sources": to_sources(hits), "grounded": True}
