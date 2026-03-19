# Smart Vehicle Insurance Architecture Blueprint

## 1. Scope

This document converts the product concept into an implementation-ready architecture for the current stack:

- Frontend: Next.js (App Router)
- Backend: NestJS + TypeORM
- Database: SQLite in development (upgradeable to PostgreSQL)
- AI Engine: External service integrated by backend
- File Storage: Local in development (upgradeable to object storage)

## 2. Layered Architecture

### Layer 1: Frontend (Web Portal)

Users:

- Customer
- Insurance Staff
- Admin

Responsibilities:

- Authentication UI (register, login, session)
- Policy purchase flow
- Claim creation and evidence upload
- Claim tracking and history
- Staff review screens
- Admin reporting screens

### Layer 2: Backend (Application Server)

Responsibilities:

- Auth, authorization, role checks
- Vehicle and policy lifecycle
- Claim lifecycle and workflow transitions
- AI orchestration
- Settlement calculation
- Notification dispatch
- Audit logging

### Layer 3: AI Engine

Responsibilities:

- Damage localization (where damage exists)
- Damage classification (scratch, dent, broken part, etc.)
- Severity estimation (minor, moderate, severe)
- Estimated repair cost
- Confidence metadata

### Layer 4: Database and Storage

Responsibilities:

- Relational data storage (users, vehicles, policies, claims, reports)
- Media storage (claim photos/videos/documents)
- Optional event/audit data

## 3. Domain Model (Conceptual Schema)

### `users`

- `id` (PK)
- `name`
- `email` (unique)
- `phone`
- `password_hash`
- `address`
- `role` (`CUSTOMER | STAFF | ADMIN`)
- `status` (`ACTIVE | INACTIVE`)
- `created_at`, `updated_at`

### `vehicles`

- `id` (PK)
- `user_id` (FK -> users)
- `vehicle_number` (unique)
- `manufacturer`
- `model`
- `year`
- `vehicle_type`
- `created_at`, `updated_at`

### `policies`

- `id` (PK)
- `policy_number` (unique)
- `user_id` (FK -> users)
- `vehicle_id` (FK -> vehicles)
- `premium_amount`
- `coverage_amount`
- `start_date`
- `end_date`
- `status` (`ACTIVE | EXPIRED | CANCELLED`)
- `created_at`, `updated_at`

### `claims`

- `id` (PK)
- `claim_number` (unique)
- `user_id` (FK -> users)
- `vehicle_id` (FK -> vehicles)
- `policy_id` (FK -> policies)
- `accident_at`
- `accident_location`
- `description`
- `status` (see claim workflow)
- `final_amount`
- `staff_decision_note`
- `created_at`, `updated_at`

### `claim_files`

- `id` (PK)
- `claim_id` (FK -> claims)
- `file_type` (`IMAGE | VIDEO | DOCUMENT`)
- `storage_path`
- `mime_type`
- `size_bytes`
- `uploaded_by` (FK -> users)
- `created_at`

### `ai_reports`

- `id` (PK)
- `claim_id` (FK -> claims, unique for v1)
- `damage_type`
- `severity` (`MINOR | MODERATE | SEVERE`)
- `estimated_repair_cost`
- `confidence_score`
- `raw_result_json`
- `analyzed_at`

### `notifications`

- `id` (PK)
- `user_id` (FK -> users)
- `channel` (`IN_APP | EMAIL | SMS`)
- `event_type`
- `message`
- `status` (`PENDING | SENT | FAILED`)
- `sent_at`
- `created_at`

### `audit_logs` (recommended)

- `id` (PK)
- `actor_user_id` (FK -> users)
- `action`
- `entity_type`
- `entity_id`
- `metadata_json`
- `created_at`

## 4. Claim Workflow (Authoritative Status Machine)

Recommended claim statuses:

1. `CREATED`
2. `AI_PROCESSING`
3. `AI_COMPLETED`
4. `STAFF_REVIEW`
5. `APPROVED`
6. `REJECTED`
7. `COMPLETED`

Allowed transitions:

- `CREATED -> AI_PROCESSING`
- `AI_PROCESSING -> AI_COMPLETED`
- `AI_COMPLETED -> STAFF_REVIEW`
- `STAFF_REVIEW -> APPROVED`
- `STAFF_REVIEW -> REJECTED`
- `APPROVED -> COMPLETED`
- `REJECTED -> COMPLETED`

