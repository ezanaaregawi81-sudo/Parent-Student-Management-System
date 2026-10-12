# Deployment Guide

This guide deploys the API and database to **Render** and the frontend to **Vercel**. Any host that runs a Python web service, a PostgreSQL database and a static site will work the same way.

## Architecture

```text
Browser ──► Vercel (React static build) ──► Render web service (FastAPI) ──► Render PostgreSQL
```

The frontend and API live on different origins. Authentication uses an HttpOnly cookie plus a CSRF token, so **both must be served over HTTPS** and the API must know the frontend's exact origin.

## Environment variables

### Backend

| Variable                 | Required   | Description                                                                 |
| ------------------------ | ---------- | --------------------------------------------------------------------------- |
| `ENVIRONMENT`            | yes        | Set to `production`. Enables the production safety checks and disables `/docs`. |
| `DATABASE_URL`           | yes        | PostgreSQL connection string. SQLite is rejected in production.             |
| `SECRET_KEY`             | yes        | Random string of at least 32 characters, used to sign JWTs.                 |
| `FRONTEND_URL`           | yes        | Comma-separated list of allowed frontend origins, each `https://`, no path. |
| `RATE_LIMIT_STORAGE_URI` | multi-instance | Shared limiter storage (for example `redis://...`). Without it, limits are per process. |
| `LOGIN_RATE_LIMIT`       | no         | Login attempts allowed per IP. Defaults to `30/minute`.                     |
| `SEED_ON_STARTUP`        | no         | Must be `false` (or unset) in production.                                   |

### Frontend

| Variable              | Required | Description                                                  |
| --------------------- | -------- | ------------------------------------------------------------ |
| `VITE_API_URL`        | yes      | HTTPS origin of the deployed API, for example `https://api.example.com`. |
| `VITE_SCHOOL_SITE_URL`| no       | Public school website, linked from the sign-in page.         |

`VITE_*` values are compiled into the build, so redeploy the frontend whenever you change them.

## 1. Deploy the backend to Render

1. Push this repository to GitHub.
2. In Render, choose **New → Blueprint** and select the repository. Render reads [render.yaml](render.yaml) and creates:
   - `school-system-db`, a managed PostgreSQL database
   - `school-system-api`, a Python web service rooted at `backend/`
3. When prompted, set `FRONTEND_URL` to your frontend origin (you can update it after step 2). `SECRET_KEY` is generated automatically and `DATABASE_URL` is wired to the database.
4. Deploy. On every deploy Render will:
   - install dependencies with `pip install -r requirements.txt`
   - run `alembic upgrade head` as a pre-deploy step
   - start the server with `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Check `https://<your-api>/api/health`. It should return `{"status": "ok", "database": "connected"}`.

## 2. Deploy the frontend to Vercel

1. In Vercel, import the repository and set the **Root Directory** to `front-end`.
2. Vercel detects Vite automatically. The build command is `npm run build` and the output directory is `dist`.
3. Add `VITE_API_URL` (and optionally `VITE_SCHOOL_SITE_URL`) under **Environment Variables**.
4. Deploy. [front-end/vercel.json](front-end/vercel.json) rewrites every path to `index.html` so client-side routes such as `/teacher` work on refresh.
5. To use a custom domain, add it in Vercel, then add the same origin to the backend's `FRONTEND_URL`.

## 3. Create the first principal account

Open a **Shell** on the Render web service and run:

```bash
python -m app.create_admin
```

It prompts for a username, full name, email and a temporary password of 12 or more characters. The password is not echoed. The command only runs while no principal exists yet.

Do **not** run `app.seed_data` or enable `SEED_ON_STARTUP` in production. The seed script creates demo accounts with a well-known password.

## 4. Verify

- [ ] `/api/health` reports the database as connected
- [ ] The sign-in page loads over HTTPS and refreshing a dashboard URL does not 404
- [ ] Signing in works (if it fails, check that `FRONTEND_URL` exactly matches the browser origin, with no trailing slash)
- [ ] `/docs` returns 404 on the production API

## Database migrations

Schema changes are managed with Alembic and applied automatically by the pre-deploy step. To create a new migration locally:

```bash
cd backend
alembic revision --autogenerate -m "describe the change"
alembic upgrade head
```

Review the generated file before committing it.

**Existing databases created before Alembic:** do not run the initial migration against them blindly. Back up the database, confirm its schema matches the baseline revision, and check for duplicate `(student_id, term, subject)` report cards. Then run `alembic stamp <baseline-revision>` followed by `alembic upgrade head`. The course-enrollment migration does not infer enrollments from grade level, so populate real enrollments before teachers need access.

## Production safety checks

The API refuses to start in production if any of the following is true:

- the database is not PostgreSQL
- `SECRET_KEY` is missing or shorter than 32 characters
- `FRONTEND_URL` is missing or contains a non-HTTPS origin
- `SEED_ON_STARTUP` is enabled

If a deploy fails at startup, the Render logs will name the setting that is wrong.

## Operations

- **Scaling:** before running more than one API instance, point `RATE_LIMIT_STORAGE_URI` at a shared store such as Redis. Otherwise each instance enforces its own login limit.
- **Backups:** enable automated backups on the Render PostgreSQL instance and test restoring one.
- **Secrets:** keep passwords, `SECRET_KEY` and database credentials out of source control. Only [backend/.env.example](backend/.env.example) belongs in the repository.
