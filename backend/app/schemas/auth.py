from typing import Optional
from pydantic import BaseModel, EmailStr, Field, ConfigDict


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, description="Password must be at least 6 characters")
    full_name: str = Field(..., min_length=2)
    role: str = Field(default="student", description="Public registration role: student or teacher")
    education_level: Optional[str] = "Intermediate"
    grade: Optional[str] = "11"
    preferred_language: Optional[str] = "en"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    user_id: str
    full_name: str


class TokenData(BaseModel):
    user_id: Optional[str] = None
    role: Optional[str] = None
    email: Optional[str] = None


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    email: str
    full_name: str
    role: str
    status: str
    education_level: Optional[str] = None
    grade: Optional[str] = None
    board: Optional[str] = None
    institution_name: Optional[str] = None
    specialization: Optional[str] = None
    learning_goals: Optional[str] = None
    preferred_language: Optional[str] = "en"
    explanation_language: Optional[str] = "en"
    narration_language: Optional[str] = "en"
    subtitle_language: Optional[str] = "en"
    assessment_language: Optional[str] = "en"
