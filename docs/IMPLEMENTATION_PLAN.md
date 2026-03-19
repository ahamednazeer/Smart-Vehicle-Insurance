# Smart Vehicle Insurance Implementation Plan

## Objective

Deliver the full product in iterative phases while keeping the existing NestJS + Next.js codebase stable.

## Phase 0: Foundation Hardening

Backend:

- Add centralized config (`.env`) for JWT, DB, AI, storage
- Add request validation and global exception formatting
- Add role-based guards (`CUSTOMER`, `STAFF`, `ADMIN`)

Frontend:

- Centralize auth/session guard behavior by role
- Add reusable loading/error states for API calls

Definition of done:

- Protected routes enforce role correctly
- Unauthorized access returns consistent 401/403 responses

## Phase 1: Vehicle Module

Backend:

- Create `Vehicle` entity and module
- Add CRUD APIs with owner checks

Frontend:

- Add vehicle list and add/edit form in customer dashboard

Definition of done:

- Customer can create and view own vehicles
- Customer cannot access other users' vehicles

## Phase 2: Policy Module

Backend:

- Create `Policy` entity and module
- Implement quote calculator (`vehicle age`, `model`, `type`)
- Create purchase endpoint and policy status lifecycle

Frontend:

- Add quote form and policy purchase flow
- Add policy history view

Definition of done:

- Customer can buy policy for owned vehicle
- Policy appears in customer history with active status

## Phase 3: Claim Intake + File Upload

Backend:

- Create `Claim` and `ClaimFile` entities
- Implement claim creation endpoint
- Implement multipart upload endpoint for images/videos
- Add secure storage adapter abstraction (`local` first)

Frontend:

- Add claim creation form (location, description, accident time)
- Add media uploader with preview and upload progress

Definition of done:

- Customer can submit claim with media
- Claim starts at `CREATED` and files are persisted

## Phase 4: AI Integration

Backend:

- Add `AIReport` entity
- Add AI orchestrator service:
  - set claim `AI_PROCESSING`
  - call AI service
  - persist report
  - set claim `AI_COMPLETED`
- Add retry/error handling and dead-letter/failure status if needed

Frontend:

- Show AI analysis section in claim details once available

Definition of done:

- Uploaded claim transitions through AI states automatically
- AI report visible to customer and staff (read-only)

## Phase 5: Staff Review and Decisioning

Backend:

- Add staff review queue endpoints
- Add approve/reject actions with reason capture
- Enforce valid state transitions (`STAFF_REVIEW -> APPROVED/REJECTED`)

Frontend:

- Add staff claim queue and claim detail review page
- Add approve/reject controls

Definition of done:

- Staff can process eligible claims only
- Every decision is auditable

## Phase 6: Settlement and Notifications

Backend:

- Settlement calculator using policy + AI report + rules
- Move to `COMPLETED` after final amount generation
- Add notification module (in-app first, then email/SMS adapters)

Frontend:

- Show final settlement amount and notification timeline

Definition of done:

- Approved/rejected claims are closed with user notification

## Phase 7: Admin and Reporting

Backend:

- Add admin endpoints for user/policy/claim overview
- Add aggregate metrics endpoints (claims by status, approval rates, avg processing time)

Frontend:

- Add admin analytics dashboard cards/charts/tables

Definition of done:

- Admin can monitor operational health without direct DB access

## Cross-Cutting Standards (All Phases)

Security:

- Hash passwords with bcrypt
- JWT with short-lived access tokens
- Input validation via DTOs
- File type and size validation on upload

Reliability:

- Claim status transitions enforced server-side
- Idempotency for critical write endpoints where needed

Observability:

- Structured logs with request ID and actor ID
- Basic metrics: request latency, error rates, AI turnaround time

Testing:

- Unit tests for services
- Integration tests for auth, claim lifecycle, and role guards
- E2E smoke tests for key journeys

## Recommended Backend Module Structure

```
backend/src/
  auth/
  users/
  vehicles/
  policies/
  claims/
  ai/
  notifications/
  admin/
  common/
    guards/
    decorators/
    enums/
    interceptors/
```

## Recommended Frontend Route Structure

```
frontend/src/app/
  register/
  dashboard/
    vehicles/
    policies/
    claims/
  staff/
    claims/
  admin/
    users/
    policies/
    claims/
    reports/
```

## Delivery Order (Matches Your Requested Sequence)

1. Authentication
2. Vehicle Module
3. Policy Module
4. Claim Module
5. Image Upload
6. AI Integration
7. Staff Approval Module
8. Admin Module

