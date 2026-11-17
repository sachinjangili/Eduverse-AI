from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth, users, documents, assets, tutor, lessons, quizzes, learning, classrooms
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(documents.router, prefix="/documents", tags=["Documents"])
api_router.include_router(assets.router, prefix="/assets", tags=["Visual & Formula Assets"])
api_router.include_router(tutor.router, prefix="/tutor", tags=["AI Tutor & RAG"])
api_router.include_router(lessons.router, prefix="/lessons", tags=["Learning Studio & Video"])
api_router.include_router(quizzes.router, prefix="/quizzes", tags=["Assessments"])
api_router.include_router(learning.router, prefix="/learning", tags=["Adaptive Learning & BKT"])
api_router.include_router(classrooms.router, prefix="/classrooms", tags=["Teacher & Classrooms"])
