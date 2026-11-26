# Entities & Relations (ER Diagrams)

## 1. Digital Document Workspace (`exam` Schema)

```mermaid
erDiagram
  DigitalFolder ||--o{ DigitalDocument : "organizes"
  DigitalDocument ||--o{ DigitalOriginal : "stores sources"
  DigitalDocument ||--o{ DigitalPage : "renders pages"
  DigitalDocument ||--o{ DigitalVersion : "tracks versions"
  DigitalDocument ||--o{ DigitalJob : "queues work"
  DigitalDocument ||--o{ DigitalDocument : "extracts problems"
  StudyWork ||--o{ DigitalDocument : "links scans"

  DigitalFolder {
    uuid id PK
    uuid ownerId
    string name
    datetime archivedAt
  }
  DigitalDocument {
    uuid id PK
    uuid ownerId
    uuid folderId FK
    string kind
    string title
    int latest
    int validated
    int sourceBytes
    int pageBytes
    int exportBytes
  }
  DigitalVersion {
    uuid documentId PK
    int number PK
    string kind
    json blocks
    json warnings
    string engine
  }
  DigitalJob {
    uuid id PK
    uuid documentId FK
    string kind
    string state
    int attempt
    uuid token
    datetime leasedUntil
    bytes artifact
  }
```

## 2. Authentication & Accounts (`auth` Schema)

```mermaid
erDiagram
  User ||--o| Student : "has student profile"
  User ||--o| Administrator : "has admin profile"
  User ||--o{ RefreshToken : "issues sessions"
```

## 3. Cross-Schema Boundaries
- `ownerId` / `userId` (`@db.Uuid`) in `exam`, `catalog`, `analytics`, `contact`, and `qcm` logically references `auth.User.id` without cross-schema SQL foreign keys.
- All ownership queries filter explicitly on `(ownerId, id)` (e.g., `@@unique([ownerId, id])` on `DigitalFolder` and `DigitalDocument`), preventing IDOR attacks at the query level.