## 5. Module Boundaries

### 1) Authentication Module

Should do:

- Register/login/logout
- Password reset
- JWT issuance and validation

Should not do:

- Claim or AI business logic

### 2) User Management Module

Should do:

- Profile read/update
- Admin user list and status control

Should not do:

- Policy pricing

### 3) Vehicle Management Module

Should do:

- Vehicle CRUD for owners
- Ownership validation

Should not do:

- Claim approvals

### 4) Policy Management Module

Should do:

- Quote calculation
- Policy creation and status tracking

Should not do:

- AI inference

### 5) Claim Management Module

Should do:

- Claim creation
- Evidence attachment
- Claim retrieval and timeline

Should not do:

- AI model internals

### 6) AI Damage Detection Module

Should do:

- Analyze uploaded media
- Return structured damage report

Should not do:

- User authentication

### 7) Claim Processing Module (Staff)

Should do:

- Staff review queue
- Approve/reject decision capture
- Final amount proposal

Should not do:

- Policy creation

### 8) Notification Module

Should do:

- Trigger and send claim/policy notifications

Should not do:

- Core claim state transitions

### 9) Admin Module

Should do:

- Global oversight across users, policies, claims
- Analytics and reports

Should not do:

- Customer-only actions (new claims on behalf of customer, unless explicitly allowed)

### 10) Storage Module

Should do:

- Persist claim files and documents
- Return secure URLs for retrieval

Should not do:

- Claim decision logic

## 6. API Surface (V1)

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Users

- `GET /api/users/me`
- `PATCH /api/users/me`
- `GET /api/users` (admin)
- `PATCH /api/users/:id/status` (admin)

### Vehicles

- `POST /api/vehicles`
- `GET /api/vehicles`
- `GET /api/vehicles/:id`
- `PATCH /api/vehicles/:id`

### Policies

- `POST /api/policies/quote`
- `POST /api/policies`
- `GET /api/policies`
- `GET /api/policies/:id`
- `PATCH /api/policies/:id/status` (staff/admin)

### Claims

- `POST /api/claims`
- `POST /api/claims/:id/files`
- `GET /api/claims`
- `GET /api/claims/:id`
- `PATCH /api/claims/:id/status` (staff)

### AI Integration (internal/backend-only)

- `POST /internal/ai/analyze/:claimId`
- `GET /internal/ai/reports/:claimId`

### Notifications

- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`

## 7. Role and Permission Model

### Customer

Allowed:

- Register/login
- Manage own profile
- Add/manage own vehicles
- Buy policies for owned vehicles
- Create claims and upload evidence
- View only own claim/policy data

Denied:

- Claim approval/rejection
- Cross-user data access
- Admin controls

### Insurance Staff

Allowed:

- View claim queue and AI reports
- Approve/reject claims
- Update claim review status

Denied:

- AI result tampering
- Admin-only user governance

### Admin

Allowed:

- Manage users and roles
- View all policies and claims
- Access reports and metrics

Denied:

- Customer-only self-service actions (unless impersonation is implemented with audit)

## 8. End-to-End Flow Mapping

1. Customer registers -> user record created (`ACTIVE`)
2. Customer logs in -> dashboard opened
3. Customer enters vehicle details -> vehicle record created
4. Customer requests quote -> premium calculated
5. Customer purchases policy -> policy created (`ACTIVE`)
6. Accident occurs -> customer creates claim
7. Customer uploads media and accident details
8. Claim stored with status `CREATED`
9. Backend moves status to `AI_PROCESSING` and calls AI engine
10. AI returns report -> stored in `ai_reports`, claim becomes `AI_COMPLETED`
11. Staff reviews claim + AI report -> move to `STAFF_REVIEW`
12. Staff approves or rejects -> status `APPROVED` or `REJECTED`
13. Backend computes final payout -> `COMPLETED`
14. Notification sent to customer

## 9. Current Repository Gap (as of 2026-02-19)

Implemented:

- Authentication (register/login/me)
- User entity and listing
- Basic role-aware frontend routing/dashboard shell

Missing (major):

- Vehicle, policy, claim, file, AI report entities
- Claim workflow/status state machine
- File upload/storage pipeline
- AI integration endpoint and async orchestration
- Staff claim processing APIs and screens
- Notification and admin analytics modules

