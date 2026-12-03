import json
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth_utils import require_roles
from app.database import get_db
from app.models import (
    Course,
    CourseEnrollment,
    DisciplineReview,
    DisciplineStatus,
    ReportCard,
    ReportCardStatus,
    StudentProfile,
    User,
    UserRole,
)
from app.routers.parent import format_course
from app.schemas import PersonName

router = APIRouter(prefix="/api/student", tags=["Student Portal"])


class BioChangeRequest(BaseModel):
    full_name: PersonName
    email: EmailStr


@router.get("/me")
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.STUDENT])),
):
    student_profile = (
        db.query(StudentProfile)
        .filter(StudentProfile.user_id == current_user.id)
        .first()
    )

    if not student_profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found for this account.",
        )

    report_cards = (
        db.query(ReportCard)
        .filter(
            ReportCard.student_id == student_profile.id,
            ReportCard.status == ReportCardStatus.ADMIN_APPROVED,
        )
        .all()
    )

    formatted_report_cards = [
        {
            "id": rc.id,
            "term": rc.term,
            "subject": rc.subject,
            "grade": rc.grade,
            "teacher_comments": rc.teacher_comments,
            "status": rc.status.value,
        }
        for rc in report_cards
    ]

    # Students only see discipline reviews the principal has published
    discipline_reviews = (
        db.query(DisciplineReview)
        .filter(
            DisciplineReview.student_id == student_profile.id,
            DisciplineReview.status == DisciplineStatus.APPROVED_PUBLISHED,
        )
        .all()
    )

    formatted_discipline_reviews = [
        {
            "id": dr.id,
            "incident_date": str(dr.incident_date),
            "category": dr.category,
            "description": dr.description,
            "logged_by_teacher": dr.teacher.full_name if dr.teacher else "Teacher",
            "status": dr.status.value,
        }
        for dr in discipline_reviews
    ]

    pending_changes = None
    if student_profile.pending_bio_changes:
        try:
            pending_changes = json.loads(student_profile.pending_bio_changes)
        except (json.JSONDecodeError, TypeError):
            pending_changes = None

    return {
        "student": {
            "student_id": student_profile.id,
            "full_name": current_user.full_name,
            "email": current_user.email,
            "grade_level": student_profile.grade_level,
            "pending_bio_changes": pending_changes,
        },
        "report_cards": formatted_report_cards,
        "discipline_reviews": formatted_discipline_reviews,
    }


@router.patch("/bio-change")
def request_bio_change(
    data: BioChangeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.STUDENT])),
):
    email_taken = (
        db.query(User)
        .filter(func.lower(User.email) == data.email.lower(), User.id != current_user.id)
        .first()
    )
    if email_taken:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="That email address is already used by another account.",
        )

    student_profile = (
        db.query(StudentProfile)
        .filter(StudentProfile.user_id == current_user.id)
        .first()
    )

    if not student_profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found for this account.",
        )

    # Held as JSON until a principal approves or rejects the request
    pending_data = {"full_name": data.full_name, "email": data.email}
    student_profile.pending_bio_changes = json.dumps(pending_data)

    db.commit()
    db.refresh(student_profile)

    return {
        "message": "Your profile changes have been submitted and are pending admin approval.",
        "pending_bio_changes": pending_data,
    }


@router.get("/courses")
def get_my_courses(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.STUDENT])),
):
    student_profile = (
        db.query(StudentProfile)
        .filter(StudentProfile.user_id == current_user.id)
        .first()
    )

    if not student_profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Student profile not found for this account.",
        )

    courses = (
        db.query(Course)
        .join(CourseEnrollment, CourseEnrollment.course_id == Course.id)
        .filter(CourseEnrollment.student_id == student_profile.id)
        .all()
    )

    return [format_course(c) for c in courses]
