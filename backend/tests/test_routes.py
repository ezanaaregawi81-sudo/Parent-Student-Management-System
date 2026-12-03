import pytest
from fastapi.testclient import TestClient
from passlib.context import CryptContext
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from starlette.requests import Request

from app import auth_utils
from app import main as main_module
from app.auth_utils import hash_password
from app.database import Base, get_db
from app.main import app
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
from app.seed_data import seed_data

PASSWORD = "safe-test-password"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(
        "app.auth_utils.PASSWORD_CONTEXT",
        CryptContext(schemes=["bcrypt"], bcrypt__rounds=4),
    )
    auth_utils.reset_rate_limits()
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = testing_session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    monkeypatch.setattr("app.main.engine", engine)

    db = testing_session()
    users = {}
    for key, role in (
        ("principal", UserRole.ADMIN_PRINCIPAL),
        ("teacher1", UserRole.TEACHER),
        ("teacher2", UserRole.TEACHER),
        ("parent1", UserRole.PARENT),
        ("parent2", UserRole.PARENT),
        ("student1", UserRole.STUDENT),
        ("student2", UserRole.STUDENT),
    ):
        users[key] = User(
            username=key,
            password_hash=hash_password(PASSWORD),
            full_name=key.title(),
            email=f"{key}@school.example",
            role=role,
        )
    db.add_all(users.values())
    db.flush()

    student1 = StudentProfile(
        user_id=users["student1"].id,
        parent_id=users["parent1"].id,
        grade_level="10th Grade",
    )
    student2 = StudentProfile(
        user_id=users["student2"].id,
        parent_id=users["parent2"].id,
        grade_level="11th Grade",
    )
    db.add_all([student1, student2])
    db.flush()
    mathematics = Course(
        name="Algebra",
        subject="Mathematics",
        grade_level="10th Grade",
        teacher_id=users["teacher1"].id,
    )
    biology = Course(
        name="Biology",
        subject="Biology",
        grade_level="11th Grade",
        teacher_id=users["teacher1"].id,
    )
    english = Course(
        name="English",
        subject="English",
        grade_level="11th Grade",
        teacher_id=users["teacher2"].id,
    )
    db.add_all([mathematics, biology, english])
    db.flush()
    db.add_all(
        [
            CourseEnrollment(student_id=student1.id, course_id=mathematics.id),
            CourseEnrollment(student_id=student2.id, course_id=biology.id),
            CourseEnrollment(student_id=student2.id, course_id=english.id),
            ReportCard(
                student_id=student1.id,
                term="Fall 2024",
                subject="Mathematics",
                grade="A",
                status=ReportCardStatus.ADMIN_APPROVED,
            ),
            ReportCard(
                student_id=student1.id,
                term="Fall 2024",
                subject="Art",
                grade="B",
                status=ReportCardStatus.TEACHER_SUBMITTED,
            ),
            ReportCard(
                student_id=student1.id,
                term="Fall 2024",
                subject="Music",
                grade="C",
                status=ReportCardStatus.DRAFT,
            ),
            ReportCard(
                student_id=student1.id,
                term="Fall 2024",
                subject="History",
                grade="B",
                status=ReportCardStatus.TEACHER_SUBMITTED,
            ),
            DisciplineReview(
                student_id=student1.id,
                logged_by_teacher_id=users["teacher1"].id,
                category="Published",
                description="Visible record",
                status=DisciplineStatus.APPROVED_PUBLISHED,
            ),
            DisciplineReview(
                student_id=student1.id,
                logged_by_teacher_id=users["teacher1"].id,
                category="Pending",
                description="Not visible yet",
                status=DisciplineStatus.PENDING_ADMIN_REVIEW,
            ),
            DisciplineReview(
                student_id=student1.id,
                logged_by_teacher_id=users["teacher1"].id,
                category="Draft",
                description="Still a draft",
                status=DisciplineStatus.DRAFT,
            ),
        ]
    )
    db.commit()
    db.close()

    with TestClient(app) as test_client:
        yield test_client

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


def login(client, username, password=PASSWORD):
    response = client.post(
        "/token",
        json={"username": username, "password": password},
    )
    assert response.status_code == 200, response.text
    client.headers["X-CSRF-Token"] = response.json()["csrf_token"]
    return response


