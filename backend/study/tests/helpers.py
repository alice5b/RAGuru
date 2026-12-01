import hashlib
import math
import re
import tempfile
from unittest import mock

import fitz
from django.test import TestCase

from study import vector_store
from study.config import settings
from study.services import embedding_service


def fake_embed(texts):
    out = []
    for t in texts:
        v = [0.0] * 128
        for w in re.findall(r"[a-z]+", t.lower()):
            v[int(hashlib.md5(w.encode()).hexdigest(), 16) % 128] += 1
        n = math.sqrt(sum(x * x for x in v)) or 1
        out.append([x / n for x in v])
    return out


def make_pdf(pages):
    doc = fitz.open()
    for text in pages:
        p = doc.new_page()
        p.insert_textbox(fitz.Rect(40, 40, 550, 800), text, fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


BIO = make_pdf(["Photosynthesis is the process plants use to convert sunlight into chemical energy. Chlorophyll absorbs light in the leaves.",
                "Backpropagation computes gradients of the loss for every weight in a neural network using the chain rule."])


class Base(TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        for p in (mock.patch.object(settings, "data_dir", __import__("pathlib").Path(self.tmp.name)),
                  mock.patch.object(settings, "gemini_api_key", "test-key"),
                  mock.patch.object(settings, "min_relevance", 0.2)):
            p.start(); self.addCleanup(p.stop)
        vector_store.reset_client()
        embedding_service.set_embedder(fake_embed)
        self.addCleanup(lambda: (embedding_service.set_embedder(None), vector_store.reset_client(), self.tmp.cleanup()))

    def upload(self, name, data):
        from django.core.files.uploadedfile import SimpleUploadedFile
        r = self.client.post("/api/documents/upload", {"files": SimpleUploadedFile(name, data, content_type="application/pdf")})
        return r.json()["results"][0]

    def post(self, url, data):
        return self.client.post(url, data, content_type="application/json")

    def uploaded(self):
        return self.upload("bio.pdf", BIO)["document"]
