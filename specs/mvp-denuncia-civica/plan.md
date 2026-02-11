# Implementation Plan: Denuncia Cívica – Backend API

**Branch**: `main` | **Date**: 2026-02-11 | **Spec**: `specs/mvp-denuncia-civica/spec.md`

## Summary

Backend NestJS para plataforma de denuncia cívica. API REST con autenticación OAuth, cifrado de datos sensibles, moderación de casos, y audit trail completo. Seguridad como prioridad número uno.

## Technical Context

**Language/Version**: TypeScript 5.x, Node.js 22 LTS
**Primary Dependencies**: NestJS 11, Prisma, Passport.js, class-validator, Pino, MinIO SDK, @nestjs/jwt
**Storage**: PostgreSQL 16 (Prisma ORM), MinIO (S3-compatible)
**Testing**: Vitest + supertest (Fase 3+)
**Target Platform**: Linux server (Docker)
**Project Type**: Web application (backend API)
**Performance Goals**: < 200ms p95 response time, 100 concurrent users
**Constraints**: Cifrado AES-256-GCM obligatorio para datos de denunciantes, audit log append-only
**Scale/Scope**: ~20 endpoints, 8 tablas, 9 módulos NestJS

## Constitution Check

| Gate | Status |
|------|--------|
| Security First | Cifrado, guards, validation, audit en cada módulo |
| Modular Architecture | 9 módulos NestJS independientes |
| Defense in Depth | 5 capas de protección implementadas |
| Audit Everything | Interceptor global + servicio dedicado |
| Fail Secure | Exception filters genéricos, no leak de datos internos |
| Conventional Commits | Configurado con commitlint + husky |

## Project Structure

### Documentation

```text
specs/mvp-denuncia-civica/
├── spec.md
├── constitution.md
├── plan.md (this file)
├── data-model.md
├── contracts/
│   └── api-contracts.md
└── tasks.md
```

### Source Code

```text
src/
├── app.module.ts
├── main.ts
├── common/
│   ├── decorators/
│   │   ├── roles.decorator.ts          # @Roles('moderator','admin')
│   │   ├── public.decorator.ts         # @Public() - skip auth
│   │   └── audit-action.decorator.ts   # @AuditAction('case.verify')
│   ├── guards/
│   │   ├── jwt-auth.guard.ts           # Global JWT validation
│   │   └── roles.guard.ts              # Role-based access control
│   ├── interceptors/
│   │   ├── audit.interceptor.ts        # Global audit logging
│   │   ├── transform.interceptor.ts    # Response envelope wrapper
│   │   └── timeout.interceptor.ts      # Request timeout (30s)
│   ├── filters/
│   │   └── all-exceptions.filter.ts    # Catch-all, no data leak
│   ├── pipes/
│   │   └── validation.pipe.ts          # Global validation config
│   ├── middleware/
│   │   └── rate-limit.middleware.ts     # Per-endpoint rate limiting
│   └── constants/
│       ├── roles.ts                    # Role enum
│       ├── case-status.ts              # CaseStatus enum
│       └── categories.ts              # Category enum
├── modules/
│   ├── auth/
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts          # /auth/google, /auth/callback, /auth/refresh
│   │   ├── auth.service.ts             # Token generation, validation
│   │   ├── strategies/
│   │   │   ├── google.strategy.ts      # Passport Google OAuth
│   │   │   └── jwt.strategy.ts         # Passport JWT
│   │   └── dto/
│   │       └── auth-response.dto.ts
│   ├── cases/
│   │   ├── cases.module.ts
│   │   ├── cases.controller.ts         # CRUD + tracking
│   │   ├── cases.service.ts            # Business logic + search
│   │   └── dto/
│   │       ├── create-case.dto.ts
│   │       ├── case-response.dto.ts
│   │       ├── case-list-query.dto.ts
│   │       └── track-case.dto.ts
│   ├── moderation/
│   │   ├── moderation.module.ts
│   │   ├── moderation.controller.ts    # Queue, detail, actions
│   │   ├── moderation.service.ts       # State machine logic
│   │   └── dto/
│   │       ├── moderation-action.dto.ts
│   │       └── moderation-queue-query.dto.ts
│   ├── evidence/
│   │   ├── evidence.module.ts
│   │   ├── evidence.controller.ts      # Upload, signed URL
│   │   ├── evidence.service.ts         # Validation, storage
│   │   └── dto/
│   │       └── upload-evidence.dto.ts
│   ├── support/
│   │   ├── support.module.ts
│   │   ├── support.controller.ts       # POST support action
│   │   └── support.service.ts          # Deduplication, counting
│   ├── users/
│   │   ├── users.module.ts
│   │   ├── users.controller.ts         # Admin: list, invite
│   │   └── users.service.ts            # CRUD + role management
│   ├── communicator/
│   │   ├── communicator.module.ts
│   │   ├── communicator.controller.ts  # Cases, export, stats
│   │   └── communicator.service.ts     # Extended data, export logic
│   ├── audit/
│   │   ├── audit.module.ts
│   │   ├── audit.service.ts            # Append-only logging
│   │   └── audit.interceptor.ts        # Global request auditing
│   └── crypto/
│       ├── crypto.module.ts
│       └── crypto.service.ts           # AES-256-GCM encrypt/decrypt
├── prisma/
│   ├── schema.prisma                   # Full database schema
│   ├── migrations/                     # Generated migrations
│   └── seed.ts                         # Roles + admin user seed
├── config/
│   ├── app.config.ts                   # General app config
│   ├── database.config.ts              # PostgreSQL connection
│   ├── auth.config.ts                  # OAuth + JWT config
│   ├── storage.config.ts               # MinIO config
│   └── crypto.config.ts               # Encryption keys config
├── health/
│   └── health.controller.ts            # /health, /ready endpoints
└── docker/
    ├── Dockerfile
    └── docker-compose.yml              # Dev environment
```

### Infrastructure

```text
docker/
├── docker-compose.yml                  # PostgreSQL, MinIO, Redis
├── nginx/
│   └── nginx.conf                      # Reverse proxy config
├── postgres/
│   └── init.sql                        # Schema creation (private schema)
└── minio/
    └── policies/                       # Bucket policies
```

**Structure Decision**: Monolith modular NestJS. Each module self-contained with controller, service, DTOs. Shared infrastructure in `common/`. Prisma for DB access. Docker for local development.
