# Feature Specification: Denuncia Cívica – MVP Backend API

**Feature Branch**: `main`
**Created**: 2026-02-11
**Status**: Draft
**Input**: PRD y Data Model para plataforma Denuncia Cívica

---

## 5. ARQUITECTURA TÉCNICA PROPUESTA (MVP REALISTA)

### Stack Tecnológico

| Capa | Tecnología | Justificación |
|------|------------|---------------|
| **Frontend** | Next.js 15 (App Router) | SSR/SSG, SEO, React Server Components |
| **Backend API** | NestJS | Modular, TypeScript nativo, Guards/Interceptors para seguridad |
| **Base de datos** | PostgreSQL 16 | Robusta, JSONB, Full-text search, partitioning |
| **ORM** | Prisma | Type-safe, migraciones, schema declarativo |
| **Almacenamiento** | MinIO (S3-compatible) | Autohospedable, API compatible S3 |
| **Autenticación** | Google OAuth 2.0 + JWT | Estándar, sin contraseñas que gestionar |
| **Cache** | Redis (opcional MVP) | Sesiones, rate limiting |
| **Reverse Proxy** | Nginx/Caddy | TLS termination, rate limiting, WAF básico |
| **Monitoreo** | Pino (logs) + Sentry (errores) | Mínimo viable para observabilidad |

### Diagrama de Arquitectura

```
                    ┌─────────────────────┐
                    │     Caddy/Nginx     │
                    │   (TLS + WAF + RL)  │
                    └──────────┬──────────┘
                               │
                ┌──────────────┼──────────────┐
                │              │              │
                ▼              ▼              ▼
        ┌──────────┐   ┌──────────┐   ┌──────────┐
        │ Next.js  │   │  NestJS  │   │  MinIO   │
        │ Frontend │   │  API     │   │  Storage │
        │ :3000    │   │  :4000   │   │  :9000   │
        └──────────┘   └────┬─────┘   └──────────┘
                            │
                  ┌─────────┼─────────┐
                  │         │         │
                  ▼         ▼         ▼
           ┌──────────┐ ┌───────┐ ┌───────────┐
           │PostgreSQL│ │ Redis │ │Key Vault  │
           │  :5432   │ │ :6379 │ │(env/file) │
           └──────────┘ └───────┘ └───────────┘
```

### Separación de Responsabilidades

#### Frontend (Next.js)
- Server-Side Rendering para páginas públicas (SEO)
- Static Generation para landing y About
- Client Components para formularios interactivos
- API Route handlers para BFF (Backend-for-Frontend) pattern
- CSRF protection via Next.js middleware
- No contiene lógica de negocio

#### Backend API (NestJS)
- Toda la lógica de negocio
- Validación de datos (class-validator + class-transformer)
- Autenticación y autorización (Guards)
- Cifrado/descifrado de datos sensibles
- Gestión de archivos (upload a MinIO)
- Generación de audit logs
- Rate limiting por endpoint

### Módulos NestJS

```
src/
├── app.module.ts
├── main.ts
├── common/
│   ├── decorators/          # @Roles, @Public, @AuditAction
│   ├── guards/              # JwtAuthGuard, RolesGuard
│   ├── interceptors/        # AuditInterceptor, TransformInterceptor
│   ├── filters/             # AllExceptionsFilter
│   ├── pipes/               # ValidationPipe config
│   └── constants/           # Roles, CaseStatus, Categories
├── modules/
│   ├── auth/
│   │   ├── auth.module.ts
│   │   ├── auth.controller.ts
│   │   ├── auth.service.ts
│   │   ├── strategies/      # GoogleStrategy, JwtStrategy
│   │   └── dto/
│   ├── cases/
│   │   ├── cases.module.ts
│   │   ├── cases.controller.ts
│   │   ├── cases.service.ts
│   │   └── dto/             # CreateCaseDto, UpdateCaseDto, FilterCasesDto
│   ├── moderation/
│   │   ├── moderation.module.ts
│   │   ├── moderation.controller.ts
│   │   ├── moderation.service.ts
│   │   └── dto/
│   ├── evidence/
│   │   ├── evidence.module.ts
│   │   ├── evidence.controller.ts
│   │   ├── evidence.service.ts
│   │   └── dto/
│   ├── support/
│   │   ├── support.module.ts
│   │   ├── support.controller.ts
│   │   └── support.service.ts
│   ├── users/
│   │   ├── users.module.ts
│   │   ├── users.controller.ts
│   │   └── users.service.ts
│   ├── communicator/
│   │   ├── communicator.module.ts
│   │   ├── communicator.controller.ts
│   │   └── communicator.service.ts
│   ├── audit/
│   │   ├── audit.module.ts
│   │   ├── audit.service.ts
│   │   └── audit.interceptor.ts
│   └── crypto/
│       ├── crypto.module.ts
│       └── crypto.service.ts  # AES-256-GCM encrypt/decrypt
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
└── config/
    ├── app.config.ts
    ├── database.config.ts
    ├── auth.config.ts
    ├── storage.config.ts
    └── crypto.config.ts
```

