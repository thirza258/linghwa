# Mandarin Academy

A full-stack, curriculum-first Mandarin learning platform built with **Angular 22** and **FastAPI**. It ships a working HSK 1–9 curriculum structure, six-skill practice academies, a full-screen examination simulator, spaced repetition, an AI-tutor integration seam, teacher/admin tools, and a Docker deployment with PostgreSQL and Nginx.

**Public deployment:** https://linghwa.nevatal.id
**Docker host port:** `17431` (non-standard, configurable via `APP_PORT`)

> This repository is a **production-shaped reference implementation** of the supplied PRD, not a finished commercial LMS. The core learner, practice, assessment, and management loops are functional. Content is deliberately demo-scale. See [docs/PRD_COVERAGE.md](docs/PRD_COVERAGE.md) for an item-by-item implementation status and production gaps.

## What works

- **Curriculum:** Foundations plus HSK 1–9 learning paths, HSK 3.0 and HSK 2.0 frameworks, 20 courses, 180 lessons, practical Mandarin tracks, prerequisite-ready lesson data, and progress persistence.
- **Six skills:** Pinyin/tone academy, character academy with offline stroke-order data and Hanzi Writer quizzes, vocabulary with FSRS-inspired review, grammar references, listening drills, speaking role-plays and recordings, graded reading with click-to-dictionary, and writing with rubric feedback.
- **Dictionary:** Search by Hanzi, Pinyin (accent-insensitive), English, or Indonesian; linked characters, grammar, and HSK metadata.
- **Examinations:** 25 mock formats — HSK 3.0 levels 1–9, legacy HSK 2.0 levels 1–6, HSKK 1–3, BCT 1–2, YCT 1–2, TOCFL A1/B1, and CTCSOL preparation. Server-backed countdown, autosave, flagging, auto-submit, explanations, section analytics, and history.
- **AI layer:** Level-aware tutor with optional OpenAI-compatible model; a deterministic local coach when no key is configured; writing evaluation; a transparent curriculum-based learning-path generator; and a translation comparison lab with a curated explanatory corpus.
- **Gamification:** XP, streaks, daily goals, achievements, leaderboard, daily challenge, activity charts, and exam readiness.
- **Roles:** JWT auth for students, teachers, and admins. Teacher studio for cohort tracking and writing review. Admin console for users, courses, modules, lessons, vocabulary, grammar, exam banks/questions, and announcements.
- **Deployment:** Multi-stage Angular/Nginx image, non-root FastAPI image, PostgreSQL 16, persistent volumes, health checks, and Compose orchestration.

## Guest access

The public learning experience does not require an account. Guests can browse the curriculum, open lessons, complete exercises, run vocabulary review sessions, take a full mock exam with instant grading, use the dictionary and reference academies, and chat with the AI tutor.

An account is required only for persistence:

- lesson and course progress
- XP, streaks, achievements, and leaderboards tied to a learner
- saved vocabulary review scheduling
- exam attempt history and analytics
- writing submissions and teacher review
- speaking recordings
- AI conversation history

The UI shows a guest state and sign-in prompts at the point where saving is needed.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Student (preloaded progress) | `demo@mandarin.academy` | `Mandarin123!` |
| Teacher | `teacher@mandarin.academy` | `Teacher123!` |
| Admin | `admin@mandarin.academy` | `Admin123!` |

The seed also creates five additional students for leaderboard and teacher-dashboard demonstrations. Their password is `Mandarin123!`.

## Architecture

```
linghwa/
├── backend/                  FastAPI + SQLAlchemy 2 + Pydantic 2
│   ├── app/
│   │   ├── main.py           app factory, lifespan, security headers, rate limit
│   │   ├── config.py         environment settings
│   │   ├── models.py         30+ domain entities
│   │   ├── schemas.py        API contracts
│   │   ├── services.py       grading, FSRS-inspired scheduler, AI provider
│   │   ├── content.py        curated seed corpus and exam banks
│   │   ├── seed.py           idempotent curriculum/content seeding
│   │   └── routers/          auth, curriculum, reference, practice, exams, AI, admin…
│   ├── tests/                API, grading, scheduler, coverage tests
│   └── Dockerfile
├── frontend/                 Angular 22 standalone components
│   ├── src/app/core/         auth, API, speech, theme, guards, pipes
│   ├── src/app/shared/       icons, modal, rings, logo, toasts
│   ├── src/app/features/     landing, dashboard, courses, academies, exam lab, admin…
│   ├── public/hanzi/         offline stroke data for seeded characters
│   ├── public/fonts/         subsetted CJK fallback font for radicals
│   ├── e2e/                  Playwright smoke suite
│   ├── nginx.conf
│   └── Dockerfile
├── docker-compose.yml
├── Makefile
└── docs/PRD_COVERAGE.md
```

The learner model and API are language-agnostic where practical; Mandarin-specific features (Pinyin, tones, radicals, stroke order, Simplified/Traditional fields) are isolated in dedicated services and pages.

## Run locally (without Docker)

Prerequisites: Python 3.12+, Node 22+, npm.

```bash
# Backend
python3 -m venv .venv
./.venv/bin/pip install -r backend/requirements.txt
cd backend
../.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Second terminal — frontend
cd frontend
npm install
npm start
```

Open `http://localhost:4200`. The Angular dev server proxies `/api` and `/uploads` to `127.0.0.1:8000`. Tables and demo content are created automatically at backend startup.

Backend env can be placed in `backend/.env`; see `backend/.env.example`.

## Deploy with Docker

