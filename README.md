# RAGuru - AI Study Engine

Upload your PDFs, then chat with them, summarize them, and generate quizzes, flashcards and exam plans.
Answers come from your own documents (real RAG), with page citations.

Stack: React + TypeScript (Vite) frontend, Django backend, PyMuPDF, Sentence Transformers,
ChromaDB, and Google Gemini (google-genai). The look is a washi paper, red sun and sakura style. English only.

## Setup (two terminals)

You need Python 3.10 to 3.12 and Node.js 18+.

Terminal 1, backend:

    cd backend
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    cp .env.example .env
    # open backend/.env and put your key after GEMINI_API_KEY=
    python manage.py migrate
    python manage.py runserver

Terminal 2, frontend:

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173

Or use the helper scripts: `./start-backend.sh` and `./start-frontend.sh`.

The first backend run downloads PyTorch and the embedding model (large, a few minutes).

## Gemini key

Get a key at https://aistudio.google.com/apikey. Put it only in `backend/.env` as `GEMINI_API_KEY=...`,
then restart the backend. Never commit or share `.env`. The key is never hardcoded or sent to the browser.
Without a key, uploading and searching still work, and AI features show a clear "add your key" message.

## Features

Dashboard, Upload (PDF), AI Chat with citations, Summarizer, Quiz, Flashcards, Exam Preparation,
My Documents, Chat History, Settings.

## Tests

    cd backend && python manage.py test      # 14 backend tests, the LLM is mocked
    cd frontend && npm test && npm run build

## Honest notes

- Tested: backend tests, frontend type check, build and unit test, and a browser run through all pages with a mocked Gemini.
- Not tested: live Gemini answers (needs your key), a fresh install on macOS.
- Tailwind CSS is not used; the styling is hand-written CSS.
- Scanned PDFs without text are not supported (no OCR).
- Data is stored in `backend/data` (SQLite + Chroma) and is not part of the repo.

Docs: `docs/architecture.md`, `docs/api.md`, `docs/project_workflow.md`.