### Seguridad de Documentos (Evidencia)

```
1. Frontend sube archivo → API NestJS (multipart)
2. API valida: tipo MIME, tamaño, extensión real (magic bytes)
3. API escanea contenido básico (sin virus scanning en MVP, pero preparado)
4. API genera file_key único (UUID + timestamp)
5. API sube a MinIO en bucket privado
6. API guarda referencia en case_evidence
7. Para acceder: moderador solicita → API genera signed URL temporal (5 min)
8. Signed URL expira automáticamente
```

### Separación Base Pública vs Privada

**Enfoque MVP**: Un solo PostgreSQL con schemas separados.

```
PostgreSQL
├── public schema
│   ├── cases (datos públicos)
│   ├── support_actions
│   ├── roles
│   ├── user_roles
│   └── audit_logs
└── private schema (permisos restringidos)
    ├── reporter_profiles [CIFRADO]
    ├── case_evidence (metadatos)
    └── users (datos de autenticación)
```

- El rol de DB para la API pública no tiene acceso al schema `private`
- El rol de DB para moderación sí tiene acceso pero con auditoría
- En futuro: migrar a bases de datos físicamente separadas

### Control de Acceso por Roles

```
Endpoint                    | Public | Moderator | Communicator | Admin
----------------------------|--------|-----------|--------------|------
POST /cases                 |   ✓    |     ✓     |      ✗       |   ✓
GET /cases (verified only)  |   ✓    |     ✓     |      ✓       |   ✓
GET /cases/:id (verified)   |   ✓    |     ✓     |      ✓       |   ✓
GET /cases/:id (any status) |   ✗    |     ✓     |      ✗       |   ✓
GET /cases/track/:code      |   ✓    |     ✓     |      ✗       |   ✓
PATCH /cases/:id/moderate   |   ✗    |     ✓     |      ✗       |   ✓
POST /cases/:id/evidence    |   ✓    |     ✗     |      ✗       |   ✓
POST /cases/:id/support     |   ✓    |     ✓     |      ✓       |   ✓
GET /moderation/queue       |   ✗    |     ✓     |      ✗       |   ✓
GET /communicator/cases     |   ✗    |     ✗     |      ✓       |   ✓
GET /communicator/export    |   ✗    |     ✗     |      ✓       |   ✓
GET /communicator/stats     |   ✗    |     ✗     |      ✓       |   ✓
GET /admin/users            |   ✗    |     ✗     |      ✗       |   ✓
POST /admin/users/invite    |   ✗    |     ✗     |      ✗       |   ✓
GET /admin/audit-logs       |   ✗    |     ✗     |      ✗       |   ✓
GET /auth/google            |   ✓    |     -     |      -       |   -
GET /auth/google/callback   |   ✓    |     -     |      -       |   -
POST /auth/refresh          |   ✓    |     -     |      -       |   -
```

### Estrategia de Cifrado

**Datos en reposo**:
- Campos `encrypted_*` en `reporter_profiles`: AES-256-GCM
- Clave maestra almacenada fuera de DB (variable de entorno o archivo separado)
- Clave derivada por caso usando HKDF con salt único
- IV (nonce) almacenado junto al ciphertext

**Datos en tránsito**:
- TLS 1.3 obligatorio (terminado en Caddy/Nginx)
- HSTS habilitado
- Certificate pinning no requerido en MVP (web, no app)

