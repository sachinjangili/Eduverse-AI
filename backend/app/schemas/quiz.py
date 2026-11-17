from typing import List, Optional, Any, Dict
from datetime import datetime
from pydantic import BaseModel, Field


class QuizCreateRequest(BaseModel):
    document_id: str
    chapter_id: Optional[str] = None
    question_count: int = Field(default=5, ge=1, le=20)
    difficulty: str = "medium"  # easy, medium, hard
    include_numerical: bool = True


class QuestionResponse(BaseModel):
    id: str
    quiz_id: str
    concept_id: Optional[str] = None
    question_type: str  # mcq, fill_blank, true_false, numerical, short_answer
    prompt: str
    options: List[str] = []
    # Note: answer_key is omitted before submission to prevent cheating!
    source_page: int


class QuizResponse(BaseModel):
    id: str
    document_id: str
    title: str
    difficulty: str
    time_limit_minutes: int
    questions: List[QuestionResponse] = []
    created_at: datetime


class StudentAnswerItem(BaseModel):
    question_id: str
    answer: str


class QuizSubmitRequest(BaseModel):
    answers: List[StudentAnswerItem]


class QuestionResultResponse(BaseModel):
    question_id: str
    prompt: str
    student_answer: str
    correct_answer: str
    is_correct: bool
    explanation: str
    source_page: int


class QuizResultResponse(BaseModel):
    attempt_id: str
    quiz_id: str
    score: float
    max_score: float
    percentage: float
    feedback: str
    results: List[QuestionResultResponse] = []
    updated_mastery: Dict[str, float] = {}  # concept_name -> new mastery probability
