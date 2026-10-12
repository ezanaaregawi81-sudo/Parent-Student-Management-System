# School Portal

A role-based school management portal for **principals, teachers, parents and students**, built with FastAPI, React and PostgreSQL.

Live at **[alenehs.edu.et](https://alenehs.edu.et)** · **[alenehs.com](https://alenehs.com)**

---

## Why we built this

School Portal started as a hackathon project. In 2018 a small team of us built the first version for the regional **Future Coders** competition, where it represented our school. We wanted to solve a problem we saw every day: report cards, behaviour notes and parent communication all lived on paper, and parents often heard about a problem weeks after it happened.

The idea was simple. Give every person at the school a portal that shows exactly what they need and nothing they shouldn't. Teachers log grades and behaviour notes. The principal reviews and approves them. Parents and students see the approved records as soon as they're published.

The project won the competition. We didn't stop there. Over the years it has been rebuilt and extended: new roles, an approval workflow for sensitive records, course loads, teacher profiles, and a much stronger security model. Today it is no longer a competition entry. It is the **main management portal used by our school**, and it is live on the school website at [alenehs.edu.et](https://alenehs.edu.et) and [alenehs.com](https://alenehs.com).

---

## Features

- **Four roles:** `ADMIN_PRINCIPAL`, `TEACHER`, `PARENT` and `STUDENT`, each with its own dashboard.
- **Scoped access:** parents only see their linked children, students only see their own records, and teachers only see students enrolled in their courses.
- **Discipline workflow:** teacher notes move from `DRAFT` to `PENDING_ADMIN_REVIEW` to `APPROVED_PUBLISHED`. Parents and students only ever see published entries.
- **Report-card workflow:** grades move from `DRAFT` to `TEACHER_SUBMITTED` to `ADMIN_APPROVED`. Only approved cards reach the parent and student portals.
- **Profile change requests:** students request edits to their details, and the principal approves or rejects them.
- **Course load:** students and parents see enrolled courses along with each teacher's contact profile.

## Tech stack

| Layer    | Technology                                                                |
| -------- | ------------------------------------------------------------------------- |
| Backend  | Python 3.12, FastAPI, SQLAlchemy 2, Pydantic 2, Alembic                   |
| Database | PostgreSQL (production), SQLite (local development)                       |
| Frontend | React 19, Vite, Tailwind CSS 4, React Router, Axios, Lucide icons         |
| Security | bcrypt password hashes, JWT in an HttpOnly cookie, CSRF tokens, per-IP login rate limiting |
| Hosting  | Render (API + PostgreSQL), Vercel (frontend), GitHub Actions (CI)         |

## Project structure

```text
backend/
  app/                FastAPI app, models, routers, seed and admin tools
  app/routers/        auth, admin, teacher, parent and student endpoints
  migrations/         Alembic migration history
front-end/
  src/api/            Axios client with CSRF header
  src/context/        Authentication state and session restore
  src/components/     Shared UI components
  src/pages/          Login page and role dashboards
render.yaml           Render blueprint (API + managed PostgreSQL)
DEPLOYMENT.md         Production deployment guide
```

## Getting started

### Prerequisites

- Python 3.12
- Node.js 20 or newer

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
python -m pytest backend/app/test_routes.py -q   # from the repository root
npm --prefix front-end run lint
npm --prefix front-end run build
```

The backend tests use an isolated SQLite database. They cover cookie authentication and CSRF, parent and student record visibility, teacher authorization, discipline state transitions, report-card approval and the database health check. CI runs the same checks on every push.

## Deployment

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the full production guide (Render + Vercel).

## Roadmap

- Admin UI for creating accounts and linking guardians to students
- Course catalog and enrollment management UI
- Audit trail for approvals and record changes
- Real-time notifications for new items in the approval queues