**Tokens**:
- JWT con firma RS256 (claves asimétricas)
- Access token: 15 min TTL
- Refresh token: 7 días TTL, almacenado en httpOnly cookie
- Token rotation en cada refresh

### Logs y Auditoría

**Niveles de log**:
- `info`: Acciones exitosas (creación de caso, verificación)
- `warn`: Intentos denegados (acceso no autorizado, rate limit)
- `error`: Errores del sistema (DB down, storage error)
- `debug`: Solo en desarrollo

**Audit trail**:
- Toda acción de moderación → `audit_logs`
- Toda acción admin → `audit_logs`
- Creación de caso → `audit_logs`
- Login/logout → `audit_logs`
- Acceso a datos sensibles → `audit_logs`

**Formato de log (Pino)**:
```json
{
  "level": "info",
  "timestamp": "2026-02-11T10:00:00Z",
  "requestId": "uuid",
  "userId": "uuid | anonymous",
  "action": "case.create",
  "entityType": "case",
  "entityId": "uuid",
  "ip_hash": "sha256",
  "duration_ms": 150
}
```

---

## 6. SECURITY & THREAT MODEL (Nivel MVP)

### Amenazas y Mitigaciones

#### T1: Filtración de datos de denunciantes

| Aspecto | Detalle |
|---------|---------|
| **Tipo** | Exfiltración de datos |
| **Riesgo** | CRÍTICO |
| **Vector** | Acceso no autorizado a DB, backup, o API |
| **Mitigación técnica** | Cifrado AES-256-GCM en campos sensibles, schema separado en DB, claves fuera de DB, acceso con audit log |
| **Mitigación UX** | Opción "anónimo total" donde ni moderadores ven datos |
| **Mitigación operativa** | Rotación de claves programada, backups cifrados, acceso a producción restringido |

#### T2: Compromiso de cuenta de moderador

| Aspecto | Detalle |
|---------|---------|
| **Tipo** | Amenaza interna |
| **Riesgo** | ALTO |
| **Vector** | Phishing, sesión robada, moderador malintencionado |
| **Mitigación técnica** | JWT con TTL corto (15 min), refresh rotation, audit log de todas las acciones, sesiones con fingerprint |
| **Mitigación UX** | Notificación de login desde nuevo dispositivo |
| **Mitigación operativa** | Verificación de identidad de moderadores, revisión periódica de logs, principio de mínimo privilegio |

#### T3: Ataques de spam / denuncias falsas masivas

| Aspecto | Detalle |
|---------|---------|
| **Tipo** | Ataque coordinado |
| **Riesgo** | ALTO |
| **Vector** | Bots, formularios automatizados |
| **Mitigación técnica** | Rate limiting (5 denuncias/IP/hora), CAPTCHA (hCaptcha/Turnstile), honeypot fields, fingerprinting |
| **Mitigación UX** | Formulario multi-paso dificulta automatización, consentimiento obligatorio |
| **Mitigación operativa** | Moderación obligatoria antes de publicar, monitoreo de patrones |

#### T4: DDoS

| Aspecto | Detalle |
|---------|---------|
| **Tipo** | Amenaza externa |
| **Riesgo** | MEDIO-ALTO |
| **Vector** | Volumétrico o aplicativo |
| **Mitigación técnica** | Caddy/Nginx rate limiting, fail2ban, cache de contenido estático, CDN si presupuesto |
| **Mitigación UX** | Páginas estáticas como fallback |
| **Mitigación operativa** | Monitoreo de tráfico, plan de escalación |

#### T5: Doxxing de denunciantes

| Aspecto | Detalle |
|---------|---------|
| **Tipo** | Amenaza dirigida |
| **Riesgo** | CRÍTICO |
| **Vector** | Correlación de datos públicos, metadatos de archivos, análisis temporal |
| **Mitigación técnica** | Strip EXIF de imágenes, no exponer timestamps exactos de creación, cifrado de datos del denunciante, no vincular caso-denunciante en datos públicos |
| **Mitigación UX** | Advertencia clara sobre qué datos serán públicos, opción de anonimato total |
| **Mitigación operativa** | Entrenamiento de moderadores sobre protección de fuentes |

#### T6: Inyección SQL / XSS / CSRF

