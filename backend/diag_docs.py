import os, sys, django
sys.path.insert(0, os.getcwd())
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "raguru.settings")
django.setup()
from study import metadata
from study.services import vector_service
docs = metadata.list_documents()
print("documents:", len(docs), "| total chunks in vector db:", vector_service.count())
for d in docs:
    chunks = vector_service.get_document_chunks(d["id"])
    text = " ".join(c["text"] for c in chunks)
    letters = sum(ch.isalpha() for ch in text)
    print("\n==", d["name"], "| status:", d["status"], "| pages:", d["pages"], "| chunks:", len(chunks), "| characters:", len(text))
    if text:
        print("share of letters: %d%%" % (100 * letters // max(1, len(text))))
        print("sample:", text[:400].replace("\n", " "))
    else:
        print("NO TEXT STORED: probably a scanned PDF or the upload failed. Re-upload or use a text PDF.")
