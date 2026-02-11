# Tasks: Denuncia Cívica – Backend API

**Input**: Design documents from `specs/mvp-denuncia-civica/`
**Prerequisites**: plan.md, spec.md, data-model.md, contracts/api-contracts.md

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization, database, and dev environment

- [ ] BT-001 Initialize NestJS project with TypeScript strict mode
- [ ] BT-002 [P] Configure ESLint + Prettier + commitlint + husky
- [ ] BT-003 [P] Install core dependencies (Prisma, Passport, class-validator, Pino, MinIO SDK)
- [ ] BT-004 Create Prisma schema matching data-model.md (all 8 tables)
- [ ] BT-005 Run initial Prisma migration
- [ ] BT-006 [P] Create seed.ts (roles: admin, moderator, communicator + initial admin user)
- [ ] BT-007 Create Docker Compose: PostgreSQL 16 + MinIO + Redis
- [ ] BT-008 [P] Create .env.example with all required variables documented
- [ ] BT-009 [P] Create config files (app, database, auth, storage, crypto) with validation
- [ ] BT-010 [P] Configure Pino logger as NestJS logger
- [ ] BT-011 Create app.module.ts with global providers (validation pipe, exception filter, audit interceptor)

**Checkpoint**: `docker compose up` starts all services. `npx prisma migrate deploy` runs clean. Seed populates roles.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Auth, guards, interceptors, crypto – must complete before any user story

- [ ] BT-012 Implement CryptoService (AES-256-GCM encrypt/decrypt with key derivation)
- [ ] BT-013 Implement Google OAuth strategy (Passport GoogleStrategy)
- [ ] BT-014 Implement JWT strategy (Passport JwtStrategy, RS256)
- [ ] BT-015 Implement AuthService (token generation, refresh, rotation)
- [ ] BT-016 Implement AuthController (/auth/google, /auth/callback, /auth/refresh, /auth/logout)
- [ ] BT-017 [P] Implement JwtAuthGuard (global, respects @Public decorator)
- [ ] BT-018 [P] Implement RolesGuard (reads @Roles decorator, checks user roles)
- [ ] BT-019 [P] Create decorators: @Roles(), @Public(), @AuditAction()
- [ ] BT-020 Implement AuditService (append to audit_logs, structured format)
- [ ] BT-021 Implement AuditInterceptor (global, logs all non-GET requests + sensitive GETs)
- [ ] BT-022 [P] Implement AllExceptionsFilter (catch-all, no data leak, structured error response)
- [ ] BT-023 [P] Implement TransformInterceptor (response envelope: { data, meta, errors })
- [ ] BT-024 [P] Configure global ValidationPipe (whitelist, forbidNonWhitelisted, transform)
- [ ] BT-025 [P] Implement rate limiting middleware (configurable per endpoint)
- [ ] BT-026 [P] Create health controller (/health, /ready)

**Checkpoint**: Auth flow works end-to-end (Google → JWT). Guards protect endpoints. Audit logs write to DB.

---

## Phase 3: User Story 1 – Submit Case (Priority: P1)

**Goal**: API accepts case submissions with encrypted reporter data

**Independent Test**: POST /cases with valid data → 201 with tracking code. Reporter data encrypted in DB.

### Implementation

- [ ] BT-027 [US1] Create CreateCaseDto (validation: detainee, circumstances, reporter, captchaToken)
- [ ] BT-028 [US1] Create CaseResponseDto (tracking code, confirmation)
- [ ] BT-029 [US1] Implement CasesService.create() (generate tracking code, encrypt reporter, save case + reporter_profile)
- [ ] BT-030 [US1] Implement tracking code generator (format: DC-YYYY-XXXXX, unique)
- [ ] BT-031 [US1] Implement CAPTCHA validation service (verify token with provider API)
- [ ] BT-032 [US1] Implement CasesController.create() POST /cases (@Public, with CAPTCHA + rate limit)
- [ ] BT-033 [US1] Wire reporter data encryption in create flow (CryptoService integration)
- [ ] BT-034 [US1] Configure rate limiting for POST /cases (5 per IP per hour)

