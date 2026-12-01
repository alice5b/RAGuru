"""Settings come from environment variables / .env. The API key is never hardcoded."""
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env", override=True)


class Settings:
    def __init__(self):
        e = os.environ.get
        self.gemini_api_key = e("GEMINI_API_KEY", "").strip().strip("\"'").strip()
        self.gemini_model = e("GEMINI_MODEL", "gemini-2.5-flash")
        self.embedding_model = e("EMBEDDING_MODEL", "all-MiniLM-L6-v2")
        self.host = e("BACKEND_HOST", "127.0.0.1")
        self.port = int(e("BACKEND_PORT", "8000"))
        self.frontend_origin = e("FRONTEND_ORIGIN", "http://localhost:5173")
        self.chunk_size = int(e("CHUNK_SIZE", "900"))
        self.chunk_overlap = int(e("CHUNK_OVERLAP", "150"))
        self.top_k = int(e("TOP_K", "5"))
        self.min_relevance = float(e("MIN_RELEVANCE", "0.30"))  # minimum cosine similarity to keep a chunk
        self.max_upload_mb = int(e("MAX_UPLOAD_MB", "25"))
        self.data_dir = Path(e("RAGURU_DATA_DIR", str(BACKEND_DIR / "data")))

    @property
    def llm_configured(self):
        return bool(self.gemini_api_key)


settings = Settings()
