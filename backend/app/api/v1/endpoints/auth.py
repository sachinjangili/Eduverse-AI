from datetime import timedelta
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password, verify_password, create_access_token
from app.core.permissions import get_current_user
from app.database.models import User, StudentProfile, TeacherProfile, AuditLog
from app.schemas.auth import UserRegister, UserLogin, Token, UserResponse

router = APIRouter()


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(user_in: UserRegister, db: Session = Depends(get_db)):
    """Registers a student or teacher; privileged accounts require provisioning."""
    if user_in.role not in ("student", "teacher"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Choose a student or teacher account.")
    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists."
        )
        
    hashed_pwd = hash_password(user_in.password)
    user = User(
        email=user_in.email,
        password_hash=hashed_pwd,
        full_name=user_in.full_name,
        role=user_in.role,
        status="active"
    )
    db.add(user)
    db.flush()
    
    # Create profile based on role
    if user.role == "student":
        profile = StudentProfile(
            user_id=user.id,
            education_level=user_in.education_level or "Intermediate",
            grade=user_in.grade or "11",
            preferred_language=user_in.preferred_language or "en",
            explanation_language=user_in.preferred_language or "en",
            narration_language=user_in.preferred_language or "en",
            subtitle_language=user_in.preferred_language or "en",
            assessment_language=user_in.preferred_language or "en"
        )
        db.add(profile)
    elif user.role == "teacher":
        profile = TeacherProfile(
            user_id=user.id,
            institution_name="Eduverse Academy",
            specialization="General Sciences"
        )
        db.add(profile)
        
    # Audit log
    audit = AuditLog(
        actor_id=user.id,
        action="USER_REGISTERED",
        resource_type="user",
        resource_id=user.id,
        details_json={"role": user.role, "email": user.email}
    )
    db.add(audit)
    db.commit()
    db.refresh(user)
    
    access_token = create_access_token(
        data={"sub": user.id, "email": user.email, "role": user.role}
    )
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        role=user.role,
        user_id=user.id,
        full_name=user.full_name
    )


@router.post("/login", response_model=Token)
def login(login_in: UserLogin, db: Session = Depends(get_db)):
    """Authenticates a user and returns a JWT access token."""
    user = db.query(User).filter(User.email == login_in.email).first()
    if not user or not verify_password(login_in.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"}
        )
        
    if user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is suspended or inactive."
        )
        
    access_token = create_access_token(
        data={"sub": user.id, "email": user.email, "role": user.role}
    )
    
    # Audit log
    audit = AuditLog(
        actor_id=user.id,
        action="USER_LOGIN",
        resource_type="user",
        resource_id=user.id,
        details_json={"email": user.email}
    )
    db.add(audit)
    db.commit()
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        role=user.role,
        user_id=user.id,
        full_name=user.full_name
    )


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieves full profile for currently logged-in user."""
    profile = current_user.student_profile
    teacher_prof = current_user.teacher_profile
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        role=current_user.role,
        status=current_user.status,
        education_level=profile.education_level if profile else None,
        grade=profile.grade if profile else None,
        board=profile.board if profile else None,
        learning_goals=profile.learning_goals if profile else None,
        institution_name=teacher_prof.institution_name if teacher_prof else None,
        specialization=teacher_prof.specialization if teacher_prof else None,
        preferred_language=profile.preferred_language if profile else "en",
        explanation_language=profile.explanation_language if profile else "en",
        narration_language=profile.narration_language if profile else "en",
        subtitle_language=profile.subtitle_language if profile else "en",
        assessment_language=profile.assessment_language if profile else "en"
    )