```bash
cp .env.example .env
# Generate and set a real secret:
# SECRET_KEY=$(openssl rand -hex 32)
# Also change POSTGRES_PASSWORD.
docker compose up --build -d
docker compose ps
```

Open `http://localhost:17431`. Set `APP_PORT` in `.env` to change the host port.

`SITE_URL` controls the canonical origin baked into `/sitemap.xml`, `/robots.txt`, `/agent.js`, and `/llms.txt` at build time. It defaults to `https://linghwa.nevatal.id`; set it to another public origin if needed.

The stack:

| Service | Responsibility |
|---|---|
| `db` | PostgreSQL 16, persistent named volume |
| `backend` | FastAPI/Uvicorn on internal port 8000, non-root user, DB-aware health check |
| `frontend` | Nginx serving the Angular production build, reverse proxying `/api` and `/uploads` |

Useful commands:

```bash
docker compose logs -f backend frontend
docker compose down                 # keep data
docker compose down -v              # remove database and uploads — full reset
docker compose up -d --build        # rebuild after code changes
```

Seed content is only inserted when the course table is empty. To reseed a fresh database, use `docker compose down -v` before starting again. This is a demo seeding mechanism; a production deployment should adopt Alembic migrations and versioned content workflows.

## Discovery and SEO

The frontend ships static discovery assets at the site root:

| File | Purpose |
|---|---|
| `/robots.txt` | Crawl policy and sitemap location. Authenticated app routes and API/uploads are excluded. |
| `/sitemap.xml` | Localized landing, login, and registration URLs with language alternates. |
| `/llms.txt` | Human/agent-readable site summary and capability index. |
| `/agent.js` | Lightweight public agent manifest exposed as `window.MandarinAcademyAgent`; not a formal standard. |

`SITE_URL` is applied during the frontend build by `scripts/prepare-seo.mjs`, so production URLs are generated correctly. The Docker build accepts the same value as a build argument:

Public pages use locale-prefixed URLs such as `/en/`, `/es/`, and `/zh-CN/`. Each locale has its own title, description, canonical URL, Open Graph metadata, and `hreflang` links. The language picker keeps the current page when changing locales.

```bash
SITE_URL=https://linghwa.nevatal.id docker compose build frontend
```

## AI provider

The AI tutor and writing evaluator work out of the box with a deterministic local coach/heuristic. To enable OpenRouter, set these in the environment or root `.env`:

```env
OPENROUTER_API_KEY=...
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_MODEL=
OPENROUTER_SHUFFLE_FREE_MODELS=true
OPENROUTER_MAX_MODEL_ATTEMPTS=3
```

With free-model shuffling enabled, the backend randomizes the configured free-model pool and tries up to `OPENROUTER_MAX_MODEL_ATTEMPTS` models per request. Set `OPENROUTER_FREE_MODELS` to override the pool. When shuffling is disabled, `OPENROUTER_MODEL` selects the fixed model. Legacy `OPENAI_*` settings remain available as a fallback when no OpenRouter key is set. Requests are capped to the last 16 turns. AI output is supplementary; it is not presented as reviewed official curriculum. Production requires moderation, prompt/version logging, cost controls, and human review.

## Tests

Backend:

```bash
cd backend
../.venv/bin/pytest -q
```

Frontend production build:

```bash
cd frontend
npm run build
```

Browser E2E (Playwright) against a running frontend/API:

```bash
cd frontend
npx playwright install chromium   # once
npm run e2e                       # uses http://127.0.0.1:4200 by default
BASE_URL=http://127.0.0.1:17431 npm run e2e   # test the Docker deployment
```

The E2E suite covers the public site, authentication, all learner routes, lesson/exercise flow, stroke rendering, exam launch and submission, SRS, writing feedback, AI tutor, and the admin console. Screenshots are written to `test-results/screenshots`.

## API

- OpenAPI/Swagger: `http://localhost:8000/api/docs` in development, or `http://localhost:17431/api/docs` through Docker.
- OpenAPI JSON: `/api/openapi.json`.
- Health: `/api/health`.

The API uses JSON login at `/api/auth/login` and a bearer JWT for protected routes. Role checks are enforced server-side for teacher and admin endpoints.

## Security notes

Implemented: PBKDF2 password hashing, signed JWTs, role-based access checks, ownership checks on attempts/submissions, input validation, upload type/size limits, security headers, CORS allow-list, and a basic in-process rate limiter.

Before production: replace the rate limiter with Redis-backed limits, put `SECRET_KEY` and database credentials in a secret manager, enable TLS, gate uploaded audio behind authenticated/signed URLs, add audit logs and backups, add CSP review, add exam anti-cheating controls, and run a full accessibility/security review.

## Content and media disclaimer

- Audio playback uses the browser's Mandarin speech synthesis voice. This is deliberate so the demo works without licensed recordings. Replace it with reviewed native-speaker audio before publishing.
- The exam items are demonstration items, not official HSK/HSKK/BCT/YCT/TOCFL/CTCSOL papers. They are structurally separated by specification but have not been calibrated or academically reviewed for real certification.
- Pinyin, definitions, grammar explanations, and example sentences are a substantial demo corpus; academic review by qualified Mandarin teachers is still required before publication.
- Hanzi stroke data comes from `hanzi-writer-data` (MIT/Arphic licensing terms apply to the data). The CJK radical fallback is a subset of Noto Sans CJK (SIL Open Font License).
- Only use media you have the rights to distribute.

See [NOTICE.md](NOTICE.md) for third-party notices.