def test_login_uses_http_only_cookie_and_password_hash(client):
    response = login(client, "parent1")
    assert "school_access_token" in response.cookies
    assert "httponly" in response.headers["set-cookie"].lower()
    assert "access_token" not in response.json()

    account = client.get("/api/auth/me")
    assert account.status_code == 200
    assert account.json()["role"] == "PARENT"
    assert account.json()["must_change_password"] is False


def test_parent_only_sees_linked_child_and_approved_records(client):
    login(client, "parent1")

    children = client.get("/api/parent/children")
    assert [child["full_name"] for child in children.json()] == ["Student1"]

    own_records = client.get("/api/parent/child/1")
    assert own_records.status_code == 200
    assert [card["subject"] for card in own_records.json()["report_cards"]] == ["Mathematics"]
    assert [item["category"] for item in own_records.json()["discipline_reviews"]] == ["Published"]
    assert [course["subject"] for course in client.get("/api/parent/child/1/courses").json()] == [
        "Mathematics"
    ]
    assert client.get("/api/parent/child/2").status_code == 403


def test_student_only_sees_approved_records_for_self(client):
    login(client, "student1")
    profile = client.get("/api/student/me")
    assert profile.status_code == 200
    assert [card["subject"] for card in profile.json()["report_cards"]] == ["Mathematics"]
    assert [item["category"] for item in profile.json()["discipline_reviews"]] == ["Published"]
    assert client.get("/api/parent/children").status_code == 403


def test_teacher_roster_and_writes_follow_course_assignments(client):
    login(client, "teacher2")
    roster = client.get("/api/teacher/my-students")
    assert [student["full_name"] for student in roster.json()] == ["Student2"]

    unauthorized_discipline = client.post(
        "/api/teacher/discipline",
        json={"student_id": 1, "category": "Note", "description": "Out of class"},
    )
    assert unauthorized_discipline.status_code == 403

    unauthorized_grade = client.post(
        "/api/teacher/report-card",
        json={"student_id": 2, "term": "Fall 2024", "subject": "Biology", "grade": "A"},
    )
    assert unauthorized_grade.status_code == 403

    valid_grade = client.post(
        "/api/teacher/report-card",
        json={"student_id": 2, "term": "Fall 2024", "subject": "English", "grade": "A"},
    )
    assert valid_grade.status_code == 200
    assert valid_grade.json()["report_card"]["status"] == "TEACHER_SUBMITTED"
    assert [card["subject"] for card in client.get("/api/teacher/report-cards").json()] == ["English"]


def test_discipline_approval_requires_pending_review_and_csrf(client):
    login(client, "teacher1")
    created = client.post(
        "/api/teacher/discipline",
        json={
            "student_id": 1,
            "category": "Concern",
            "description": "Submitted for review",
            "status": "PENDING_ADMIN_REVIEW",
        },
    )
    assert created.status_code == 200
    pending_id = created.json()["discipline_review"]["id"]
    direct_publish = client.post(
        "/api/teacher/discipline",
        json={
            "student_id": 1,
            "category": "Concern",
            "description": "Must not bypass admin",
            "status": "APPROVED_PUBLISHED",
        },
    )
    assert direct_publish.status_code == 422

    login(client, "principal")
    assert client.patch("/api/admin/discipline/3/approve").status_code == 409
    approved = client.patch(f"/api/admin/discipline/{pending_id}/approve")
    assert approved.status_code == 200
    assert approved.json()["discipline_review"]["status"] == "APPROVED_PUBLISHED"

    client.headers.pop("X-CSRF-Token")
    rejected = client.patch(f"/api/admin/discipline/{pending_id}/approve")
    assert rejected.status_code == 403


