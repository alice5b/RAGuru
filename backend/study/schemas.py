from typing import List, Optional

from pydantic import BaseModel, Field, field_validator


class ChatRequest(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    conversation_id: Optional[str] = None
    document_ids: Optional[List[str]] = None

    @field_validator("question")
    @classmethod
    def strip(cls, v):
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Question is too short")
        return v


class RenameRequest(BaseModel):
    title: str = Field(min_length=1, max_length=80)


class SummarizeRequest(BaseModel):
    document_id: str
    style: str = "short"  # short | detailed | exam | beginner | points
    page_from: Optional[int] = Field(default=None, ge=1)
    page_to: Optional[int] = Field(default=None, ge=1)


class GenerateRequest(BaseModel):
    document_id: str
    count: int = Field(default=5, ge=1, le=20)
    difficulty: str = "medium"  # easy | medium | hard
    topic: Optional[str] = Field(default=None, max_length=200)


class ExamRequest(BaseModel):
    document_id: str
    kind: str = "concepts"  # concepts | short | long | revision | practice
    topic: Optional[str] = Field(default=None, max_length=200)


class AnswerRequest(BaseModel):
    quiz_id: str
    question_index: int = Field(ge=0)
    choice: int = Field(ge=0, le=3)


class QuizQuestion(BaseModel):
    question: str = Field(min_length=5)
    options: List[str]
    answer_index: int
    explanation: str = ""
    page: Optional[int] = None

    @field_validator("options")
    @classmethod
    def four(cls, v):
        v = [str(x).strip() for x in v]
        if len(v) != 4 or len(set(v)) != 4 or any(not x for x in v):
            raise ValueError("need 4 distinct non-empty options")
        return v

    @field_validator("answer_index")
    @classmethod
    def inrange(cls, v):
        if not 0 <= v <= 3:
            raise ValueError("answer_index must be 0-3")
        return v


class Flashcard(BaseModel):
    question: str = Field(min_length=3)
    answer: str = Field(min_length=1)
    page: Optional[int] = None
