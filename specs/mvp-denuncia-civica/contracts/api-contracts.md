# API Contracts: Denuncia Cívica MVP

**Base URL**: `/api/v1`
**Format**: JSON
**Auth**: Bearer JWT (where required)

---

## Response Envelope

All responses follow this structure:

```typescript
interface ApiResponse<T> {
  data: T;
  meta?: {
    total?: number;
    nextCursor?: string;
    hasPrevious?: boolean;
    hasNext?: boolean;
  };
  errors?: {
    code: string;
    message: string;
    field?: string;
  }[];
}
```

---

## Cases Module

### POST /api/v1/cases
**Auth**: Public (with CAPTCHA)
**Purpose**: Submit a new case (denuncia)

**Request Body**:
```typescript
{
  detainee: {
    name: string;           // required, max 255
    age?: number;           // optional, 1-120
    detentionDate: string;  // required, ISO date
    location: string;       // required, max 255
    country: string;        // required, ISO 3166-1 alpha-2
    category: CaseCategory; // required, enum
  };
  circumstances: string;    // required, min 20, max 5000
  reporter: {
    name?: string;          // optional, max 255
    email: string;          // required, valid email
    phone?: string;         // optional
    relationship?: string;  // optional, max 100
    isAnonymous: boolean;   // required
  };
  captchaToken: string;     // required, CAPTCHA validation token
}
```

**Response 201**:
```typescript
{
  data: {
    trackingCode: string;   // "DC-2026-XXXXX"
    message: string;        // Confirmation message
    createdAt: string;      // ISO timestamp
  }
}
```

---

### GET /api/v1/cases
**Auth**: Public
**Purpose**: List verified cases (public explorer)

**Query Params**:
```
?category=peaceful_protest
&country=VE
&search=nombre
&cursor=uuid
&limit=12
&sort=recent|support
```

**Response 200**:
```typescript
{
  data: {
    id: string;
    detaineeName: string;     // "Identidad protegida" si anonymized
    detaineeAge?: number;
    detentionDate: string;
    location: string;
    country: string;
    category: CaseCategory;
    summary: string;          // primeros 200 chars de circumstances
    status: "verified";
    isAnonymized: boolean;
    supportCount: number;
    publishedAt: string;
  }[];
  meta: {
    total: number;
    nextCursor?: string;
    hasNext: boolean;
  }
}
```

---

### GET /api/v1/cases/:id
**Auth**: Public
**Purpose**: Case detail (verified only for public)

**Response 200**:
```typescript
{
  data: {
    id: string;
    detaineeName: string;
    detaineeAge?: number;
    detentionDate: string;
    location: string;
    country: string;
    category: CaseCategory;
    circumstances: string;
    status: CaseStatus;
    isAnonymized: boolean;
    supportCount: number;
    publishedAt?: string;
    createdAt: string;
    timeline: {
      event: string;
      date: string;
      type: "info" | "success" | "warning";
    }[];
    evidence?: {             // solo si moderador/admin
      id: string;
      fileName: string;
      fileType: string;
      isVerified: boolean;
    }[];
  }
}
```

---

### GET /api/v1/cases/track/:trackingCode
**Auth**: Public
**Purpose**: Check case status by tracking code

**Response 200**:
```typescript
{
  data: {
    trackingCode: string;
    status: CaseStatus;
    statusLabel: string;    // Localized label
    lastUpdated: string;
    message?: string;       // If info_requested, generic message
  }
}
```

**Response 404**: Always returns generic "not found" (no info leak).

---

## Support Module

### POST /api/v1/cases/:id/support
**Auth**: Public
**Purpose**: Register community support for a case

**Headers**: `X-Fingerprint: <device-hash>`

**Response 201**:
```typescript
{
  data: {
    supportCount: number;   // Updated count
    supported: true;
  }
}
```

**Response 409**: Already supported (same fingerprint).

---

## Evidence Module

### POST /api/v1/cases/:caseId/evidence
**Auth**: Public (during case creation flow, with case token)
**Purpose**: Upload evidence file

**Request**: `multipart/form-data`
```
file: File (max 10MB, jpeg/png/pdf)
caseToken: string  // Temporary token from case creation
```

**Response 201**:
```typescript
{
  data: {
    id: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    uploadedAt: string;
  }
}
```

---

## Auth Module

### GET /api/v1/auth/google
**Purpose**: Initiate Google OAuth flow
**Redirects to**: Google consent screen

### GET /api/v1/auth/google/callback
**Purpose**: Handle OAuth callback
**Sets**: httpOnly cookie with refresh token
**Redirects to**: Frontend with access token in URL fragment

### POST /api/v1/auth/refresh
**Auth**: Cookie (refresh token)
**Purpose**: Refresh access token