**Checkpoint**: POST /cases creates case with encrypted reporter. Tracking code returned. Audit logged.

---

## Phase 4: User Story 2 – Public Case Listing & Detail (Priority: P1)

**Goal**: Public API serves verified cases with search and pagination

**Independent Test**: GET /cases returns only verified cases. GET /cases/:id returns detail. GET /cases/track/:code returns status.

### Implementation

- [ ] BT-035 [P] [US2] Create CaseListQueryDto (category, country, search, cursor, limit, sort)
- [ ] BT-036 [P] [US2] Create CaseListResponseDto (public fields only, summary truncated)
- [ ] BT-037 [US2] Implement CasesService.findVerified() (filter, search, cursor pagination)
- [ ] BT-038 [US2] Implement full-text search with PostgreSQL tsvector/tsquery
- [ ] BT-039 [US2] Implement CasesService.findOnePublic() (verified only, with timeline)
- [ ] BT-040 [US2] Implement CasesService.findByTrackingCode() (status only, no data leak)
- [ ] BT-041 [US2] Implement CasesController.findAll() GET /cases (@Public)
- [ ] BT-042 [US2] Implement CasesController.findOne() GET /cases/:id (@Public)
- [ ] BT-043 [US2] Implement CasesController.track() GET /cases/track/:code (@Public)
- [ ] BT-044 [US2] Implement timeline generation from verification_records

**Checkpoint**: Public endpoints return verified cases. Search, filter, pagination work. Tracking code returns status.

---

## Phase 5: User Story 3 – Case Moderation (Priority: P1)

**Goal**: Moderators can review and take actions on cases

**Independent Test**: GET /moderation/queue returns pending cases. PATCH /moderation/cases/:id/action changes status.

### Implementation

- [ ] BT-045 [P] [US3] Create ModerationQueueQueryDto (status filter, cursor, limit)
- [ ] BT-046 [P] [US3] Create ModerationActionDto (action, reason, notes)
- [ ] BT-047 [US3] Implement ModerationService.getQueue() (pending cases with evidence count)
- [ ] BT-048 [US3] Implement ModerationService.getCaseDetail() (full data + reporter if non-anonymous + evidence signed URLs)
- [ ] BT-049 [US3] Implement ModerationService.takeAction() (state machine: validate transitions, create VerificationRecord, update case)
- [ ] BT-050 [US3] Implement case status state machine (valid transitions, guard invalid moves)
- [ ] BT-051 [US3] Implement ModerationController.getQueue() GET /moderation/queue (@Roles('moderator','admin'))
- [ ] BT-052 [US3] Implement ModerationController.getCaseDetail() GET /moderation/cases/:id (@Roles)
- [ ] BT-053 [US3] Implement ModerationController.takeAction() PATCH /moderation/cases/:id/action (@Roles)
- [ ] BT-054 [US3] Wire signed URL generation for evidence (MinIO presigned URL, 5 min TTL)

**Checkpoint**: Moderators see queue, review cases, take actions. State transitions enforced. Audit logged.

---

## Phase 6: User Story 4 – Community Support (Priority: P2)

**Goal**: API accepts support actions with deduplication

### Implementation

- [ ] BT-055 [US4] Implement SupportService.support() (dedup by fingerprint, increment counter)
- [ ] BT-056 [US4] Implement SupportController.create() POST /cases/:id/support (@Public)
- [ ] BT-057 [US4] Implement support_count update (async counter update or trigger)

**Checkpoint**: POST /cases/:id/support registers support. Duplicate = 409. Count increments.

---

## Phase 7: User Story 5 – Communicator Panel (Priority: P2)

**Goal**: API serves extended case data and export for communicators

### Implementation

- [ ] BT-058 [US5] Implement CommunicatorService.getCases() (verified + extended fields, date range filter)
- [ ] BT-059 [US5] Implement CommunicatorService.getStats() (aggregated stats by category, country, month)
- [ ] BT-060 [US5] Implement CommunicatorService.export() (CSV/JSON generation from filtered data)
- [ ] BT-061 [US5] Implement CommunicatorController (3 endpoints: cases, stats, export) (@Roles('communicator','admin'))

