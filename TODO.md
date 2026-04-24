# Setup TODO

- [x] Create `.env` file with DATABASE_URL, NEXTAUTH_SECRET, NEXTAUTH_URL
- [x] Install Bun runtime (v1.3.13)
- [x] Install project dependencies (bun install)
- [x] Generate Prisma Client (bunx prisma generate)
- [x] Push database schema (bunx prisma db push)
- [x] Seed database with sample data (bun run prisma/seed.ts)
- [x] Start Next.js dev server (bun dev)
- [x] Hardcode auth credentials — login works without database lookups
- [x] Re-seed DB with matching user IDs for data consistency

# Setup Complete!

The Expense Management System is now running at:
**http://localhost:3000**

## Hardcoded Login Credentials (No DB required for auth)

| Email | Name | Role | Password |
|-------|------|------|----------|
| employee@company.com | Ravi Patel | EMPLOYEE | password123 |
| manager@company.com | Anita Desai | MANAGER | password123 |
| srmanager@company.com | Rajesh Kumar | SENIOR_MANAGER | password123 |
| finance@company.com | Priya Sharma | FINANCE | password123 |
| ithead@company.com | Vikram Rao | IT_HEAD | password123 |
| hr@company.com | Sunita Joshi | HR | password123 |

## Auth Changes Made
- `src/lib/auth.ts` — Added `HARDCODED_USERS` array and helper functions; `getSession()` now validates against hardcoded users instead of DB lookups.
- `src/app/api/auth/login/route.ts` — Login now uses `getHardcodedUserByEmail()` with direct password comparison; no Prisma queries during authentication.
- `prisma/seed.ts` — Updated to use the same `user-1` through `user-6` IDs so expenses/approvals link correctly to hardcoded users.

## Tech Stack
- Next.js 16 (App Router)
- React 19 + TypeScript
- Prisma ORM + SQLite
- Tailwind CSS v4 + shadcn/ui
- Bun (package manager & runtime)

