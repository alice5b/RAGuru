"""Local embeddings with Sentence Transformers (no API key needed)."""
import os
import re

from study.config import settings

_model = None
_override = None  # tests can inject a fake embedder


class EmbeddingError(RuntimeError):
    pass


def set_embedder(fn):
    global _override
    _override = fn


def _embed_gemini(texts):
    """Cloud embeddings (no torch, small memory): for hosts like Render free. Set EMBEDDING_PROVIDER=gemini."""
    import math
    import time
    from google import genai
    from google.genai import types
    model = os.environ.get("GEMINI_EMBEDDING_MODEL", "gemini-embedding-001")
    client = genai.Client(api_key=settings.gemini_api_key)
    out, texts = [], list(texts)
    for i in range(0, len(texts), 50):
        batch = texts[i:i + 50]
        for attempt in range(3):
            try:
                r = client.models.embed_content(model=model, contents=batch,
                                                config=types.EmbedContentConfig(output_dimensionality=768))
                break
            except Exception as e:
                if attempt == 2:
                    raise
                time.sleep(2 * (attempt + 1))
        for emb in r.embeddings:
            v = list(emb.values)
            n = math.sqrt(sum(x * x for x in v)) or 1.0
            out.append([x / n for x in v])  # normalize: required for cosine similarity at 768 dims
    return out


def embed(texts):
    if _override:
        return _override(texts)
    if os.environ.get("EMBEDDING_PROVIDER", "local").lower() == "gemini":
        try:
            return _embed_gemini(texts)
        except Exception as e:
            msg = re.sub(r"AIza[0-9A-Za-z_-]+", "[key]", str(e))[:300]
            raise EmbeddingError("Gemini embeddings failed: " + msg)
    global _model
    try:
        if _model is None:
            from sentence_transformers import SentenceTransformer
            _model = SentenceTransformer(settings.embedding_model)
        return _model.encode(list(texts), normalize_embeddings=True, show_progress_bar=False).tolist()
    except Exception as e:
        raise EmbeddingError("The embedding model could not run (first run needs internet to download it): %s" % e)
