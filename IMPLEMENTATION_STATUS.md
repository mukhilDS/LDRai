# LDRai implementation
1. Shared storage, pairing checks, media validation and OpenAI service. Run backend/migrate.py before use.
2. Support private reflections, reviewed messages, translation and approved Echo memories
3. Add local-day timelines, memory recaps and source-backed two-player quizzes
4. Schedule letters and surprises, share preferences and track joint missions
5. Integrate ten feature pages, fictional storybook, dashboard and release inbox
6. Hardened media release, validation and pairing. Added integration and mobile browser checks.

## Setup

Run from the repository root with Python 3.12 and Node 24. Set DATABASE_URL (PostgreSQL connection URL), SECRET_KEY (strong random JWT signing secret) and OPENAI_API_KEY in backend/.env. OPENAI_MODEL optionally overrides gpt-4o-mini for Spaces. Keep secrets outside Git. Set NEXT_PUBLIC_API_URL in frontend/.env.local for a non-default API host. Only the API URL belongs in the frontend.

From PowerShell, start the backend first.

```powershell
Set-Location backend
python -m venv venv
.\venv\Scripts\python -m pip install -r requirements.txt
.\venv\Scripts\python migrate.py
.\venv\Scripts\python -m uvicorn main:app --reload
```

Use the PostgreSQL table owner for the migration and API. The idempotent migration creates missing SQLAlchemy tables including relationship_entries, then enables PostgreSQL row-level security on this new table without public policies. A non-owner API role needs a separate policy. No existing data is removed. Run before deploying the server.

From a second terminal at the repository root:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:3000 and pair two accounts. Dashboard links to /features. Every page under /features/{slug} uses bearer authentication against /spaces. GET /spaces returns authorized history, with released notifications derived from messages and unlock times. GET /spaces/media/{id} repeats access checks. Other routes are POST. See /docs on the API for schemas.

| Slug | API paths relative to /spaces |
| --- | --- |
| mind | /notes/mind, /assist/mind, /notes/message |
| translator | /assist/translator, /notes/message |
| echo | /notes/echo, /assist/echo |
| day | /events/day, /recap |
| memory | /events/memory, /recap |
| quiz | /quiz, /finish/{id} |
| surprise | /preferences, /ideas/surprise, /schedule/surprise |
| mission | /mission/{daily or weekly}, /finish/{id} |
| letter | /ideas/letter, /schedule/letter |
| fiction | /fiction/draft, /fiction/save |

## Verification and MVP boundaries

- Run backend/venv/Scripts/python -m unittest discover -s backend from the root. Tests use isolated SQLite, ephemeral tokens and stubbed AI. Run npm.cmd run lint and npm.cmd run build in frontend.
- Browser smoke test uses playwright-core and Edge with local servers on 3000 and 8011 (run uvicorn with --port 8011, leave NEXT_PUBLIC_API_URL unset for this test). Use a fresh disposable database only. From root install with npm.cmd install --prefix backend/venv/devtools playwright-core then set $env:NODE_PATH=(Resolve-Path backend/venv/devtools/node_modules).Path and run node smoke.cjs. The test creates two accounts.
- AI actions send submitted text, relevant partner names, shared preferences or opted-in captions to OpenAI. Media stays in the database. Attachments are limited to 3 MB and checked by signature. Audio uses uploaded voice notes. No transcription or image interpretation. Quiz dates and missing words come directly from approved dated memories.
- Dashboard inbox refreshes every 15 seconds while open. No external push, email or purchases. Time locks are enforced by API server time. Storage is not end-to-end encrypted.
- History is unpaginated. Add quotas, rate limits and media storage lifecycle controls before large-scale use. Live OpenAI quality, PostgreSQL concurrency and production deployment require separate verification.

Local verification covered six API integration tests, a production Next.js build, lint and mobile Edge navigation across all ten routes. Browser checks also cover signup, pairing, saving a private note, reload and partner isolation.