**Checkpoint**: Communicators access extended data. Export downloads correctly.

---

## Phase 8: Evidence Upload (Priority: P1)

**Goal**: API accepts file uploads, validates, stores in MinIO

### Implementation

- [ ] BT-062 [US1] Implement EvidenceService.upload() (validate MIME, size, magic bytes, store in MinIO)
- [ ] BT-063 [US1] Implement EvidenceService.getSignedUrl() (MinIO presigned URL, 5 min TTL)
- [ ] BT-064 [US1] Implement EXIF stripping for JPEG/PNG files (sharp or exiftool)
- [ ] BT-065 [US1] Implement EvidenceController.upload() POST /cases/:caseId/evidence (multipart, @Public with case token)
- [ ] BT-066 [US1] Configure MinIO bucket with private policy, lifecycle rules

**Checkpoint**: Files upload to MinIO. EXIF stripped. Signed URLs work with TTL.

---

## Phase 9: Admin & User Management (Priority: P2)

**Goal**: Admin can manage users and view audit logs

### Implementation

- [ ] BT-067 [P] Implement UsersService (list, invite by email, assign role)
- [ ] BT-068 [P] Implement UsersController (GET /admin/users, POST /admin/users/invite) (@Roles('admin'))
- [ ] BT-069 Implement AuditService.query() (filter by action, entity, actor, date range, cursor)
- [ ] BT-070 Implement admin audit log endpoint GET /admin/audit-logs (@Roles('admin'))

**Checkpoint**: Admin can invite users, assign roles, view audit logs.

---

## Phase 10: Security Hardening

- [ ] BT-071 [P] Configure CORS (whitelist frontend origin only)
- [ ] BT-072 [P] Configure Helmet (security headers)
- [ ] BT-073 [P] Implement HSTS, CSP headers via NestJS middleware
- [ ] BT-074 [P] Validate magic bytes on file upload (not just MIME)
- [ ] BT-075 [P] Implement JWT key rotation mechanism
- [ ] BT-076 Configure rate limiting per endpoint (auth: 10/min, cases: 5/hr, support: 10/hr)
- [ ] BT-077 [P] Sanitize all text inputs (strip HTML, prevent XSS in stored data)
- [ ] BT-078 PostgreSQL: create private schema, restrict DB user permissions

**Checkpoint**: Security scan shows no critical vulnerabilities. Rate limits enforced.

---

## Phase 11: Observability & Production Prep

- [ ] BT-079 [P] Integrate Sentry for error tracking
- [ ] BT-080 [P] Structured logging with request correlation IDs
- [ ] BT-081 [P] Swagger/OpenAPI documentation (auto-generated from DTOs)
- [ ] BT-082 Dockerfile for production build (multi-stage)
- [ ] BT-083 [P] Backup script for PostgreSQL (pg_dump cron)
- [ ] BT-084 [P] Monitoring: basic metrics endpoint (uptime, request count)

**Checkpoint**: Errors tracked, API documented, container builds, backups automated.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies
- **Phase 2 (Foundational)**: Depends on Phase 1 – BLOCKS everything
- **Phase 3 + 8 (Submit + Evidence)**: Depend on Phase 2, work together
- **Phase 4 (Public Listing)**: Depends on Phase 2
- **Phase 5 (Moderation)**: Depends on Phase 2 + 8 (signed URLs for evidence)
- **Phase 6 (Support)**: Depends on Phase 4
- **Phase 7 (Communicator)**: Depends on Phase 4
- **Phase 9 (Admin)**: Depends on Phase 2
- **Phase 10-11**: After core phases

### Recommended Sequence

1. Phase 1 → Phase 2
2. Phase 3 + 8 (submission + evidence)
3. Phase 4 (public listing)
4. Phase 5 (moderation)
5. Phase 6 + 7 + 9 in parallel
6. Phase 10 → Phase 11
