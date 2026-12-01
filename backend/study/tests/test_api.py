import json
from unittest import mock

import fitz

from study.services import chunking_service, embedding_service, llm_service, pdf_service, vector_service
from study.tests.helpers import BIO, Base, make_pdf

GOOD_Q = {"question": "What do plants convert sunlight into?", "options": ["Chemical energy", "Sound", "Metal", "Plastic"], "answer_index": 0, "explanation": "Photosynthesis.", "page": 1}


def llm(fn):
    return mock.patch.object(llm_service, "generate", fn)


class Tests(Base):
    def test_health(self):
        self.assertEqual(self.client.get("/api/health").json(), {"status": "ok"})

    def test_upload_validation(self):
        self.assertIn("Only .pdf", self.upload("notes.txt", BIO)["error"])
        self.assertIn("empty", self.upload("a.pdf", b"")["error"])
        self.assertIn("valid PDF", self.upload("a.pdf", b"hello not a pdf")["error"])
        self.assertIn("opened", self.upload("a.pdf", b"%PDF-1.4 garbage")["error"])
        blank = fitz.open(); blank.new_page()
        self.assertIn("No text", self.upload("blank.pdf", blank.tobytes())["error"])
        self.assertTrue(self.upload("ok.pdf", BIO)["ok"])
        self.assertIn("already uploaded", self.upload("copy.pdf", BIO)["error"])

    def test_extraction_pages(self):
        total, pages = pdf_service.extract_pages(BIO)
        self.assertEqual((total, [p for p, _ in pages]), (2, [1, 2]))

    def test_chunking(self):
        text = " ".join("Sentence number %d is here." % i for i in range(120))
        chunks = chunking_service.chunk_pages("d1", "x.pdf", [(3, text)], size=300, overlap=60)
        self.assertGreater(len(chunks), 3)
        self.assertTrue(all(c["page"] == 3 and c["document_id"] == "d1" and c["document_name"] == "x.pdf" for c in chunks))
        self.assertEqual([c["chunk_index"] for c in chunks], list(range(len(chunks))))
        self.assertTrue(all(len(c["text"]) <= 300 for c in chunks))

    def test_vectors_filter_delete(self):
        a = self.upload("bio.pdf", BIO)["document"]
        b = self.upload("history.pdf", make_pdf(["The treaty of Westphalia ended the Thirty Years War in 1648 in Europe."]))["document"]
        q = embedding_service.embed(["How do plants convert sunlight?"])[0]
        hits = vector_service.search(q, 3, [a["id"]])
        self.assertTrue(hits and all(h["document_id"] == a["id"] for h in hits))
        self.assertEqual(hits[0]["page"], 1)
        self.assertTrue(all(h["document_id"] == b["id"] for h in vector_service.search(q, 3, [b["id"]])))
        self.assertTrue(self.client.delete("/api/documents/" + a["id"]).json()["deleted"])
        self.assertEqual(vector_service.get_document_chunks(a["id"]), [])
        self.assertTrue(vector_service.get_document_chunks(b["id"]))
        self.assertEqual(self.client.get("/api/documents/" + a["id"]).status_code, 404)

    def test_chat_validation(self):
        self.assertEqual(self.post("/api/chat", {"question": ""}).status_code, 422)
        r = self.post("/api/chat", {"question": "What is RAG?"})
        self.assertEqual(r.status_code, 400)
        self.assertIn("Upload", r.json()["detail"])

    def test_chat_rag_flow(self):
        d = self.uploaded(); seen = {}
        def fake(system, prompt, json_mode=False):
            seen.update(prompt=prompt, system=system); return "Plants turn light into energy [1]."
        with llm(fake):
            r = self.post("/api/chat", {"question": "How do plants convert sunlight into energy?", "document_ids": [d["id"]]})
        j = r.json()
        self.assertEqual(r.status_code, 200)
        self.assertTrue(j["grounded"]); self.assertEqual(j["sources"][0]["document_name"], "bio.pdf")
        self.assertIn("Photosynthesis", seen["prompt"]); self.assertIn("<context>", seen["prompt"]); self.assertIn("UNTRUSTED", seen["system"])
        hist = self.client.get("/api/chat/" + j["conversation_id"]).json()
        self.assertEqual([m["role"] for m in hist["messages"]], ["user", "assistant"])
        self.assertTrue(hist["messages"][1]["sources"])
        self.assertEqual(len(self.client.get("/api/chat/history").json()["conversations"]), 1)
        self.assertEqual(self.client.patch("/api/chat/" + j["conversation_id"], json.dumps({"title": "Biology"}), content_type="application/json").status_code, 200)
        self.assertTrue(self.client.delete("/api/chat/" + j["conversation_id"]).json()["deleted"])
        self.assertEqual(self.client.get("/api/chat/" + j["conversation_id"]).status_code, 404)

    def test_no_context_skips_llm(self):
        self.uploaded()
        def boom(*a, **k): raise AssertionError("LLM must not be called")
        with llm(boom):
            j = self.post("/api/chat", {"question": "zzqx vorpal flibber"}).json()
        self.assertFalse(j["grounded"]); self.assertEqual(j["sources"], [])

    def test_missing_api_key(self):
        self.uploaded()
        with mock.patch.object(llm_service.settings, "gemini_api_key", ""):
            r = self.post("/api/chat", {"question": "How do plants convert sunlight into energy?"})
        self.assertEqual(r.status_code, 503); self.assertIn("GEMINI_API_KEY", r.json()["detail"])

    def test_summarize(self):
        d = self.uploaded()
        with llm(lambda s, p, json_mode=False: "A summary."):
            self.assertEqual(self.post("/api/summarize", {"document_id": d["id"], "style": "nope"}).status_code, 400)
            self.assertEqual(self.post("/api/summarize", {"document_id": "missing", "style": "short"}).status_code, 404)
            self.assertEqual(self.post("/api/summarize", {"document_id": d["id"], "style": "short", "page_from": 2, "page_to": 1}).status_code, 400)
            self.assertEqual(self.post("/api/summarize", {"document_id": d["id"], "style": "exam", "page_from": 1, "page_to": 1}).json()["summary"], "A summary.")

    def test_long_doc_in_parts(self):
        d = self.upload("big.pdf", make_pdf(["Topic %d. " % i + "Neural networks learn from data. " * 30 for i in range(40)]))["document"]
        calls = []
        with llm(lambda s, p, json_mode=False: calls.append(p) or "ok"):
            r = self.post("/api/summarize", {"document_id": d["id"], "style": "short"}).json()
        self.assertGreater(r["parts"], 1); self.assertEqual(len(calls), r["parts"] + 1)

    def test_quiz_validation_and_hidden_answers(self):
        d = self.uploaded()
        bad = [{"question": "Bad one here?", "options": ["a", "a", "b", "c"], "answer_index": 0}, {"question": "Idx?", "options": list("abcd"), "answer_index": 9}]
        with llm(lambda s, p, json_mode=False: json.dumps({"questions": bad + [GOOD_Q]})):
            r = self.post("/api/quiz/generate", {"document_id": d["id"], "count": 3, "difficulty": "easy"}).json()
        self.assertEqual(len(r["questions"]), 1)
        self.assertNotIn("answer_index", r["questions"][0]); self.assertNotIn("explanation", r["questions"][0])
        a = self.post("/api/quiz/answer", {"quiz_id": r["quiz_id"], "question_index": 0, "choice": 2}).json()
        self.assertFalse(a["correct"]); self.assertEqual(a["correct_index"], 0); self.assertTrue(a["explanation"])
        self.assertEqual(self.post("/api/quiz/answer", {"quiz_id": "nope", "question_index": 0, "choice": 0}).status_code, 404)
        with llm(lambda s, p, json_mode=False: json.dumps({"questions": bad})):
            self.assertEqual(self.post("/api/quiz/generate", {"document_id": d["id"], "count": 2}).status_code, 502)
        with llm(lambda s, p, json_mode=False: "not json at all"):
            self.assertEqual(self.post("/api/quiz/generate", {"document_id": d["id"], "count": 2}).status_code, 502)

    def test_flashcards(self):
        d = self.uploaded()
        cards = {"flashcards": [{"question": "What is photosynthesis?", "answer": "Converting light to energy", "page": 1}, {"question": "x"}]}
        with llm(lambda s, p, json_mode=False: json.dumps(cards)):
            self.assertEqual(len(self.post("/api/flashcards/generate", {"document_id": d["id"], "count": 2}).json()["flashcards"]), 1)
        with llm(lambda s, p, json_mode=False: "[]"):
            self.assertEqual(self.post("/api/flashcards/generate", {"document_id": d["id"], "count": 2}).status_code, 502)

    def test_exam_dashboard_settings(self):
        d = self.uploaded()
        with llm(lambda s, p, json_mode=False: "Q1 ..."):
            self.assertIn("not guaranteed", self.post("/api/exam/generate", {"document_id": d["id"], "kind": "short"}).json()["note"])
            self.assertEqual(self.post("/api/exam/generate", {"document_id": d["id"], "kind": "bad"}).status_code, 400)
        dash = self.client.get("/api/dashboard").json()
        self.assertEqual(dash["document_count"], 1); self.assertEqual(dash["recent_documents"][0]["name"], "bio.pdf")
        s = self.client.get("/api/settings").json()
        self.assertTrue(s["llm_configured"]); self.assertNotIn("test-key", json.dumps(s))
        self.assertTrue(self.client.delete("/api/data").json()["cleared"])
        self.assertEqual(self.client.get("/api/documents").json()["documents"], [])
