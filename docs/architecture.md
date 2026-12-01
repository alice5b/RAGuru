# RAGuru architecture

Browser (HTML/CSS/JS) -> Django (`/api/...`) -> services.

- **Ingestion**: `documents.py` validates the file, `pdf_service` extracts text per page, `chunking_service` makes overlapping chunks, `embedding_service` embeds them locally, `vector_service` writes them to ChromaDB. `metadata.py` records the document in SQLite.
- **Retrieval**: `rag_service.retrieve` embeds the question, queries ChromaDB (top-K, optional document filter), and drops chunks below `MIN_RELEVANCE`.
- **Generation**: `llm_service.generate` sends a grounded prompt to Gemini. Retrieved text is wrapped in `<context>` tags and declared untrusted (prompt injection defence).
- **Study tools**: `study_service` (summaries, exam prep), `quiz_service`, `flashcard_service` read stored chunks (or topic-retrieved chunks) and ask Gemini for text or JSON. JSON is validated with Pydantic; invalid items are dropped.
- **Storage**: ChromaDB persists vectors in `backend/data/chroma`. SQLite (`backend/data/raguru.db`) holds documents, chats, messages, quizzes and activity.
- **Deletion**: removing a document deletes its vectors first, then its metadata, so no embeddings are orphaned.
- **Quiz answers** stay on the server until the student submits an answer.
- **Errors**: custom exception handlers return plain messages, never stack traces. Details go to the server log.
