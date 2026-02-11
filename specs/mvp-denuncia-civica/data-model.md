# Data Model: Denuncia Cívica MVP

**Created**: 2026-02-11
**Status**: Draft

---

## 3. MODELO DE DOMINIO

### Entidades y Relaciones

```
User (1) ──── (N) VerificationRecord
  │
  └── Role (M:N via user_roles)

Case (1) ──── (1) ReporterProfile [cifrado]
  │
  ├── (N) CaseEvidence
  ├── (N) VerificationRecord
  └── (N) SupportAction

AuditLog ──── registra todas las acciones
```

### Entidad: User

| Atributo | Descripción |
|----------|-------------|
| id | UUID, PK |
| email | Email del usuario autenticado |
| name | Nombre visible |
| avatar_url | URL de avatar (OAuth) |
| provider | Proveedor OAuth (google) |
| provider_id | ID del proveedor |
| is_active | Estado de la cuenta |
| last_login_at | Último acceso |
| created_at | Fecha de creación |

**Roles posibles**: `admin`, `moderator`, `communicator`

**Reglas de negocio**:
- Solo usuarios invitados por admin pueden tener rol
- Un usuario puede tener múltiples roles
- El login solo es requerido para roles internos

---

### Entidad: ReporterProfile

| Atributo | Descripción | Sensible |
|----------|-------------|----------|
| id | UUID, PK | No |
| case_id | FK a Case | No |
| encrypted_name | Nombre del denunciante | **CIFRADO** |
| encrypted_email | Email del denunciante | **CIFRADO** |
| encrypted_phone | Teléfono (opcional) | **CIFRADO** |
| relationship | Relación con el detenido | No |
| is_anonymous | Si desea anonimato total | No |
| encryption_key_id | Referencia a la clave usada | No |
| created_at | Fecha de creación | No |

**Reglas de negocio**:
- Datos personales SIEMPRE cifrados en reposo (AES-256-GCM)
- Si `is_anonymous = true`, los datos cifrados no pueden ser descifrados ni por moderadores
- La clave de cifrado se gestiona fuera de la base de datos
- Relación 1:1 con Case, pero tabla separada para aislamiento

---

### Entidad: Case

| Atributo | Descripción |
|----------|-------------|
| id | UUID, PK |
| tracking_code | Código público (DC-2026-XXXXX) |
| detainee_name | Nombre del detenido |
| detainee_age | Edad aproximada |
| detention_date | Fecha de detención |
| location | Ubicación (ciudad, país) |
| country | País (ISO 3166-1 alpha-2) |
| category | Categoría del caso |
| circumstances | Descripción de circunstancias |
| status | Estado actual del caso |
| is_anonymized | Si el nombre del detenido está protegido |
| support_count | Contador de apoyos (desnormalizado) |
| published_at | Fecha de publicación pública |
| created_at | Fecha de creación |
| updated_at | Última actualización |

**Estados posibles (CaseStatus)**:
```
draft → submitted → under_review → verified | rejected | info_requested
                                     info_requested → under_review
```

- `draft`: Borrador (no enviado, reservado para futuro)
- `submitted`: Enviado por denunciante
- `under_review`: En revisión por moderador
- `verified`: Verificado y publicado
- `rejected`: Rechazado con motivo
- `info_requested`: Se solicitó más información

**Categorías**:
- `peaceful_protest` - Manifestación pacífica
- `freedom_of_expression` - Libertad de expresión
- `human_rights` - Derechos humanos
- `community_leadership` - Liderazgo comunitario
- `student_protest` - Protesta estudiantil
- `legal_defense` - Defensa legal
- `journalism` - Periodismo
- `other` - Otro

**Reglas de negocio**:
- `tracking_code` es único y generado al crear el caso
- Solo casos con `status = verified` son visibles públicamente
- `detainee_name` puede mostrarse como "Identidad protegida" si `is_anonymized = true`
- `support_count` se actualiza con trigger o job, no en tiempo real

---

### Entidad: CaseEvidence

| Atributo | Descripción | Sensible |
|----------|-------------|----------|
| id | UUID, PK | No |
| case_id | FK a Case | No |
| file_key | Clave del archivo en S3 | **PRIVADO** |
| file_name | Nombre original del archivo | No |
| file_type | MIME type | No |
| file_size | Tamaño en bytes | No |
| is_verified | Si el moderador validó la evidencia | No |
| uploaded_at | Fecha de carga | No |

**Reglas de negocio**:
- Archivos almacenados en S3 compatible (MinIO), NUNCA en la base de datos
- `file_key` apunta a bucket privado, no accesible públicamente
- Tipos permitidos: image/jpeg, image/png, application/pdf
- Tamaño máximo por archivo: 10MB
- Máximo 5 archivos por caso

---

### Entidad: VerificationRecord

| Atributo | Descripción |
|----------|-------------|
| id | UUID, PK |
| case_id | FK a Case |
| moderator_id | FK a User |
| action | Acción tomada |
| previous_status | Estado anterior |
| new_status | Estado nuevo |
| reason | Motivo de la decisión |
| notes | Notas internas del moderador |
| created_at | Fecha de la acción |

