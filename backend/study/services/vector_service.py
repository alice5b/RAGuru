"""Store, search and delete chunk vectors. Retrieval can be limited to chosen documents."""
from study.vector_store import collection


class VectorError(RuntimeError):
    pass


def add_chunks(chunks, embeddings):
    try:
        collection().add(
            ids=["%s-%d" % (c["document_id"], c["chunk_index"]) for c in chunks],
            embeddings=embeddings,
            documents=[c["text"] for c in chunks],
            metadatas=[{"document_id": c["document_id"], "document_name": c["document_name"], "page": c["page"], "chunk_index": c["chunk_index"]} for c in chunks],
        )
    except Exception as e:
        raise VectorError("Vector database error: %s" % e)


def _where(doc_ids):
    if not doc_ids:
        return None
    if len(doc_ids) == 1:
        return {"document_id": doc_ids[0]}
    return {"document_id": {"$in": list(doc_ids)}}


def search(query_embedding, k, doc_ids=None):
    """Return [{text, document_id, document_name, page, chunk_index, similarity}] best first."""
    try:
        col = collection()
        if col.count() == 0:
            return []
        r = col.query(query_embeddings=[query_embedding], n_results=k, where=_where(doc_ids), include=["documents", "metadatas", "distances"])
    except Exception as e:
        raise VectorError("Vector database error: %s" % e)
    out = []
    for text, meta, dist in zip(r["documents"][0], r["metadatas"][0], r["distances"][0]):
        out.append({**meta, "text": text, "similarity": round(1 - dist, 4)})
    return out


def get_document_chunks(doc_id, page_from=None, page_to=None):
    """All stored chunks of one document in reading order (optionally a page range)."""
    try:
        r = collection().get(where={"document_id": doc_id}, include=["documents", "metadatas"])
    except Exception as e:
        raise VectorError("Vector database error: %s" % e)
    rows = [{**m, "text": t} for t, m in zip(r["documents"], r["metadatas"])]
    rows.sort(key=lambda x: x["chunk_index"])
    if page_from:
        rows = [x for x in rows if x["page"] >= page_from]
    if page_to:
        rows = [x for x in rows if x["page"] <= page_to]
    return rows


def delete_document(doc_id):
    try:
        collection().delete(where={"document_id": doc_id})
    except Exception as e:
        raise VectorError("Vector database error: %s" % e)


def count():
    return collection().count()