**Response 200**:
```typescript
{
  data: {
    accessToken: string;
    expiresIn: number;      // seconds
  }
}
```

### POST /api/v1/auth/logout
**Auth**: Bearer JWT
**Purpose**: Invalidate refresh token

---

## Moderation Module

### GET /api/v1/moderation/queue
**Auth**: Moderator, Admin
**Purpose**: List cases pending review

**Query Params**: `?status=submitted|under_review|info_requested&cursor=&limit=20`

**Response 200**:
```typescript
{
  data: {
    id: string;
    trackingCode: string;
    detaineeName: string;
    location: string;
    category: string;
    status: CaseStatus;
    createdAt: string;
    evidenceCount: number;
  }[];
  meta: { total, nextCursor, hasNext }
}
```

---

### GET /api/v1/moderation/cases/:id
**Auth**: Moderator, Admin
**Purpose**: Full case detail for moderation (includes reporter info for non-anonymous)

**Response 200**: Same as GET /cases/:id but includes:
```typescript
{
  data: {
    // ...all case fields...
    reporter?: {               // null if is_anonymous
      relationship: string;
      // NO encrypted fields exposed
    };
    evidence: {
      id: string;
      fileName: string;
      fileType: string;
      fileSize: number;
      isVerified: boolean;
      signedUrl: string;       // Temporary URL, 5 min TTL
    }[];
    verificationHistory: {
      action: string;
      moderatorName: string;
      reason?: string;
      createdAt: string;
    }[];
  }
}
```

---

### PATCH /api/v1/moderation/cases/:id/action
**Auth**: Moderator, Admin
**Purpose**: Take moderation action on a case

**Request Body**:
```typescript
{
  action: "verify" | "reject" | "request_info" | "reopen";
  reason?: string;           // Required for reject, request_info
  notes?: string;            // Internal moderator notes
}
```

**Response 200**:
```typescript
{
  data: {
    id: string;
    previousStatus: CaseStatus;
    newStatus: CaseStatus;
    action: string;
    moderatorId: string;
    createdAt: string;
  }
}
```

---

## Communicator Module

### GET /api/v1/communicator/cases
**Auth**: Communicator, Admin
**Purpose**: List verified cases with extended data

**Query Params**: Same as public cases + `&dateFrom=&dateTo=`

**Response 200**: Similar to public cases but with additional fields:
```typescript
{
  data: {
    // ...all public case fields...
    circumstances: string;     // Full text (not truncated)
    verifiedAt: string;
    verifiedBy: string;        // Moderator name
    evidenceCount: number;
  }[];
}
```

---

### GET /api/v1/communicator/export
**Auth**: Communicator, Admin
**Purpose**: Export filtered cases

**Query Params**: Same filters + `&format=csv|json`

**Response 200**: File download with Content-Disposition header.

---

### GET /api/v1/communicator/stats
**Auth**: Communicator, Admin

**Response 200**:
```typescript
{
  data: {
    totalCases: number;
    verifiedCases: number;
    totalSupports: number;
    casesByCategory: { category: string; count: number; }[];
    casesByCountry: { country: string; count: number; }[];
    casesByMonth: { month: string; count: number; }[];
  }
}
```

---

## Admin Module

### GET /api/v1/admin/users
**Auth**: Admin
**Response**: List of users with roles

### POST /api/v1/admin/users/invite
**Auth**: Admin
**Request**: `{ email: string; role: "moderator" | "communicator" }`

### GET /api/v1/admin/audit-logs
**Auth**: Admin
**Query Params**: `?action=&entityType=&actorId=&dateFrom=&dateTo=&cursor=&limit=50`

---

## Enums

```typescript
type CaseStatus = "draft" | "submitted" | "under_review" | "verified" | "rejected" | "info_requested";

type CaseCategory = "peaceful_protest" | "freedom_of_expression" | "human_rights" | "community_leadership" | "student_protest" | "legal_defense" | "journalism" | "other";

type ModerationAction = "verify" | "reject" | "request_info" | "reassign" | "reopen";

type UserRole = "admin" | "moderator" | "communicator";
```

---

## Error Codes

| HTTP | Code | Description |
|------|------|-------------|
| 400 | VALIDATION_ERROR | Invalid input data |
| 401 | UNAUTHORIZED | Missing or invalid token |
| 403 | FORBIDDEN | Insufficient permissions |
| 404 | NOT_FOUND | Resource not found |
| 409 | CONFLICT | Duplicate action (e.g., already supported) |
| 413 | FILE_TOO_LARGE | Upload exceeds 10MB |
| 415 | UNSUPPORTED_TYPE | File type not allowed |
| 422 | INVALID_CAPTCHA | CAPTCHA validation failed |
| 429 | RATE_LIMITED | Too many requests |
| 500 | INTERNAL_ERROR | Server error (no details exposed) |