**Acciones posibles**: `verify`, `reject`, `request_info`, `reassign`, `reopen`

**Reglas de negocio**:
- Registro inmutable (no se actualiza ni elimina)
- Siempre vinculado a un moderador autenticado
- El motivo es obligatorio para `reject` y `request_info`

---

### Entidad: SupportAction

| Atributo | Descripción |
|----------|-------------|
| id | UUID, PK |
| case_id | FK a Case |
| fingerprint | Hash del dispositivo/IP (NO la IP real) |
| created_at | Fecha del apoyo |

**Reglas de negocio**:
- Un fingerprint solo puede apoyar un caso una vez
- No se almacena IP real, solo hash para deduplicación
- Sin autenticación requerida
- Rate limited: máx 10 apoyos por fingerprint por hora

---

### Entidad: AuditLog

| Atributo | Descripción |
|----------|-------------|
| id | UUID, PK |
| actor_id | FK a User (nullable para acciones anónimas) |
| actor_type | Tipo: `system`, `moderator`, `admin`, `anonymous` |
| action | Acción realizada |
| entity_type | Tipo de entidad afectada |
| entity_id | ID de la entidad afectada |
| metadata | JSON con datos adicionales |
| ip_hash | Hash de la IP (no la IP real) |
| created_at | Timestamp |

**Reglas de negocio**:
- Tabla append-only (INSERT, nunca UPDATE/DELETE)
- Particionada por mes para rendimiento
- Retención mínima de 2 años
- Accesible solo por rol `admin`

---

### Entidad: Role (tabla de lookup)

| Atributo | Descripción |
|----------|-------------|
| id | UUID, PK |
| name | Nombre del rol |
| description | Descripción |

**Valores**: `admin`, `moderator`, `communicator`

### Tabla: user_roles (M:N)

| Atributo | Descripción |
|----------|-------------|
| user_id | FK a User |
| role_id | FK a Role |
| granted_by | FK a User (quien asignó) |
| granted_at | Fecha de asignación |

---

## 4. DATA MODEL (Nivel Técnico)

### Tabla: users

```
users
├── id              UUID          PK, DEFAULT gen_random_uuid()
├── email           VARCHAR(255)  NOT NULL, UNIQUE
├── name            VARCHAR(255)  NOT NULL
├── avatar_url      VARCHAR(512)  NULLABLE
├── provider        VARCHAR(50)   NOT NULL DEFAULT 'google'
├── provider_id     VARCHAR(255)  NOT NULL
├── is_active       BOOLEAN       NOT NULL DEFAULT true
├── last_login_at   TIMESTAMPTZ   NULLABLE
├── created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
└── updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()

INDEXES:
  - UNIQUE(provider, provider_id)
  - idx_users_email (email)
```

### Tabla: roles

```
roles
├── id              UUID          PK, DEFAULT gen_random_uuid()
├── name            VARCHAR(50)   NOT NULL, UNIQUE
└── description     VARCHAR(255)  NULLABLE

SEED DATA: admin, moderator, communicator
```

### Tabla: user_roles

```
user_roles
├── user_id         UUID          FK → users(id) ON DELETE CASCADE
├── role_id         UUID          FK → roles(id) ON DELETE CASCADE
├── granted_by      UUID          FK → users(id) NULLABLE
└── granted_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()

PK: (user_id, role_id)
INDEXES:
  - idx_user_roles_user (user_id)
  - idx_user_roles_role (role_id)
```

### Tabla: cases

```
cases
├── id              UUID          PK, DEFAULT gen_random_uuid()
├── tracking_code   VARCHAR(20)   NOT NULL, UNIQUE
├── detainee_name   VARCHAR(255)  NOT NULL
├── detainee_age    SMALLINT      NULLABLE
├── detention_date  DATE          NOT NULL
├── location        VARCHAR(255)  NOT NULL
├── country         CHAR(2)       NOT NULL
├── category        VARCHAR(50)   NOT NULL
├── circumstances   TEXT          NOT NULL
├── status          VARCHAR(20)   NOT NULL DEFAULT 'submitted'
├── is_anonymized   BOOLEAN       NOT NULL DEFAULT false
├── support_count   INTEGER       NOT NULL DEFAULT 0
├── published_at    TIMESTAMPTZ   NULLABLE
├── created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
└── updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()

INDEXES:
  - UNIQUE(tracking_code)
  - idx_cases_status (status)
  - idx_cases_country (country)
  - idx_cases_category (category)
  - idx_cases_status_published (status, published_at) WHERE status = 'verified'
  - idx_cases_created (created_at DESC)
  - idx_cases_search (GIN index on detainee_name, location, circumstances) -- full text search

CHECK CONSTRAINTS:
  - status IN ('draft','submitted','under_review','verified','rejected','info_requested')
  - category IN ('peaceful_protest','freedom_of_expression','human_rights',
                  'community_leadership','student_protest','legal_defense','journalism','other')
```

### Tabla: reporter_profiles [DATOS SENSIBLES]

