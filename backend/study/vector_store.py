"""Persistent ChromaDB collection (cosine similarity)."""
import chromadb

from study.config import settings

_client = None


def collection():
    global _client
    if _client is None:
        path = settings.data_dir / "chroma"
        path.mkdir(parents=True, exist_ok=True)
        _client = chromadb.PersistentClient(path=str(path))
    return _client.get_or_create_collection("raguru_chunks", metadata={"hnsw:space": "cosine"})


def reset_client():
    global _client
    _client = None