| Aspecto | Detalle |
|---------|---------|
| **Tipo** | Vulnerabilidad de aplicación |
| **Riesgo** | MEDIO |
| **Vector** | Input malicioso en formularios |
| **Mitigación técnica** | Prisma ORM (queries parametrizadas), class-validator en NestJS, CSP headers, CSRF tokens en Next.js, sanitización de HTML |
| **Mitigación UX** | N/A |
| **Mitigación operativa** | Dependabot para CVEs, headers de seguridad (Helmet) |

#### T7: Acceso no autorizado a evidencia

| Aspecto | Detalle |
|---------|---------|
| **Tipo** | Exfiltración de datos |
| **Riesgo** | ALTO |
| **Vector** | URLs predecibles, acceso directo a storage |
| **Mitigación técnica** | Bucket privado en MinIO, signed URLs con TTL 5 min, UUIDs no secuenciales, validación de rol antes de generar URL |
| **Mitigación UX** | N/A |
| **Mitigación operativa** | Logs de acceso a evidencia |

#### T8: Manipulación de apoyos comunitarios

| Aspecto | Detalle |
|---------|---------|
| **Tipo** | Manipulación de datos |
| **Riesgo** | BAJO-MEDIO |
| **Vector** | Vote stuffing via bots o VPN |
| **Mitigación técnica** | Fingerprinting de dispositivo + rate limiting, deduplicación por fingerprint, actualización asíncrona del contador |
| **Mitigación UX** | No mostrar ranking exacto, solo indicadores relativos |
| **Mitigación operativa** | Monitoreo de patrones anómalos de apoyo |

### Headers de Seguridad (Nivel MVP)

```
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' api.domain.com;
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 0
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Strict-Transport-Security: max-age=31536000; includeSubDomains
```

---

## 7. ROADMAP DE IMPLEMENTACIÓN EN FASES

### Fase 0 – Fundacional (Semana 1-2)

**Objetivos**: Infraestructura base lista para desarrollo

**Entregables**:
- [ ] Proyecto Next.js 15 inicializado con App Router
- [ ] Proyecto NestJS inicializado con módulos base
- [ ] PostgreSQL configurado con schema y migraciones iniciales (Prisma)
- [ ] MinIO configurado con buckets
- [ ] Docker Compose para entorno local
- [ ] CI básico (lint + type check)
- [ ] Configuración de ESLint, Prettier, Husky
- [ ] Variables de entorno documentadas
- [ ] Design system base (tokens del repo sentinel-platform migrados)

**Criterios de completitud**:
- `docker compose up` levanta todos los servicios
- Las migraciones corren sin errores
- Los tests de smoke pasan
- El frontend renderiza la landing page base

---

### Fase 1 – MVP Core (Semana 3-6)

**Objetivos**: Flujo completo denunciante → moderador → público

**Entregables**:
- [ ] Formulario multi-paso de denuncia (frontend)
- [ ] API de creación de casos con cifrado de datos del denunciante
- [ ] Upload de evidencia a MinIO
- [ ] Google OAuth para moderadores
- [ ] Panel de moderación (lista + detalle + acciones)
- [ ] Vista pública de casos verificados
- [ ] Explorador con filtros y búsqueda
- [ ] Detalle de caso público
- [ ] Consulta de estado por tracking code
- [ ] Sistema de apoyo comunitario
- [ ] Audit log básico
- [ ] Landing page con stats y trust indicators

**Criterios de completitud**:
- Un denunciante puede enviar una denuncia completa
- Un moderador puede verificar un caso
- Un usuario público puede ver casos verificados
- Los datos del denunciante están cifrados en DB
- El audit log registra acciones de moderación

---

### Fase 2 – Seguridad Reforzada (Semana 7-8)

**Objetivos**: Hardening de seguridad y panel de comunicadores

**Entregables**:
- [ ] Panel de comunicadores con datos extendidos
- [ ] Exportación de datos para comunicadores
- [ ] Rate limiting por endpoint
- [ ] CAPTCHA en formulario de denuncia
- [ ] EXIF stripping en imágenes
- [ ] Headers de seguridad completos (CSP, HSTS, etc.)
- [ ] Signed URLs temporales para evidencia
- [ ] Validación de magic bytes en uploads
- [ ] Mejoras en audit log (más granularidad)
- [ ] Sesiones con fingerprint de dispositivo