```
reporter_profiles
├── id                  UUID          PK, DEFAULT gen_random_uuid()
├── case_id             UUID          FK → cases(id) ON DELETE CASCADE, UNIQUE
├── encrypted_name      BYTEA         NULLABLE  [CIFRADO AES-256-GCM]
├── encrypted_email     BYTEA         NOT NULL  [CIFRADO AES-256-GCM]
├── encrypted_phone     BYTEA         NULLABLE  [CIFRADO AES-256-GCM]
├── relationship        VARCHAR(100)  NULLABLE
├── is_anonymous        BOOLEAN       NOT NULL DEFAULT false
├── encryption_key_id   VARCHAR(100)  NOT NULL
└── created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()

INDEXES:
  - UNIQUE(case_id)

NOTA: Esta tabla debería idealmente estar en un schema separado
      con permisos restringidos a nivel de PostgreSQL.
```

### Tabla: case_evidence

```
case_evidence
├── id              UUID          PK, DEFAULT gen_random_uuid()
├── case_id         UUID          FK → cases(id) ON DELETE CASCADE
├── file_key        VARCHAR(512)  NOT NULL  [PRIVADO - clave S3]
├── file_name       VARCHAR(255)  NOT NULL
├── file_type       VARCHAR(100)  NOT NULL
├── file_size       INTEGER       NOT NULL
├── is_verified     BOOLEAN       NOT NULL DEFAULT false
└── uploaded_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW()

INDEXES:
  - idx_evidence_case (case_id)

CHECK CONSTRAINTS:
  - file_type IN ('image/jpeg','image/png','application/pdf')
  - file_size <= 10485760 (10MB)
```

### Tabla: verification_records

```
verification_records
├── id              UUID          PK, DEFAULT gen_random_uuid()
├── case_id         UUID          FK → cases(id) ON DELETE CASCADE
├── moderator_id    UUID          FK → users(id)
├── action          VARCHAR(20)   NOT NULL
├── previous_status VARCHAR(20)   NOT NULL
├── new_status      VARCHAR(20)   NOT NULL
├── reason          TEXT          NULLABLE
├── notes           TEXT          NULLABLE
└── created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()

INDEXES:
  - idx_verification_case (case_id)
  - idx_verification_moderator (moderator_id)
  - idx_verification_created (created_at DESC)

CHECK CONSTRAINTS:
  - action IN ('verify','reject','request_info','reassign','reopen')
```

### Tabla: support_actions

```
support_actions
├── id              UUID          PK, DEFAULT gen_random_uuid()
├── case_id         UUID          FK → cases(id) ON DELETE CASCADE
├── fingerprint     VARCHAR(64)   NOT NULL
└── created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()

INDEXES:
  - UNIQUE(case_id, fingerprint)
  - idx_support_case (case_id)
```

### Tabla: audit_logs

```
audit_logs
├── id              UUID          PK, DEFAULT gen_random_uuid()
├── actor_id        UUID          NULLABLE FK → users(id)
├── actor_type      VARCHAR(20)   NOT NULL
├── action          VARCHAR(100)  NOT NULL
├── entity_type     VARCHAR(50)   NOT NULL
├── entity_id       UUID          NULLABLE
├── metadata        JSONB         NULLABLE
├── ip_hash         VARCHAR(64)   NULLABLE
└── created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()

INDEXES:
  - idx_audit_actor (actor_id)
  - idx_audit_entity (entity_type, entity_id)
  - idx_audit_created (created_at DESC)
  - idx_audit_action (action)

PARTITIONING: RANGE por created_at (mensual)

NOTA: Tabla append-only. NO se permite UPDATE ni DELETE.
```

### Campos que DEBEN cifrarse

| Tabla | Campo | Método |
|-------|-------|--------|
| reporter_profiles | encrypted_name | AES-256-GCM |
| reporter_profiles | encrypted_email | AES-256-GCM |
| reporter_profiles | encrypted_phone | AES-256-GCM |

### Campos marcados como PRIVADOS (no exponer en API pública)

| Tabla | Campo | Motivo |
|-------|-------|--------|
| case_evidence | file_key | Clave interna de storage |
| audit_logs | ip_hash | Dato operativo |
| reporter_profiles | * (todos) | Datos del denunciante |
| users | provider_id | Dato de autenticación |

---

## Diagrama de Relaciones

```
┌──────────┐     ┌──────────────┐     ┌───────────┐
│  roles   │◄────┤  user_roles  ├────►│   users   │
└──────────┘     └──────────────┘     └─────┬─────┘
                                            │
                                            │ moderator_id
                                            ▼
┌──────────────────┐    ┌─────────────────────────────┐
│ reporter_profiles │◄───┤           cases              │
│   [CIFRADO]       │    │                             │
└──────────────────┘    └──────┬──────────┬───────────┘
                               │          │
                    case_id    │          │  case_id
                               ▼          ▼
                    ┌────────────┐  ┌──────────────────┐
                    │case_evidence│  │verification_records│
                    └────────────┘  └──────────────────┘
                               │
                    case_id    │
                               ▼
                    ┌────────────────┐
                    │support_actions  │
                    └────────────────┘

┌────────────────┐
│  audit_logs    │  ← Registra TODO (append-only)
└────────────────┘
```
