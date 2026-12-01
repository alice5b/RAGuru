"""MCQ generation with validation. Correct answers stay on the server until the student answers."""
from pydantic import ValidationError

from study import metadata
from study.schemas import QuizQuestion
from study.services import llm_service
from study.services.study_service import SYSTEM, _ctx, sample_chunks


def _extract_list(data, key):
    if isinstance(data, dict):
        data = data.get(key) or next((v for v in data.values() if isinstance(v, list)), [])
    return data if isinstance(data, list) else []


def generate_quiz(doc_id, count, difficulty, topic=None):
    chunks = sample_chunks(doc_id, topic, max(8, count * 2))
    prompt = (
        "Create %d %s-difficulty multiple-choice questions from the study material. Each must have exactly 4 distinct options, "
        "one correct answer, and a short explanation. Use ONLY the material. Reply as JSON: "
        '{"questions":[{"question":"...","options":["a","b","c","d"],"answer_index":0,"explanation":"...","page":1}]}\n\n%s'
        % (count, difficulty, _ctx(chunks))
    )
    raw = llm_service.parse_json(llm_service.generate(SYSTEM, prompt, json_mode=True))
    questions = []
    for item in _extract_list(raw, "questions"):
        try:
            questions.append(QuizQuestion(**item).model_dump())
        except (ValidationError, TypeError):
            continue  # drop invalid questions instead of showing them
    if not questions:
        raise llm_service.LLMError("The AI did not return valid quiz questions. Please try again.", 502)
    quiz_id = metadata.save_quiz({"document_id": doc_id, "questions": questions})
    public = [{"question": x["question"], "options": x["options"], "page": x["page"]} for x in questions]
    metadata.log_activity("quiz", "Generated a %d-question quiz" % len(questions))
    return {"quiz_id": quiz_id, "questions": public}


def check_answer(quiz_id, index, choice):
    quiz = metadata.load_quiz(quiz_id)
    if not quiz or index >= len(quiz["questions"]):
        raise KeyError("Quiz or question not found.")
    qn = quiz["questions"][index]
    return {"correct": choice == qn["answer_index"], "correct_index": qn["answer_index"], "explanation": qn["explanation"]}