**Criterios de completitud**:
- Comunicadores pueden acceder a su panel y exportar datos
- Rate limiting funciona y bloquea abuso
- CAPTCHA bloquea bots
- Evidencia solo accesible via signed URLs temporales
- Scan de seguridad básico no reporta vulnerabilidades críticas

---

### Fase 3 – Escalabilidad y Observabilidad (Semana 9-10+)

**Objetivos**: Preparar para producción y crecimiento

**Entregables**:
- [ ] Sentry integrado para error tracking
- [ ] Logs estructurados con Pino
- [ ] Health checks y readiness probes
- [ ] Backup automatizado de PostgreSQL
- [ ] Monitoreo de uptime
- [ ] Documentación de API (Swagger/OpenAPI)
- [ ] Guía de operaciones y runbooks
- [ ] Optimización de queries (EXPLAIN ANALYZE)
- [ ] Cache de consultas frecuentes (Redis o in-memory)
- [ ] Tests E2E para flujos críticos

**Criterios de completitud**:
- Sentry captura errores en producción
- Backups se ejecutan automáticamente
- Documentación de API completa
- Performance: < 200ms p95 en queries principales
- Tests E2E cubren: denuncia, moderación, exploración

---

## 8. BACKLOG INICIAL (Nivel Ingeniería)

### Infraestructura

- [ ] INF-001: Docker Compose con PostgreSQL, MinIO, Redis
- [ ] INF-002: Inicializar proyecto Next.js 15 con App Router
- [ ] INF-003: Inicializar proyecto NestJS con estructura modular
- [ ] INF-004: Configurar Prisma con schema inicial y migraciones
- [ ] INF-005: Configurar MinIO con buckets (evidence-private)
- [ ] INF-006: Configurar ESLint + Prettier + Husky en ambos repos
- [ ] INF-007: Variables de entorno con validación (.env.example)
- [ ] INF-008: CI pipeline (GitHub Actions): lint + type check + test
- [ ] INF-009: Configurar Caddy como reverse proxy local

### Backend

- [ ] BE-001: Módulo Auth (Google OAuth + JWT + refresh tokens)
- [ ] BE-002: Módulo Users (CRUD + roles + invitaciones)
- [ ] BE-003: Módulo Cases (crear, listar, detalle, tracking)
- [ ] BE-004: Módulo Crypto (AES-256-GCM encrypt/decrypt service)
- [ ] BE-005: Módulo Evidence (upload, validación, signed URLs)
- [ ] BE-006: Módulo Moderation (cola, acciones, cambio de estado)
- [ ] BE-007: Módulo Support (apoyo comunitario + deduplicación)
- [ ] BE-008: Módulo Audit (interceptor global + servicio de log)
- [ ] BE-009: Módulo Communicator (panel, export, stats)
- [ ] BE-010: Guards de autorización por roles
- [ ] BE-011: Rate limiting middleware
- [ ] BE-012: Validation pipes globales (class-validator)
- [ ] BE-013: Exception filters personalizados
- [ ] BE-014: Seed de datos iniciales (roles, admin)
- [ ] BE-015: Full-text search en casos (PostgreSQL tsvector)

### Frontend

- [ ] FE-001: Design system (tokens, componentes base de sentinel-platform)
- [ ] FE-002: Layout base (Header, Footer, navegación responsive)
- [ ] FE-003: Landing page (hero, stats, trust indicators, CTA)
- [ ] FE-004: Formulario multi-paso de denuncia
- [ ] FE-005: Página de confirmación con tracking code
- [ ] FE-006: Explorador de casos (grid, filtros, búsqueda)
- [ ] FE-007: Detalle de caso público (info, timeline, apoyo)
- [ ] FE-008: Consulta de estado por tracking code
- [ ] FE-009: Login con Google OAuth
- [ ] FE-010: Panel de moderación (tabla, detalle, acciones)
- [ ] FE-011: Panel de comunicadores (tabla, filtros, export)
- [ ] FE-012: Página About/Sobre (misión, proceso, seguridad)
- [ ] FE-013: Página 404
- [ ] FE-014: Loading states y skeletons
- [ ] FE-015: Error boundaries y mensajes de error
- [ ] FE-016: SEO meta tags y Open Graph

