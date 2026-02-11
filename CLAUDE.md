# Denuncia Cívica – Backend API

## Project Overview

Backend API para plataforma de documentación de presuntos presos políticos. Construido con NestJS. Maneja cifrado de datos sensibles, moderación de casos, y audit trail completo. La seguridad es prioridad absoluta.

## Tech Stack

- **Framework**: NestJS 11
- **Language**: TypeScript (strict mode)
- **ODM**: Mongoose 9
- **Database**: MongoDB 7 (primary; architecture supports future PostgreSQL migration via Repository Pattern)
- **Storage**: MinIO (S3-compatible)
- **Cache**: Redis 7
- **Auth**: Google OAuth 2.0 → JWT (RS256)
- **Validation**: class-validator + class-transformer
- **Logging**: Pino (structured)

## Architecture

- Monolito modular NestJS (9 módulos)
- REST API con versionado `/api/v1/`
- Guards globales: JWT + Roles
- Interceptors globales: Audit + Transform (response envelope)
- Cifrado AES-256-GCM para datos de denunciantes
- Audit log append-only para todas las acciones
- Mongoose schemas con Repository Pattern para desacoplamiento DB
- Prisma schema (`prisma/schema.prisma`) retenido como referencia para futura migración a PostgreSQL

## Modules

1. **auth** – Google OAuth, JWT, refresh tokens
2. **cases** – CRUD de casos, tracking code, búsqueda
3. **moderation** – Cola, acciones, state machine
4. **evidence** – Upload, validación, signed URLs
5. **support** – Apoyo comunitario, deduplicación
6. **users** – Gestión de usuarios, roles
7. **communicator** – Panel, export, stats
8. **audit** – Logging de acciones (append-only)
9. **crypto** – Cifrado/descifrado AES-256-GCM

## Critical Rules

1. **NUNCA** exponer datos del denunciante en endpoints públicos
2. **NUNCA** loggear datos sensibles en texto plano
3. **SIEMPRE** cifrar reporter_profiles antes de persistir
4. **SIEMPRE** registrar acciones de moderación en audit_log
5. **SIEMPRE** validar inputs con class-validator (whitelist mode)
6. Errores en producción: genéricos, sin stack traces ni nombres de tablas
7. No usar `any` en TypeScript

## Key Specs

- PRD + Architecture + Security + Roadmap: `specs/mvp-denuncia-civica/spec.md`
- Data Model: `specs/mvp-denuncia-civica/data-model.md`
- API Contracts: `specs/mvp-denuncia-civica/contracts/api-contracts.md`
- Implementation Plan: `specs/mvp-denuncia-civica/plan.md`
- Tasks: `specs/mvp-denuncia-civica/tasks.md`
- Constitution: `specs/mvp-denuncia-civica/constitution.md`
