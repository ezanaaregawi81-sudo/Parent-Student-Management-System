from datetime import date
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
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
    TeacherProfile,
    User,
    UserRole,
)
from app.schemas import Category, Grade, LongText, OptionalLongText, Phone, Subject, Term

router = APIRouter(prefix="/api/teacher", tags=["Teacher Portal"])

teacher_only = require_roles([UserRole.TEACHER])


def teacher_has_course(
    db: Session,
    teacher_id: int,
    student: StudentProfile,
    subject: Optional[str] = None,
) -> bool:
    query = (
        db.query(Course.id)
        .join(CourseEnrollment, CourseEnrollment.course_id == Course.id)
        .filter(
            Course.teacher_id == teacher_id,
            CourseEnrollment.student_id == student.id,
        )
    )
    if subject is not None:
        query = query.filter(func.lower(Course.subject) == subject.strip().lower())
    return query.first() is not None


class DisciplineCreateRequest(BaseModel):
    student_id: int
    category: Category
    description: LongText
    incident_date: Optional[date] = None
    status: Literal["DRAFT", "PENDING_ADMIN_REVIEW"] = "DRAFT"


class DisciplineUpdateRequest(BaseModel):
    category: Category
    description: LongText
    incident_date: date


class ReportCardUpsertRequest(BaseModel):
    student_id: int
    term: Term
    subject: Subject
    grade: Grade
    teacher_comments: Optional[OptionalLongText] = None


class TeacherProfileUpdateRequest(BaseModel):
    phone: Phone
    contact_email: Optional[EmailStr] = None
    bio: Optional[OptionalLongText] = None


def serialize_discipline(review: DisciplineReview) -> dict:
    return {
        "id": review.id,
        "student_id": review.student_id,
        "student_name": review.student.user.full_name if review.student and review.student.user else "",
        "category": review.category,
        "description": review.description,
        "incident_date": str(review.incident_date),
        "status": review.status.value,
        "admin_note": review.admin_note,
    }


def ensure_not_future(incident_date: date) -> None:
    if incident_date > date.today():
        raise HTTPException(status_code=400, detail="The incident date cannot be in the future.")


def get_own_review(db: Session, teacher: User, review_id: int) -> DisciplineReview:
    review = (
        db.query(DisciplineReview)
        .filter(DisciplineReview.id == review_id, DisciplineReview.logged_by_teacher_id == teacher.id)
        .first()
    )
    if not review:
        raise HTTPException(status_code=404, detail=f"Discipline note with ID {review_id} not found.")
    return review


def get_own_draft(db: Session, teacher: User, review_id: int) -> DisciplineReview:
    review = get_own_review(db, teacher, review_id)
    if review.status != DisciplineStatus.DRAFT:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only draft notes can be changed. This note is already with the principal.",
        )
    return review


@router.get("/my-students")
def get_teacher_students(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.TEACHER, UserRole.ADMIN_PRINCIPAL])),
):
    students_query = db.query(StudentProfile)
    if current_user.role == UserRole.TEACHER:
        students_query = (
            students_query.join(
                CourseEnrollment,
                CourseEnrollment.student_id == StudentProfile.id,
            )
            .join(
                Course,
                Course.id == CourseEnrollment.course_id,
            )
            .filter(Course.teacher_id == current_user.id)
            .distinct()
        )
    students = students_query.all()

    return [
        {
            "student_id": student.id,
            "user_id": student.user_id,
            "full_name": student.user.full_name if student.user else "Unknown Student",
            "email": student.user.email if student.user else "",
            "grade_level": student.grade_level,
            "parent_name": student.parent.full_name if student.parent else "No Parent Linked",
            "parent_email": student.parent.email if student.parent else "",
        }
        for student in students
    ]