### Seguridad

- [ ] SEC-001: Implementar cifrado AES-256-GCM para reporter_profiles
- [ ] SEC-002: Configurar CAPTCHA (hCaptcha o Cloudflare Turnstile)
- [ ] SEC-003: Implementar rate limiting por IP y por endpoint
- [ ] SEC-004: Configurar headers de seguridad (Helmet + CSP)
- [ ] SEC-005: Implementar EXIF stripping en imágenes subidas
- [ ] SEC-006: Validar magic bytes de archivos subidos
- [ ] SEC-007: Implementar signed URLs temporales para evidencia
- [ ] SEC-008: Configurar CORS restrictivo
- [ ] SEC-009: JWT con RS256 y rotación de claves
- [ ] SEC-010: Sanitización de inputs HTML

### Moderación

- [ ] MOD-001: Cola de casos pendientes ordenada por prioridad/fecha
- [ ] MOD-002: Vista de detalle de caso con todos los datos
- [ ] MOD-003: Acciones: verificar, rechazar, solicitar info
- [ ] MOD-004: Registro de razón obligatorio en rechazo
- [ ] MOD-005: Historial de acciones por caso (timeline)
- [ ] MOD-006: Notificación al denunciante cuando se solicita info

### Observabilidad

- [ ] OBS-001: Logging estructurado con Pino
- [ ] OBS-002: Integración con Sentry (error tracking)
- [ ] OBS-003: Health check endpoints (/health, /ready)
- [ ] OBS-004: Métricas básicas (request count, latency, error rate)
- [ ] OBS-005: Audit log viewer para admins

---

## 9. DECISIONES ABIERTAS

### Decisiones que requieren validación

| # | Decisión | Opciones | Impacto | Responsable |
|---|----------|----------|---------|-------------|
| D-001 | Proveedor de CAPTCHA | hCaptcha vs Cloudflare Turnstile vs reCAPTCHA | UX + privacidad. Turnstile es invisible y privacy-friendly | Tech lead |
| D-002 | Gestión de claves de cifrado | Env vars vs archivo separado vs HashiCorp Vault | Seguridad vs complejidad. Env vars para MVP, Vault para producción | DevOps |
| D-003 | Dominio y hosting | VPS propio vs servidor dedicado | Costo vs control | Product owner |
| D-004 | CDN para assets estáticos | Sin CDN vs Cloudflare free tier | Performance vs dependencia externa | Tech lead |
| D-005 | Email transaccional | Nodemailer + SMTP vs Resend vs ninguno en MVP | Necesario para notificaciones a denunciantes | Product owner |
| D-006 | Estrategia de backup | pg_dump cron vs WAL archiving vs streaming replica | Complejidad vs RPO/RTO. pg_dump es suficiente para MVP | DevOps |
| D-007 | Validación de archivos | Solo MIME + size vs escaneo antivirus | Seguridad vs complejidad de infra | Security |
| D-008 | Internacionalización futura | Solo español vs estructura i18n desde inicio | Costo de refactoring futuro si no se prepara | Product owner |

### Riesgos legales a evaluar

- **RL-001**: Marco legal de protección de datos aplicable (LOPD, GDPR equivalente local)
- **RL-002**: Responsabilidad legal por publicación de casos no verificados (si ocurriera)
- **RL-003**: Obligaciones de retención y eliminación de datos según jurisdicción
- **RL-004**: Protección legal del equipo operativo de la plataforma
- **RL-005**: Términos de uso y disclaimer de responsabilidad
- **RL-006**: Jurisdicción del hosting y sus implicaciones legales

### Supuestos que deben confirmarse con comunicadores

- **SC-001**: ¿Qué formato de exportación es más útil? (CSV, JSON, PDF)
- **SC-002**: ¿Qué datos extendidos necesitan que no estén en la vista pública?
- **SC-003**: ¿Necesitan acceso a datos históricos de verificación?
- **SC-004**: ¿Requieren alertas de nuevos casos verificados? (email, webhook)
- **SC-005**: ¿Es suficiente filtrar por categoría y país, o necesitan más dimensiones?
- **SC-006**: ¿Necesitan algún tipo de API para integración con sus propios sistemas?
