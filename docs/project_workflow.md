# RAGuru workflow (for explaining to faculty)

1. Student uploads a PDF. 2. The text is extracted page by page. 3. Text is split into overlapping chunks. 4. Each chunk is turned into an embedding. 5. Chunks and embeddings are stored in ChromaDB with document name and page. 6. Student asks a question. 7. The question is embedded and the most similar chunks are retrieved. 8. The chunks and question are sent to Gemini with strict grounding instructions. 9. The answer is shown with the source pages. 10. If nothing relevant is found, the system says so instead of guessing.

Difference from a plain chatbot: the model only sees passages retrieved from the student's own documents, and the app shows where they came from.
Implemented: upload, extraction, chunking, embeddings, vector search, grounded answers, sources, summaries, quizzes, flashcards, exam practice, chat history. Not claimed: any accuracy figure (no evaluation was run).
