import os
import sys

# Ensure root directory is in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../..")))

import json
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

try:
    from backend.app.database import get_db
    from backend.app.models import (
        User,
        UserRole,
        StudentProfile,
        DisciplineReview,
        DisciplineStatus,
        ReportCard,
        ReportCardStatus,
        Course,
        CourseEnrollment,
    )
    from backend.app.auth_utils import get_current_user, require_roles
    from backend.app.routers.parent import format_course
except ImportError:
    from app.database import get_db
    from app.models import (
        User,
        UserRole,
        StudentProfile,
        DisciplineReview,
        DisciplineStatus,
        ReportCard,
        ReportCardStatus,
        Course,
        CourseEnrollment,
    )
    from app.auth_utils import get_current_user, require_roles
    from app.routers.parent import format_course

router = APIRouter(prefix="/api/student", tags=["Student Portal"])


class BioChangeRequest(BaseModel):
    full_name: str
    email: str


@router.get("/me")
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.STUDENT])),
):
    """
    Fetch the profile, report cards, and ONLY APPROVED_PUBLISHED discipline reviews
    for the currently logged-in student. Data is scoped to student_profile.user_id == current_user.id.
    """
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

    # pending_bio_changes is stored as a JSON string; return it as an object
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
    """
    Saves the student's requested profile edits into the pending_bio_changes column.
    The change is NOT applied immediately - it waits for an admin to review and approve it.
    """
    clean_name = data.full_name.strip()
    clean_email = data.email.strip()

    if not clean_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Full name cannot be empty.",
        )

    if "@" not in clean_email or "." not in clean_email.split("@")[-1]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a valid email address.",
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
    pending_data = {"full_name": clean_name, "email": clean_email}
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
    """
    Fetch the list of courses for the logged-in student's grade level, along with
    each course's teacher and their public contact info.
    """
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
