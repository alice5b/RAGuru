"""Thin layer over the Django ORM. Returns plain dicts so services and views stay simple."""
import uuid

from study.models import Activity, Conversation, Document, Message, Quiz


def new_id():
    return uuid.uuid4().hex[:12]


def _iso(d):
    return d.isoformat(timespec="seconds")


def _doc(o):
    if not o:
        return None
    return {"id": o.id, "name": o.name, "sha256": o.sha256, "size": o.size, "pages": o.pages, "chunks": o.chunks,
            "status": o.status, "error": o.error, "created_at": _iso(o.created_at)}


def _conv(o):
    return {"id": o.id, "title": o.title, "created_at": _iso(o.created_at), "updated_at": _iso(o.updated_at)} if o else None


# documents
def add_document(name, sha, size):
    return Document.objects.create(id=new_id(), name=name, sha256=sha, size=size).id


def update_document(did, **kw):
    Document.objects.filter(id=did).update(**kw)


def get_document(did):
    return _doc(Document.objects.filter(id=did).first())


def list_documents(search=None):
    qs = Document.objects.order_by("-created_at")
    if search:
        qs = qs.filter(name__icontains=search)
    return [_doc(o) for o in qs]


def find_by_hash(sha):
    return _doc(Document.objects.filter(sha256=sha, status="ready").first())


def delete_document(did):
    Document.objects.filter(id=did).delete()


# chats
def create_conversation(title="New chat"):
    return Conversation.objects.create(id=new_id(), title=title).id


def get_conversation(cid):
    return _conv(Conversation.objects.filter(id=cid).first())


def list_conversations():
    return [_conv(o) for o in Conversation.objects.order_by("-updated_at")]


def rename_conversation(cid, title):
    Conversation.objects.filter(id=cid).update(title=title)


def delete_conversation(cid):
    Conversation.objects.filter(id=cid).delete()


def add_message(cid, role, content, sources=None):
    Message.objects.create(id=new_id(), conversation_id=cid, role=role, content=content, sources=sources or [])
    c = Conversation.objects.get(id=cid)
    c.save()  # bumps updated_at


def get_messages(cid):
    return [{"id": m.id, "conversation_id": cid, "role": m.role, "content": m.content, "sources": m.sources,
             "created_at": _iso(m.created_at)} for m in Message.objects.filter(conversation_id=cid).order_by("created_at", "pk")]


# quizzes
def save_quiz(data):
    return Quiz.objects.create(id=new_id(), data=data).id


def load_quiz(qid):
    o = Quiz.objects.filter(id=qid).first()
    return o.data if o else None


# activity
def log_activity(kind, detail):
    Activity.objects.create(kind=kind, detail=detail[:300])


def recent_activity(n=8):
    return [{"kind": a.kind, "detail": a.detail, "created_at": _iso(a.created_at)} for a in Activity.objects.order_by("-id")[:n]]


def clear_all():
    for m in (Document, Conversation, Quiz, Activity):
        m.objects.all().delete()
