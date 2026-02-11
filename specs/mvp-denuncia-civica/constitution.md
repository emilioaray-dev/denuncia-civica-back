# Denuncia Cívica – Backend Constitution

## Core Principles

### I. Security First
Cada endpoint, cada query, cada log debe evaluarse desde la perspectiva de seguridad. Los datos de denunciantes son el activo más crítico del sistema. El cifrado no es opcional. La auditoría no es opcional. La validación no es opcional. Ningún endpoint debe exponer datos que no sean estrictamente necesarios para su función.

### II. Modular Architecture
NestJS modules como unidad de organización. Cada módulo encapsula su lógica de negocio, DTOs, y servicios. Dependencias explícitas entre módulos. No importar servicios directamente entre módulos; usar la interfaz del módulo exportado. Separación clara: controllers (HTTP), services (lógica), repositories (datos).

### III. Defense in Depth
Múltiples capas de protección:
- Capa 1: Reverse proxy (rate limiting, TLS, WAF)
- Capa 2: Guards NestJS (autenticación, autorización)
- Capa 3: Validation pipes (class-validator, sanitización)
- Capa 4: Service layer (reglas de negocio, cifrado)
- Capa 5: Database (constraints, schemas separados, permisos)
Cada capa asume que las anteriores pueden fallar.

### IV. Audit Everything
Toda acción que modifique datos o acceda a datos sensibles DEBE quedar registrada en audit_logs. El interceptor de auditoría es global y no-opt-out. Los logs de auditoría son append-only. Nunca logear datos sensibles en texto plano (emails, nombres de denunciantes, tokens).

### V. Fail Secure
Ante cualquier error o estado inesperado, el sistema debe fallar hacia el lado seguro: denegar acceso, no exponer datos, retornar errores genéricos. Los mensajes de error en producción no deben revelar stack traces, nombres de tablas, o estructura interna. Las excepciones no capturadas deben loggearse internamente y retornar 500 genérico.

### VI. Conventional Commits
Todos los commits siguen conventional commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`. Branch naming: `feat/descripcion`, `fix/descripcion`, `chore/descripcion`.

## Technical Constraints

- NestJS 11+ con TypeScript strict mode
- Prisma como ORM
- PostgreSQL 16
- class-validator + class-transformer para DTOs
- Passport.js para estrategias de autenticación
- JWT con RS256 (claves asimétricas)
- Pino para logging estructurado
- MinIO SDK para storage S3-compatible
- No usar `any` en TypeScript
- Todo endpoint debe tener DTO de request y response definido
- Todo endpoint debe tener Guard de autorización explícito (incluso `@Public()`)
- Todo campo de input debe ser validado con class-validator

## API Design Rules

- REST con convenciones estándar
- Versionado: `/api/v1/` prefix
- Respuestas con envelope: `{ data, meta, errors }`
- Paginación cursor-based para listas
- Errores con formato: `{ statusCode, message, error, details? }`
- No exponer IDs internos de base de datos en endpoints públicos (usar tracking_code)
- Timestamps en ISO 8601 UTC

## Quality Gates

- TypeScript: 0 errores de tipo
- ESLint: 0 warnings
- Tests unitarios para servicios críticos (crypto, auth, moderation)
- Todas las migraciones deben ser reversibles
- Prisma schema válido y sincronizado

## Governance

La constitución del backend es la fuente de verdad para decisiones de arquitectura API y seguridad. Cualquier desviación requiere documentación explícita y aprobación. La seguridad no se negocia: si un feature compromete la seguridad de denunciantes, se rechaza.

**Version**: 1.0.0 | **Ratified**: 2026-02-11 | **Last Amended**: 2026-02-11