def test_discipline_draft_round_trip_through_principal(client):
    login(client, "teacher1")
    draft = client.post(
        "/api/teacher/discipline",
        json={"student_id": 1, "category": "Tardiness", "description": "Late to first period"},
    ).json()["discipline_review"]
    assert draft["status"] == "DRAFT"

    edited = client.put(
        f"/api/teacher/discipline/{draft['id']}",
        json={"category": "Tardiness", "description": "Late twice this week", "incident_date": "2024-11-04"},
    )
    assert edited.status_code == 200
    assert edited.json()["description"] == "Late twice this week"

    submitted = client.patch(f"/api/teacher/discipline/{draft['id']}/submit")
    assert submitted.json()["status"] == "PENDING_ADMIN_REVIEW"
    assert client.put(
        f"/api/teacher/discipline/{draft['id']}",
        json={"category": "Tardiness", "description": "Too late to edit", "incident_date": "2024-11-04"},
    ).status_code == 409

    login(client, "principal")
    assert draft["id"] in [item["id"] for item in client.get("/api/admin/discipline-queue").json()]
    returned = client.patch(
        f"/api/admin/discipline/{draft['id']}/reject",
        json={"note": "Please add the dates."},
    )
    assert returned.json() == {"id": draft["id"], "status": "DRAFT", "admin_note": "Please add the dates."}

    login(client, "teacher1")
    mine = {item["id"]: item for item in client.get("/api/teacher/discipline").json()}
    assert mine[draft["id"]]["admin_note"] == "Please add the dates."
    assert client.patch(f"/api/teacher/discipline/{draft['id']}/submit").status_code == 200

    login(client, "teacher2")
    assert client.delete("/api/teacher/discipline/3").status_code == 404

    login(client, "principal")
    assert client.patch(f"/api/admin/discipline/{draft['id']}/approve").status_code == 200
    login(client, "parent1")
    categories = [item["category"] for item in client.get("/api/parent/child/1").json()["discipline_reviews"]]
    assert "Tardiness" in categories


def test_report_card_requires_admin_approval_before_visibility(client):
    login(client, "parent1")
    report_id = 2
    assert [item["subject"] for item in client.get("/api/parent/child/1").json()["report_cards"]] == ["Mathematics"]

    login(client, "principal")
    queue = client.get("/api/admin/report-card-queue")
    assert any(item["id"] == report_id for item in queue.json())
    assert client.patch("/api/admin/report-card/3/approve").status_code == 409

    approved = client.patch(f"/api/admin/report-card/{report_id}/approve")
    assert approved.status_code == 200
    assert approved.json()["status"] == "ADMIN_APPROVED"
    returned = client.patch("/api/admin/report-card/4/reject")
    assert returned.status_code == 200
    assert returned.json()["status"] == "DRAFT"

    login(client, "parent1")
    visible_subjects = {
        item["subject"] for item in client.get("/api/parent/child/1").json()["report_cards"]
    }
    assert visible_subjects == {"Mathematics", "Art"}


def test_principal_provisions_accounts_courses_and_enrollments(client):
    login(client, "principal")
    parent = client.post(
        "/api/admin/users",
        json={
            "username": "guardian3",
            "full_name": "New Guardian",
            "email": "guardian3@school.example",
            "role": "PARENT",
            "temporary_password": "temporary-pass-1",
        },
    )
    assert parent.status_code == 201, parent.text
    student = client.post(
        "/api/admin/users",
        json={
            "username": "student3",
            "full_name": "New Student",
            "email": "student3@school.example",
            "role": "STUDENT",
            "temporary_password": "temporary-pass-2",
            "grade_level": "10th Grade",
            "parent_id": parent.json()["id"],
        },
    )
    assert student.status_code == 201, student.text
    student_profile_id = student.json()["student"]["student_id"]

    duplicate = client.post(
        "/api/admin/users",
        json={
            "username": "STUDENT3",
            "full_name": "Duplicate",
            "email": "other@school.example",
            "role": "PARENT",
            "temporary_password": "temporary-pass-3",
        },
    )
    assert duplicate.status_code == 409

    course = client.post(
        "/api/admin/courses",
        json={"name": "Geometry", "subject": "Mathematics", "grade_level": "10th Grade", "teacher_id": 3},
    )
    assert course.status_code == 201, course.text
    enrolled = client.post(f"/api/admin/courses/{course.json()['id']}/students", json={"student_id": student_profile_id})
    assert enrolled.status_code == 201
    assert client.post(
        f"/api/admin/courses/{course.json()['id']}/students", json={"student_id": student_profile_id}
    ).status_code == 409

    login(client, "teacher2")
    assert "New Student" in [row["full_name"] for row in client.get("/api/teacher/my-students").json()]

    login(client, "guardian3", "temporary-pass-1")
    assert client.get("/api/parent/children").status_code == 403
    assert client.get("/api/auth/me").json()["must_change_password"] is True
    changed = client.post(
        "/api/auth/change-password",
        json={"current_password": "temporary-pass-1", "new_password": "a-better-password"},
    )
    assert changed.status_code == 200, changed.text
    client.headers["X-CSRF-Token"] = changed.json()["csrf_token"]
    assert [child["full_name"] for child in client.get("/api/parent/children").json()] == ["New Student"]


