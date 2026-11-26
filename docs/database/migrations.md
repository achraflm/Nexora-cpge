# Database Migrations & Seeding

## 1. Generating Prisma Clients and Applying Migrations

From `backend/` (with PostgreSQL running on `127.0.0.1:5434` and `backend/.env` configured):

```bash
# Generate Prisma 6 clients for all 6 services
npm run db:generate

# Apply and verify migrations on a new local database
npm run db:migrate
npm run db:check
```

Each service uses Prisma Migrate with its dedicated `*_DATABASE_URL` (`?schema=<name>`).

## 2. Adopting an Existing Database

Use the [baseline adoption procedure](DATABASE_BASELINE.md#adopter-une-base-existante) for databases initialized before Prisma Migrate. The versioned migrations carry the legacy SQL changes.

## 3. Seeding Development Data

```bash
# Seed baseline accounts (auth-user-service)
npm run db:seed

# Seed full demo dataset across services
npm run db:seed:demo

# Import CPGE course & TD catalog prototypes
npm run courses:import
```
