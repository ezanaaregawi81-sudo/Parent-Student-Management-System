import json
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.auth_utils import ensure_password_fits, hash_password, require_roles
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
from app.schemas import CourseName, GradeLevel, NewPassword, OptionalLongText, PersonName, Subject, Username

router = APIRouter(prefix="/api/admin", tags=["Admin & Principal Portal"])

principal_only = require_roles([UserRole.ADMIN_PRINCIPAL])


class UserCreateRequest(BaseModel):
    username: Username
    full_name: PersonName
    email: EmailStr
    role: UserRole
    temporary_password: NewPassword
    grade_level: Optional[GradeLevel] = None
    parent_id: Optional[int] = None


class UserUpdateRequest(BaseModel):
    full_name: Optional[PersonName] = None
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = None
    grade_level: Optional[GradeLevel] = None
    parent_id: Optional[int] = None


class PasswordResetRequest(BaseModel):
    temporary_password: NewPassword


class CourseRequest(BaseModel):
    name: CourseName
    subject: Subject
    grade_level: GradeLevel
    teacher_id: Optional[int] = None


class EnrollmentRequest(BaseModel):
    student_id: int


class ReturnNoteRequest(BaseModel):
    note: Optional[OptionalLongText] = None


def serialize_user(user: User) -> dict:
    profile = user.student_profile
    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role.value,
        "is_active": user.is_active,
        "must_change_password": user.must_change_password,
        "student": (
            {
                "student_id": profile.id,
                "grade_level": profile.grade_level,
                "parent_id": profile.parent_id,
                "parent_name": profile.parent.full_name if profile.parent else None,
            }
            if profile
            else None
        ),
    }


def serialize_course(course: Course) -> dict:
    return {
        "id": course.id,
        "name": course.name,
        "subject": course.subject,
        "grade_level": course.grade_level,
        "teacher_id": course.teacher_id,
        "teacher_name": course.teacher.full_name if course.teacher else None,
        "student_count": len(course.student_enrollments),
    }


def get_user_or_404(db: Session, user_id: int) -> User:
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"User with ID {user_id} not found.")
    return user


def get_course_or_404(db: Session, course_id: int) -> Course:
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail=f"Course with ID {course_id} not found.")
    return course


def ensure_email_available(db: Session, email: str, exclude_user_id: Optional[int] = None) -> None:
    query = db.query(User).filter(func.lower(User.email) == email.lower())
    if exclude_user_id is not None:
        query = query.filter(User.id != exclude_user_id)
    if query.first():
        raise HTTPException(status_code=409, detail="That email address is already in use.")


def validate_parent(db: Session, parent_id: Optional[int]) -> None:
    if parent_id is None:
        return
    parent = db.query(User).filter(User.id == parent_id).first()
    if not parent or parent.role != UserRole.PARENT:
        raise HTTPException(status_code=400, detail="The selected guardian is not a parent account.")


def validate_teacher(db: Session, teacher_id: Optional[int]) -> None:
    if teacher_id is None:
        return
    teacher = db.query(User).filter(User.id == teacher_id).first()
    if not teacher or teacher.role != UserRole.TEACHER or not teacher.is_active:
        raise HTTPException(status_code=400, detail="The selected teacher is not an active teacher account.")