@router.get("/discipline")
def list_my_discipline_notes(
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    reviews = (
        db.query(DisciplineReview)
        .filter(DisciplineReview.logged_by_teacher_id == current_user.id)
        .order_by(DisciplineReview.incident_date.desc(), DisciplineReview.id.desc())
        .all()
    )
    return [serialize_discipline(review) for review in reviews]


@router.post("/discipline")
def create_discipline_review(
    data: DisciplineCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    student = db.query(StudentProfile).filter(StudentProfile.id == data.student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student profile with ID {data.student_id} not found.",
        )

    if not teacher_has_course(db, current_user.id, student):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You may only log incidents for students enrolled in your courses.",
        )

    incident_date = data.incident_date or date.today()
    ensure_not_future(incident_date)

    new_log = DisciplineReview(
        student_id=data.student_id,
        logged_by_teacher_id=current_user.id,
        incident_date=incident_date,
        category=data.category,
        description=data.description,
        status=DisciplineStatus(data.status),
    )

    db.add(new_log)
    db.commit()
    db.refresh(new_log)

    return {
        "message": "Discipline review log created successfully.",
        "discipline_review": {**serialize_discipline(new_log), "logged_by_teacher": current_user.full_name},
    }


@router.put("/discipline/{review_id}")
def update_discipline_draft(
    review_id: int,
    data: DisciplineUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    review = get_own_draft(db, current_user, review_id)
    ensure_not_future(data.incident_date)
    review.category = data.category
    review.description = data.description
    review.incident_date = data.incident_date
    db.commit()
    db.refresh(review)
    return serialize_discipline(review)


@router.patch("/discipline/{review_id}/submit")
def submit_discipline_draft(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    review = get_own_draft(db, current_user, review_id)
    if not teacher_has_course(db, current_user.id, review.student):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This student is no longer enrolled in any of your courses.",
        )
    review.status = DisciplineStatus.PENDING_ADMIN_REVIEW
    db.commit()
    db.refresh(review)
    return serialize_discipline(review)


@router.delete("/discipline/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_discipline_draft(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    db.delete(get_own_draft(db, current_user, review_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/report-cards")
def list_my_report_cards(
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    cards = (
        db.query(ReportCard)
        .join(CourseEnrollment, CourseEnrollment.student_id == ReportCard.student_id)
        .join(Course, Course.id == CourseEnrollment.course_id)
        .filter(
            Course.teacher_id == current_user.id,
            func.lower(Course.subject) == func.lower(ReportCard.subject),
        )
        .distinct()
        .order_by(ReportCard.term, ReportCard.subject)
        .all()
    )
    return [
        {
            "id": card.id,
            "student_id": card.student_id,
            "student_name": card.student.user.full_name if card.student and card.student.user else "",
            "term": card.term,
            "subject": card.subject,
            "grade": card.grade,
            "teacher_comments": card.teacher_comments,
            "status": card.status.value,
        }
        for card in cards
    ]


@router.post("/report-card")
def submit_report_card(
    data: ReportCardUpsertRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    student = db.query(StudentProfile).filter(StudentProfile.id == data.student_id).first()
    if not student:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Student profile with ID {data.student_id} not found.",
        )

    if not teacher_has_course(db, current_user.id, student, data.subject):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You may only submit grades for subjects you teach to that student.",
        )

    def find_existing():
        return (
            db.query(ReportCard)
            .filter(
                ReportCard.student_id == data.student_id,
                ReportCard.term == data.term,
                ReportCard.subject == data.subject,
            )
            .first()
        )

    # Upsert: one report card per student, term and subject
    report_card = find_existing()
    if report_card is None:
        report_card = ReportCard(student_id=data.student_id, term=data.term, subject=data.subject)
        db.add(report_card)
    report_card.grade = data.grade
    report_card.teacher_comments = data.teacher_comments or None
    report_card.status = ReportCardStatus.TEACHER_SUBMITTED
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        report_card = find_existing()
        if report_card is None:
            raise
        report_card.grade = data.grade
        report_card.teacher_comments = data.teacher_comments or None
        report_card.status = ReportCardStatus.TEACHER_SUBMITTED
        db.commit()
    db.refresh(report_card)

    return {
        "message": "Report card submitted successfully.",
        "report_card": {
            "id": report_card.id,
            "student_id": report_card.student_id,
            "student_name": student.user.full_name if student.user else "",
            "term": report_card.term,
            "subject": report_card.subject,
            "grade": report_card.grade,
            "teacher_comments": report_card.teacher_comments,
            "status": report_card.status.value,
        },
    }


@router.get("/my-profile")
def get_my_teacher_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    profile = (
        db.query(TeacherProfile)
        .filter(TeacherProfile.user_id == current_user.id)
        .first()
    )

    if not profile:
        return {"phone": None, "contact_email": None, "bio": None}

    return {
        "phone": profile.phone,
        "contact_email": profile.contact_email,
        "bio": profile.bio,
    }


@router.put("/my-profile")
def update_my_teacher_profile(
    data: TeacherProfileUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(teacher_only),
):
    profile = (
        db.query(TeacherProfile)
        .filter(TeacherProfile.user_id == current_user.id)
        .first()
    )
    if profile is None:
        profile = TeacherProfile(user_id=current_user.id)
        db.add(profile)

    profile.phone = data.phone
    profile.contact_email = data.contact_email or None
    profile.bio = data.bio or None

    db.commit()
    db.refresh(profile)

    return {
        "message": "Profile updated successfully.",
        "phone": profile.phone,
        "contact_email": profile.contact_email,
        "bio": profile.bio,
    }
