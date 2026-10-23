# 0002 — Two-layer authorization: permission matrix + RLS

Date: 2026-10-19
Status: Accepted

## Context

The system has four roles (admin, accountant, teacher, student) and data whose visibility depends on
relationships (a teacher may read students in their assigned sections; a student may read only their
own records). Role checks alone are too coarse; application checks alone are not trustworthy because
the Supabase client libraries allow direct PostgREST access with a user token.

## Decision

1. **Permission catalog.** Named permissions (`users.create`, `attendance.student.record`, …) live in
   `packages/shared/src/permissions` and are mirrored in the database (`permissions`,
   `role_permissions`). Per-user `user_permission_overrides` allow narrow grants/revokes; a revoke
   always wins over any role grant.
2. **Relationship scope in Postgres RLS.** Every table has Row Level Security enabled. Helper
   functions in the `private` schema (`private.has_permission`, `private.has_role`,
   `private.teaches_section`, …) are `SECURITY DEFINER` with pinned `search_path` so policies stay
   readable and cannot recurse.
3. **Server API for privileged writes.** Operations that need the Auth admin API or cross-table
   consistency (create user, reset password, suspend account, audit reads) run in Next.js route
   handlers under `/api/v1` using the secret key. They verify the caller with
   `auth.getClaims()` and re-check permissions before acting, then write an `audit_logs` entry.
4. **Audit trail.** Sensitive tables carry triggers that append to `audit_logs`; service-role
   operations write their own audit rows because triggers skip when there is no `auth.uid()`.

## Consequences

- RLS is the source of truth for reads; the web app and the future mobile app get identical
  enforcement through PostgREST.
- Scoping rule: broad (school-wide) row visibility is granted only to school management roles via
  `private.is_admin()` / `private.is_accountant()`, never via module permissions such as
  `students.read` — teacher and student roles also hold several of those permissions as feature
  flags, so using them for scope would leak rows across the school. Teachers and students reach rows
  through relationship/self policies; per-user revokes win everywhere RLS consults
  `private.has_permission`.
- The permission matrix must be kept in sync between code and seed SQL; a unit test asserts every
  role permission exists in the catalog and that `supabase/seed/seed.sql` mirrors the matrix exactly.
- `private.*` functions must never be exposed through the API schema; only `public` is exposed.
- Cross-table relationship policies (students ↔ student_enrollments ↔ student_attendance ↔
  profiles) must not reference each other's tables inline — Postgres aborts such queries with
  "infinite recursion detected in policy". Relationship checks go through the SECURITY DEFINER
  helpers (`private.teacher_teaches_student`, `private.student_belongs_to_school`, …), which bypass
  RLS inside the function body. See migration `20241019000009_rls_recursion_fix.sql`.
- RLS behavior is verified by `npm run test:rls` (impersonates users against the live database).
