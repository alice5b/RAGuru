# RAGuru API (all JSON, prefix /api)

| Method | Path | Purpose |
|---|---|---|
| GET | /health | liveness |
| GET | /dashboard | counts, recent documents, activity |
| GET | /settings | status and config (no secrets) |
| DELETE | /data | clear all data |
| POST | /documents/upload | multipart `files` (one or more PDFs); returns per-file result |
| GET | /documents?search= | list documents |
| GET | /documents/{id} | one document |
| DELETE | /documents/{id} | delete document and vectors |
| POST | /chat | `{question, conversation_id?, document_ids?}` -> `{conversation_id, answer, sources, grounded}` |
| GET | /chat/history | conversations |
| GET | /chat/{id} | conversation with messages |
| PATCH | /chat/{id} | `{title}` rename |
| DELETE | /chat/{id} | delete |
| POST | /summarize | `{document_id, style, page_from?, page_to?}` styles: short, detailed, exam, beginner, points |
| POST | /quiz/generate | `{document_id, count, difficulty, topic?}` -> `{quiz_id, questions}` (no answers) |
| POST | /quiz/answer | `{quiz_id, question_index, choice}` -> `{correct, correct_index, explanation}` |
| POST | /flashcards/generate | `{document_id, count, topic?}` |
| POST | /exam/generate | `{document_id, kind, topic?}` kinds: concepts, short, long, revision, practice |

Errors return `{"detail": "message"}` with 400 (bad input), 404, 422 (validation), 429 (Gemini rate limit), 503 (key missing), 502 (bad AI output) or 500.
Interactive docs: /docs.
