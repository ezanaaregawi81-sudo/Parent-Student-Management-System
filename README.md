# School Portal

A role-based school management portal for **principals, teachers, parents and students**, built with FastAPI, React and PostgreSQL.

Live at **[alenehs.edu.et](https://alenehs.edu.et)** · **[alenehs.com](https://alenehs.com)**

---

## Why we built this

School Portal started as a hackathon project. In 2023 a small team of us built the first version for the regional **Future Coders** competition, where it represented our school. We wanted to solve a problem we saw every day: report cards, behaviour notes and parent communication all lived on paper, and parents often heard about a problem weeks after it happened.

The idea was simple. Give every person at the school a portal that shows exactly what they need and nothing they shouldn't. Teachers log grades and behaviour notes. The principal reviews and approves them. Parents and students see the approved records as soon as they're published.

The project won the competition. We didn't stop there. Since then it has been rebuilt and extended: account and course management, an approval workflow for sensitive records, course loads, teacher profiles, and a much stronger security model. Today it is no longer a competition entry. It is the **main management portal used by our school**, and it is live on the school website at [alenehs.edu.et](https://alenehs.edu.et) and [alenehs.com](https://alenehs.com).

---

## Features

- **Four roles:** `ADMIN_PRINCIPAL`, `TEACHER`, `PARENT` and `STUDENT`, each with its own dashboard.
- **Account management:** the principal creates accounts with a temporary password, links students to guardians, resets passwords and deactivates accounts. Everyone must choose their own password on first sign-in.
- **Courses and enrollment:** the principal creates courses, assigns teachers and enrolls students. Teachers only see, and only grade, students enrolled in their courses.
- **Scoped access:** parents only see their linked children and students only see their own records.
- **Discipline workflow:** teachers save notes as drafts, edit them and submit them. The principal publishes a note or returns it to the teacher with a comment. Parents and students only ever see published notes.
- **Report-card workflow:** grades move from `TEACHER_SUBMITTED` to `ADMIN_APPROVED`, or back to the teacher for revision. Only approved grades reach the parent and student portals.
- **Profile change requests:** students request edits to their name or email, and the principal approves or rejects them.
- **Course load:** students and parents see enrolled courses along with each teacher's contact profile.

## Tech stack

| Layer    | Technology                                                                                   |
| -------- | -------------------------------------------------------------------------------------------- |
| Backend  | Python 3.12, FastAPI 0.115, SQLAlchemy 2.0, Pydantic 2.10, Alembic 1.14                       |
| Database | PostgreSQL (production), SQLite (local development)                                           |
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6, Axios, Lucide icons                        |
| Security | bcrypt password hashes, JWT in an HttpOnly cookie, CSRF tokens, server-side session revocation, per-account and per-IP login rate limits |
| Hosting  | Render (API + PostgreSQL), Vercel (frontend), GitHub Actions (CI)                             |

All dependencies are pinned. `backend/requirements.txt` is a complete lock file generated from `requirements.in`, and `front-end/package-lock.json` locks the frontend.

## Project structure

```text
backend/
  app/                FastAPI app, models, schemas, seed and admin tools
  app/routers/        auth, admin, teacher, parent and student endpoints
  migrations/         Alembic migration history
  tests/              API tests (pytest)
front-end/
  src/api/            Axios client with CSRF header and error formatting
  src/context/        Authentication state and session restore
  src/components/     Shared UI components
  src/pages/          Login, password change and role dashboards
  src/pages/admin/    Principal tools: approvals, people, courses
render.yaml           Render blueprint (API + managed PostgreSQL)
DEPLOYMENT.md         Production deployment guide
```

## Getting started

### Prerequisites

- Python 3.12
- Node.js 20

### Backend

```bash
cd backend
python -m venv .venv
# Windows: .\.venv\Scripts\Activate.ps1   macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt

export DATABASE_URL="sqlite:///school_system_local.db"   # PowerShell: $env:DATABASE_URL = "..."
alembic upgrade head
python -m app.seed_data
uvicorn app.main:app --reload --port 8000
```

The API runs at `http://localhost:8000`, with interactive docs at `/docs` and a health check at `/api/health`. See [backend/.env.example](backend/.env.example) for all supported environment variables.

The seed script creates demo accounts (`principal1`, `teacher1`, `teacher2`, `parent1`, `parent2`, `student1`, `student2`) that all use the password `password123`. Use it on local databases only.

### Frontend

```bash
cd front-end
npm ci
npm run dev
```

The app runs at `http://localhost:5173`. It talks to the API set in `VITE_API_URL`, which defaults to `http://localhost:8000`.

## Tests

```bash
cd backend && python -m pytest -q
cd front-end && npm run lint && npm run build
```

The backend tests use an isolated SQLite database. They cover cookie authentication and CSRF, session revocation on logout and deactivation, forced password changes, account and enrollment management, parent and student record visibility, teacher authorization, the discipline draft and review cycle, report-card approval, login lockout, input limits and the database health check. CI runs the same checks on every push.

## Updating dependencies

Edit `backend/requirements.in` or `requirements-dev.in`, then regenerate the lock files:

```bash
cd backend
uv pip compile requirements.in --universal --python-version 3.12 -o requirements.txt
uv pip compile requirements-dev.in --universal --python-version 3.12 -o requirements-dev.txt
```

## Deployment

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the full production guide (Render + Vercel).

## Roadmap

- Bulk import of students and guardians from a spreadsheet
- Self-service password reset by email
- Audit trail for approvals and record changes
- Real-time notifications for new items in the approval queues