@router.get("/users")
def list_users(
    role: Optional[UserRole] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    query = db.query(User)
    if role is not None:
        query = query.filter(User.role == role)
    users = query.order_by(User.role, User.full_name).all()
    return [serialize_user(user) for user in users]


@router.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(
    data: UserCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    ensure_password_fits(data.temporary_password)
    if db.query(User).filter(func.lower(User.username) == data.username.lower()).first():
        raise HTTPException(status_code=409, detail="That username is already taken.")
    ensure_email_available(db, data.email)

    if data.role == UserRole.STUDENT:
        if not data.grade_level:
            raise HTTPException(status_code=400, detail="Students need a grade level.")
        validate_parent(db, data.parent_id)
    elif data.grade_level is not None or data.parent_id is not None:
        raise HTTPException(status_code=400, detail="Grade level and guardian only apply to students.")

    user = User(
        username=data.username,
        full_name=data.full_name,
        email=data.email,
        role=data.role,
        password_hash=hash_password(data.temporary_password),
        must_change_password=True,
    )
    db.add(user)
    db.flush()
    if data.role == UserRole.STUDENT:
        db.add(StudentProfile(user_id=user.id, parent_id=data.parent_id, grade_level=data.grade_level))
    db.commit()
    db.refresh(user)
    return serialize_user(user)


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    data: UserUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    user = get_user_or_404(db, user_id)
    provided = data.model_fields_set

    if "full_name" in provided and data.full_name:
        user.full_name = data.full_name
    if "email" in provided and data.email:
        ensure_email_available(db, data.email, exclude_user_id=user.id)
        user.email = data.email
    if "is_active" in provided and data.is_active is not None:
        if user.id == current_user.id and not data.is_active:
            raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")
        if user.is_active and not data.is_active:
            user.token_version += 1
        user.is_active = data.is_active

    if {"grade_level", "parent_id"} & provided:
        profile = user.student_profile
        if profile is None:
            raise HTTPException(status_code=400, detail="Grade level and guardian only apply to students.")
        if "grade_level" in provided and data.grade_level:
            profile.grade_level = data.grade_level
        if "parent_id" in provided:
            validate_parent(db, data.parent_id)
            profile.parent_id = data.parent_id

    db.commit()
    db.refresh(user)
    return serialize_user(user)


@router.post("/users/{user_id}/reset-password")
def reset_password(
    user_id: int,
    data: PasswordResetRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    ensure_password_fits(data.temporary_password)
    user = get_user_or_404(db, user_id)
    user.password_hash = hash_password(data.temporary_password)
    user.must_change_password = True
    user.token_version += 1
    db.commit()
    return {"message": f"Temporary password set for {user.full_name}.", "id": user.id}


@router.get("/courses")
def list_courses(
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    courses = db.query(Course).order_by(Course.grade_level, Course.name).all()
    return [serialize_course(course) for course in courses]


@router.post("/courses", status_code=status.HTTP_201_CREATED)
def create_course(
    data: CourseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    validate_teacher(db, data.teacher_id)
    course = Course(
        name=data.name,
        subject=data.subject,
        grade_level=data.grade_level,
        teacher_id=data.teacher_id,
    )
    db.add(course)
    db.commit()
    db.refresh(course)
    return serialize_course(course)


@router.put("/courses/{course_id}")
def update_course(
    course_id: int,
    data: CourseRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    course = get_course_or_404(db, course_id)
    validate_teacher(db, data.teacher_id)
    course.name = data.name
    course.subject = data.subject
    course.grade_level = data.grade_level
    course.teacher_id = data.teacher_id
    db.commit()
    db.refresh(course)
    return serialize_course(course)


@router.delete("/courses/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_course(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    db.delete(get_course_or_404(db, course_id))
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/courses/{course_id}/students")
def list_course_students(
    course_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    course = get_course_or_404(db, course_id)
    return [
        {
            "student_id": enrollment.student.id,
            "full_name": enrollment.student.user.full_name if enrollment.student.user else "",
            "grade_level": enrollment.student.grade_level,
        }
        for enrollment in course.student_enrollments
    ]


@router.post("/courses/{course_id}/students", status_code=status.HTTP_201_CREATED)
def enroll_student(
    course_id: int,
    data: EnrollmentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    course = get_course_or_404(db, course_id)
    student = db.query(StudentProfile).filter(StudentProfile.id == data.student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail=f"Student profile with ID {data.student_id} not found.")
    existing = (
        db.query(CourseEnrollment)
        .filter(CourseEnrollment.course_id == course.id, CourseEnrollment.student_id == student.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="That student is already enrolled in this course.")
    db.add(CourseEnrollment(course_id=course.id, student_id=student.id))
    db.commit()
    return {"course_id": course.id, "student_id": student.id}


@router.delete("/courses/{course_id}/students/{student_id}", status_code=status.HTTP_204_NO_CONTENT)
def unenroll_student(
    course_id: int,
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    enrollment = (
        db.query(CourseEnrollment)
        .filter(CourseEnrollment.course_id == course_id, CourseEnrollment.student_id == student_id)
        .first()
    )
    if not enrollment:
        raise HTTPException(status_code=404, detail="That student is not enrolled in this course.")
    db.delete(enrollment)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/discipline-queue")
def get_discipline_queue(
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    pending_reviews = (
        db.query(DisciplineReview)
        .filter(DisciplineReview.status == DisciplineStatus.PENDING_ADMIN_REVIEW)
        .order_by(DisciplineReview.incident_date)
        .all()
    )
    return [
        {
            "id": review.id,
            "student_id": review.student_id,
            "student_name": review.student.user.full_name if review.student and review.student.user else "Unknown Student",
            "grade_level": review.student.grade_level if review.student else "",
            "logged_by_teacher_id": review.logged_by_teacher_id,
            "teacher_name": review.teacher.full_name if review.teacher else "Unknown Teacher",
            "incident_date": str(review.incident_date),
            "category": review.category,
            "description": review.description,
            "status": review.status.value,
        }
        for review in pending_reviews
    ]


def get_review_or_404(db: Session, review_id: int) -> DisciplineReview:
    review = db.query(DisciplineReview).filter(DisciplineReview.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail=f"Discipline review with ID {review_id} not found.")
    return review


@router.patch("/discipline/{review_id}/approve")
def approve_discipline_review(
    review_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    review = get_review_or_404(db, review_id)

    if review.status == DisciplineStatus.APPROVED_PUBLISHED:
        return {
            "message": "Discipline review is already published.",
            "id": review.id,
            "status": review.status.value,
        }
    if review.status != DisciplineStatus.PENDING_ADMIN_REVIEW:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only discipline reviews pending admin review can be published.",
        )

    review.status = DisciplineStatus.APPROVED_PUBLISHED
    review.admin_note = None
    db.commit()
    db.refresh(review)

    return {
        "message": "Discipline review approved and published.",
        "discipline_review": {
            "id": review.id,
            "student_id": review.student_id,
            "student_name": review.student.user.full_name if review.student and review.student.user else "",
            "category": review.category,
            "status": review.status.value,
        },
    }


@router.patch("/discipline/{review_id}/reject")
def return_discipline_review(
    review_id: int,
    data: Optional[ReturnNoteRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    review = get_review_or_404(db, review_id)
    if review.status != DisciplineStatus.PENDING_ADMIN_REVIEW:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only discipline reviews pending admin review can be returned.",
        )
    review.status = DisciplineStatus.DRAFT
    review.admin_note = (data.note if data else None) or None
    db.commit()
    return {"id": review.id, "status": review.status.value, "admin_note": review.admin_note}


@router.get("/report-card-queue")
def get_report_card_queue(
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    pending_cards = (
        db.query(ReportCard)
        .filter(ReportCard.status == ReportCardStatus.TEACHER_SUBMITTED)
        .all()
    )
    return [
        {
            "id": card.id,
            "student_id": card.student_id,
            "student_name": card.student.user.full_name if card.student and card.student.user else "Unknown Student",
            "grade_level": card.student.grade_level if card.student else "",
            "term": card.term,
            "subject": card.subject,
            "grade": card.grade,
            "teacher_comments": card.teacher_comments,
        }
        for card in pending_cards
    ]


def get_report_card_or_404(db: Session, report_card_id: int) -> ReportCard:
    report_card = db.query(ReportCard).filter(ReportCard.id == report_card_id).first()
    if not report_card:
        raise HTTPException(status_code=404, detail=f"Report card with ID {report_card_id} not found.")
    return report_card


@router.patch("/report-card/{report_card_id}/approve")
def approve_report_card(
    report_card_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    report_card = get_report_card_or_404(db, report_card_id)
    if report_card.status == ReportCardStatus.ADMIN_APPROVED:
        return {"id": report_card.id, "status": report_card.status.value}
    if report_card.status != ReportCardStatus.TEACHER_SUBMITTED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only teacher-submitted report cards can be approved.",
        )

    report_card.status = ReportCardStatus.ADMIN_APPROVED
    db.commit()
    db.refresh(report_card)
    return {"id": report_card.id, "status": report_card.status.value}


@router.patch("/report-card/{report_card_id}/reject")
def reject_report_card(
    report_card_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    report_card = get_report_card_or_404(db, report_card_id)
    if report_card.status != ReportCardStatus.TEACHER_SUBMITTED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only teacher-submitted report cards can be returned for revision.",
        )

    report_card.status = ReportCardStatus.DRAFT
    db.commit()
    return {"id": report_card.id, "status": report_card.status.value}


@router.get("/bio-change-requests")
def get_bio_change_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    students_with_requests = (
        db.query(StudentProfile)
        .filter(StudentProfile.pending_bio_changes.isnot(None))
        .all()
    )

    formatted_requests = []
    for student in students_with_requests:
        try:
            requested_changes = json.loads(student.pending_bio_changes)
        except (json.JSONDecodeError, TypeError):
            requested_changes = None

        formatted_requests.append(
            {
                "student_id": student.id,
                "current_full_name": student.user.full_name if student.user else "",
                "current_email": student.user.email if student.user else "",
                "grade_level": student.grade_level,
                "requested_changes": requested_changes,
            }
        )

    return formatted_requests


def get_pending_bio_student(db: Session, student_id: int) -> StudentProfile:
    student = db.query(StudentProfile).filter(StudentProfile.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail=f"Student profile with ID {student_id} not found.")
    if not student.pending_bio_changes:
        raise HTTPException(status_code=400, detail="This student has no pending profile change request.")
    return student


@router.patch("/bio-change/{student_id}/approve")
def approve_bio_change(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    student = get_pending_bio_student(db, student_id)

    try:
        requested_changes = json.loads(student.pending_bio_changes)
    except (json.JSONDecodeError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Stored pending change data is invalid and cannot be applied.",
        )
    if not isinstance(requested_changes, dict):
        raise HTTPException(status_code=400, detail="Stored pending change data is invalid and cannot be applied.")

    if student.user:
        new_email = requested_changes.get("email")
        if new_email:
            ensure_email_available(db, new_email, exclude_user_id=student.user.id)
            student.user.email = new_email
        if requested_changes.get("full_name"):
            student.user.full_name = requested_changes["full_name"]

    student.pending_bio_changes = None
    db.commit()
    db.refresh(student)

    return {
        "message": "Profile change approved and applied.",
        "student_id": student.id,
        "full_name": student.user.full_name if student.user else "",
        "email": student.user.email if student.user else "",
    }


@router.patch("/bio-change/{student_id}/reject")
def reject_bio_change(
    student_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(principal_only),
):
    student = get_pending_bio_student(db, student_id)
    student.pending_bio_changes = None
    db.commit()

    return {
        "message": "Profile change request rejected.",
        "student_id": student.id,
    }
