"""REST API views (plain Django, JSON in and out). Same contract as docs/api.md."""
import functools
import json
import logging

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from pydantic import ValidationError

from study import metadata, vector_store
from study.config import settings
from study.schemas import AnswerRequest, ChatRequest, ExamRequest, GenerateRequest, RenameRequest, SummarizeRequest
from study.services import (chunking_service, embedding_service, flashcard_service, pdf_service, quiz_service, rag_service,
                            study_service, vector_service)
from study.services.embedding_service import EmbeddingError
from study.services.llm_service import LLMError
from study.services.vector_service import VectorError

log = logging.getLogger("raguru")


class ApiError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status, self.message = status, message


def err(status, message):
    return JsonResponse({"detail": message}, status=status)


def api(*methods):
    """Method check + uniform error handling: users get plain messages, the log gets the details."""
    def deco(fn):
        @csrf_exempt
        @functools.wraps(fn)
        def wrapper(request, *a, **kw):
            if request.method not in methods:
                return err(405, "Method not allowed.")
            try:
                return fn(request, *a, **kw)
            except ApiError as e:
                return err(e.status, e.message)
            except LLMError as e:
                return err(e.status, str(e))
            except EmbeddingError as e:
                log.error("embedding error: %s", e)
                return err(500, str(e))
            except VectorError as e:
                log.error("vector db error: %s", e)
                return err(500, "The vector database had a problem. Check the server log.")
            except ValidationError as e:
                first = e.errors()[0] if e.errors() else {}
                return err(422, "Invalid request: %s" % (first.get("msg") or "check your input"))
            except ValueError as e:
                return err(400, str(e))
            except Exception:
                log.exception("unhandled error")
                return err(500, "Something went wrong on the server. Check the server log for details.")
        return wrapper
    return deco


def body(request):
    try:
        data = json.loads(request.body or b"{}")
    except json.JSONDecodeError:
        raise ApiError(400, "Request body must be valid JSON.")
    if not isinstance(data, dict):
        raise ApiError(400, "Request body must be a JSON object.")
    return data


def ready_doc(doc_id):
    d = metadata.get_document(doc_id)
    if not d or d["status"] != "ready":
        raise ApiError(404, "Document not found or not ready.")
    return d


# ---- system ----
@api("GET")
def health(request):
    return JsonResponse({"status": "ok"})


@api("GET")
def dashboard(request):
    docs = metadata.list_documents()
    return JsonResponse({"document_count": len([d for d in docs if d["status"] == "ready"]),
                         "conversation_count": len(metadata.list_conversations()),
                         "recent_documents": docs[:5], "recent_activity": metadata.recent_activity(8)})


@api("GET")
def get_settings(request):
    try:
        stored, ok = vector_service.count(), True
    except Exception:
        stored, ok = 0, False
    return JsonResponse({"app": "RAGuru", "version": "2.0", "backend": "ok", "llm_configured": settings.llm_configured,
                         "llm_model": settings.gemini_model, "embedding_model": settings.embedding_model,
                         "chunk_size": settings.chunk_size, "chunk_overlap": settings.chunk_overlap, "top_k": settings.top_k,
                         "min_relevance": settings.min_relevance, "max_upload_mb": settings.max_upload_mb,
                         "vector_db_ok": ok, "stored_chunks": stored})


@api("DELETE")
def clear_data(request):
    try:
        vector_store.collection()
        vector_store._client.delete_collection("raguru_chunks")
    except Exception:
        pass
    metadata.clear_all()
    return JsonResponse({"cleared": True})


# ---- documents ----
def ingest(filename, data):
    """validate -> extract -> chunk -> embed -> store. Raises PDFError for bad files."""
    filename = pdf_service.safe_name(filename)
    pdf_service.validate_upload(filename, data)
    sha = pdf_service.file_hash(data)
    dup = metadata.find_by_hash(sha)
    if dup:
        raise pdf_service.PDFError("This file is already uploaded as '%s'." % dup["name"])
    total_pages, pages = pdf_service.extract_pages(data)
    did = metadata.add_document(filename, sha, len(data))
    try:
        chunks = chunking_service.chunk_pages(did, filename, pages)
        vectors = embedding_service.embed([c["text"] for c in chunks])
        vector_service.add_chunks(chunks, vectors)
        metadata.update_document(did, pages=total_pages, chunks=len(chunks), status="ready")
        metadata.log_activity("upload", "Uploaded " + filename)
    except Exception as e:
        log.exception("Processing failed for %s", filename)
        try:
            vector_service.delete_document(did)
        except Exception:
            pass
        metadata.update_document(did, status="failed", error=str(e)[:300])
        raise
    return metadata.get_document(did)


