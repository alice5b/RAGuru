from pydantic import ValidationError

from study import metadata
from study.schemas import Flashcard
from study.services import llm_service
from study.services.quiz_service import _extract_list
from study.services.study_service import SYSTEM, _ctx, sample_chunks


def generate_flashcards(doc_id, count, topic=None):
    chunks = sample_chunks(doc_id, topic, max(8, count))
    prompt = ("Create %d flashcards from the study material. Each has a clear question and a concise answer, using ONLY the material. "
              'Reply as JSON: {"flashcards":[{"question":"...","answer":"...","page":1}]}\n\n%s' % (count, _ctx(chunks)))
    raw = llm_service.parse_json(llm_service.generate(SYSTEM, prompt, json_mode=True))
    cards = []
    for item in _extract_list(raw, "flashcards"):
        try:
            cards.append(Flashcard(**item).model_dump())
        except (ValidationError, TypeError):
            continue
    if not cards:
        raise llm_service.LLMError("The AI did not return valid flashcards. Please try again.", 502)
    metadata.log_activity("flashcards", "Generated %d flashcards" % len(cards))
    return {"flashcards": cards}