def test_logout_and_deactivation_revoke_existing_sessions(client):
    login(client, "parent1")
    old_token = client.cookies.get("school_access_token")
    assert client.post("/api/auth/logout").status_code == 200

    client.cookies.clear()
    client.cookies.set("school_access_token", old_token)
    assert client.get("/api/auth/me").status_code == 401
    client.cookies.clear()

    login(client, "parent2")
    parent2_token = client.cookies.get("school_access_token")
    login(client, "principal")
    assert client.patch("/api/admin/users/5", json={"is_active": False}).status_code == 200
    assert client.patch("/api/admin/users/1", json={"is_active": False}).status_code == 400

    client.cookies.clear()
    client.cookies.set("school_access_token", parent2_token)
    assert client.get("/api/auth/me").status_code == 401
    rejected = client.post("/token", json={"username": "parent2", "password": PASSWORD})
    assert rejected.status_code == 401


def test_password_reset_forces_a_new_password(client):
    login(client, "principal")
    reset = client.post("/api/admin/users/6/reset-password", json={"temporary_password": "short"})
    assert reset.status_code == 422
    reset = client.post("/api/admin/users/6/reset-password", json={"temporary_password": "fresh-temporary-1"})
    assert reset.status_code == 200

    assert client.post("/token", json={"username": "student1", "password": PASSWORD}).status_code == 401
    login(client, "student1", "fresh-temporary-1")
    assert client.get("/api/student/me").status_code == 403


def test_failed_logins_lock_the_account_not_the_school(client):
    for _ in range(10):
        response = client.post("/token", json={"username": "student2", "password": "wrong-password"})
        assert response.status_code == 401
    locked = client.post("/token", json={"username": "student2", "password": PASSWORD})
    assert locked.status_code == 429

    login(client, "student1")


def test_profile_change_rejects_emails_owned_by_other_accounts(client):
    login(client, "student1")
    taken = client.patch(
        "/api/student/bio-change",
        json={"full_name": "Student One", "email": "parent2@school.example"},
    )
    assert taken.status_code == 400
    accepted = client.patch(
        "/api/student/bio-change",
        json={"full_name": "Student One", "email": "student.one@school.example"},
    )
    assert accepted.status_code == 200

    login(client, "principal")
    assert client.patch("/api/admin/users/7", json={"email": "student.one@school.example"}).status_code == 200
    assert client.patch("/api/admin/bio-change/1/approve").status_code == 409


def test_request_bodies_have_length_limits(client):
    login(client, "teacher1")
    response = client.post(
        "/api/teacher/discipline",
        json={"student_id": 1, "category": "Note", "description": "x" * 4001},
    )
    assert response.status_code == 422


def test_client_ip_only_trusts_configured_proxy_hops(monkeypatch):
    scope = {
        "type": "http",
        "headers": [(b"x-forwarded-for", b"6.6.6.6, 203.0.113.9")],
        "client": ("10.0.0.2", 443),
    }
    monkeypatch.setattr(auth_utils, "TRUSTED_PROXY_HOPS", 0)
    assert auth_utils.client_ip(Request(scope)) == "10.0.0.2"
    monkeypatch.setattr(auth_utils, "TRUSTED_PROXY_HOPS", 1)
    assert auth_utils.client_ip(Request(scope)) == "203.0.113.9"


def test_health_endpoint_checks_database(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "connected"}


def test_production_startup_rejects_sqlite(monkeypatch):
    engine = create_engine("sqlite://")
    monkeypatch.setattr(main_module, "engine", engine)
    monkeypatch.setattr(main_module, "ENVIRONMENT", "production")
    try:
        with pytest.raises(RuntimeError, match="persistent PostgreSQL"):
            with TestClient(app):
                pass
    finally:
        engine.dispose()


def test_demo_seeding_is_disabled_in_production(monkeypatch):
    monkeypatch.setattr("app.seed_data.IS_PRODUCTION", True)
    with pytest.raises(RuntimeError, match="disabled in production"):
        seed_data(None)