@api("POST")
def upload(request):
    files = request.FILES.getlist("files")
    if not files:
        raise ApiError(400, "No files were sent.")
    results = []
    for f in files:
        try:
            results.append({"filename": f.name, "ok": True, "document": ingest(f.name, f.read())})
        except pdf_service.PDFError as e:
            results.append({"filename": f.name, "ok": False, "error": str(e)})
        except Exception as e:
            results.append({"filename": f.name, "ok": False, "error": "Processing failed: %s" % str(e)[:200]})
    return JsonResponse({"results": results})


@api("GET")
def documents(request):
    return JsonResponse({"documents": metadata.list_documents(request.GET.get("search"))})


@api("GET", "DELETE")
def document_detail(request, document_id):
    d = metadata.get_document(document_id)
    if not d:
        raise ApiError(404, "Document not found.")
    if request.method == "DELETE":
        vector_service.delete_document(document_id)  # vectors first, so none are orphaned
        metadata.delete_document(document_id)
        metadata.log_activity("delete", "Deleted " + d["name"])
        return JsonResponse({"deleted": True})
    return JsonResponse(d)


# ---- chat ----
@api("POST")
def chat(request):
    req = ChatRequest(**body(request))
    ready = [d for d in metadata.list_documents() if d["status"] == "ready"]
    if not ready:
        raise ApiError(400, "Upload a PDF document first, then ask questions about it.")
    doc_ids = req.document_ids or None
    if doc_ids and any(i not in {d["id"] for d in ready} for i in doc_ids):
        raise ApiError(400, "One of the selected documents does not exist.")
    cid = req.conversation_id
    if cid and not metadata.get_conversation(cid):
        raise ApiError(404, "Conversation not found.")
    if not cid:
        cid = metadata.create_conversation(req.question[:50])
    history = metadata.get_messages(cid)
    metadata.add_message(cid, "user", req.question)
    result = rag_service.answer(req.question, doc_ids, history)
    metadata.add_message(cid, "assistant", result["answer"], result["sources"])
    metadata.log_activity("chat", "Asked: " + req.question[:60])
    return JsonResponse({"conversation_id": cid, **result})


@api("GET")
def chat_history(request):
    return JsonResponse({"conversations": metadata.list_conversations()})


@api("GET", "PATCH", "DELETE")
def chat_detail(request, conversation_id):
    c = metadata.get_conversation(conversation_id)
    if not c:
        raise ApiError(404, "Conversation not found.")
    if request.method == "PATCH":
        metadata.rename_conversation(conversation_id, RenameRequest(**body(request)).title.strip())
        return JsonResponse({"ok": True})
    if request.method == "DELETE":
        metadata.delete_conversation(conversation_id)
        return JsonResponse({"deleted": True})
    return JsonResponse({**c, "messages": metadata.get_messages(conversation_id)})


# ---- study tools ----
@api("POST")
def summarize(request):
    req = SummarizeRequest(**body(request))
    d = ready_doc(req.document_id)
    out = study_service.summarize(req.document_id, req.style, req.page_from, req.page_to)
    metadata.log_activity("summary", "Summarised " + d["name"])
    return JsonResponse(out)


@api("POST")
def quiz_generate(request):
    req = GenerateRequest(**body(request))
    ready_doc(req.document_id)
    return JsonResponse(quiz_service.generate_quiz(req.document_id, req.count, req.difficulty, req.topic))


@api("POST")
def quiz_answer(request):
    req = AnswerRequest(**body(request))
    try:
        return JsonResponse(quiz_service.check_answer(req.quiz_id, req.question_index, req.choice))
    except KeyError as e:
        raise ApiError(404, str(e).strip("'"))


@api("POST")
def flashcards(request):
    req = GenerateRequest(**body(request))
    ready_doc(req.document_id)
    return JsonResponse(flashcard_service.generate_flashcards(req.document_id, req.count, req.topic))


@api("POST")
def exam(request):
    req = ExamRequest(**body(request))
    d = ready_doc(req.document_id)
    out = study_service.exam(req.document_id, req.kind, req.topic)
    metadata.log_activity("exam", "Exam prep for " + d["name"])
    return JsonResponse(out)
