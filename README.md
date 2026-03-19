# Smart Vehicle Insurance

Full-stack platform for policy management and AI-assisted motor claim processing.

## Stack

- Frontend: Next.js (App Router)
- Backend: NestJS + TypeORM
- DB: SQLite (dev)
- AI: Groq integration

## Modules Implemented

- Authentication (`register/login/me/refresh/logout`) with access+refresh token rotation
- User profile management
- Vehicle management
- Policy quote + purchase
- Actuarial quote inputs: `IDV`, `zone`, `NCB`, `add-ons`, `deductible`, `tenure`, `driver age`
- Claim creation + evidence upload
- AI analysis pipeline (Groq-only)
- Async AI job queue with retry/backoff
- Fraud scoring module with risk levels (`LOW | MEDIUM | HIGH`)
- Staff claim decision + settlement
- Notifications (in-app)
- Admin metrics and reporting endpoints
- TypeORM migrations (auto-run at startup)

## Run Locally

### Backend

```bash
cd /Users/syed.ahamed/skillup/Smart-Vehicle-Insurance/backend
cp .env.example .env
npm install
npm run start:dev
```

### Frontend

```bash
cd /Users/syed.ahamed/skillup/Smart-Vehicle-Insurance/frontend
npm install
npm run dev
```

Frontend URL: `http://localhost:3000`
Backend URL: `http://localhost:3001`

## Demo Accounts

- Admin: `admin@insurance.com / admin123`
- Staff: `staff@insurance.com / staff123`

## Groq Model Setup

Edit `/Users/syed.ahamed/skillup/Smart-Vehicle-Insurance/backend/.env`:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_API_URL=https://api.groq.com/openai/v1/chat/completions
GROQ_MODEL=llama-3.2-90b-vision-preview
GROQ_MAX_IMAGES=6
GROQ_MAX_IMAGE_BYTES=10000000
```

Use a Groq vision-capable model available in your account by updating `GROQ_MODEL`.
AI analysis now requires Groq and does not use heuristic fallback.

## Auth Security Defaults

Backend `.env` supports:

```env
JWT_ACCESS_TOKEN_TTL=15m
AUTH_REFRESH_TOKEN_TTL_DAYS=30
AUTH_MAX_FAILED_ATTEMPTS=5
AUTH_LOCKOUT_MINUTES=15
```

Registration password policy requires:
- minimum 8 characters
- uppercase + lowercase + number + special character

## Queue and Migration Notes

- Database migrations run automatically on backend startup (`migrationsRun: true`).
- AI queue worker runs inside backend process and polls by:
  - `AI_QUEUE_POLL_MS`
  - `AI_QUEUE_RETRY_MS`

## Rating Table Tuning

- Actuarial rating table is externalized at:
  - `/Users/syed.ahamed/skillup/Smart-Vehicle-Insurance/backend/src/policies/policy-rating.config.ts`
- Tune this file to adjust India-market pricing assumptions:
  - segment mapping by vehicle type
  - OD rate by segment
  - third-party premium, PA cover
  - zone factors
  - NCB slabs
  - add-on rates
  - tenure discounts

### Runtime Admin Tuning (No Code Changes)

- Admin UI page: `/admin/rating-config`
- API endpoints:
  - `GET /api/admin/rating-config`
  - `PATCH /api/admin/rating-config`
- Configs are versioned and stored in DB table `policy_rating_configs`.

## Docs

- `/Users/syed.ahamed/skillup/Smart-Vehicle-Insurance/docs/ARCHITECTURE.md`
- `/Users/syed.ahamed/skillup/Smart-Vehicle-Insurance/docs/IMPLEMENTATION_PLAN.md`
