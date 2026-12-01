import os, re
from dotenv import load_dotenv
load_dotenv(".env", override=True)
k = os.environ.get("GEMINI_API_KEY", "").strip().strip("\"'")
print("key found:", bool(k), "| length:", len(k), "| starts with AIza:", k.startswith("AIza"))
from google import genai
try:
    c = genai.Client(api_key=k)
    r = c.models.generate_content(model=os.environ.get("GEMINI_MODEL", "gemini-2.5-flash"), contents="Say OK")
    print("WORKS:", r.text)
except Exception as e:
    print("FAILED:", re.sub(r"AIza[0-9A-Za-z_-]+", "[key]", str(e))[:400])
