# 0001 — Username sign-in via synthetic email addresses

Date: 2026-10-19
Status: Accepted

## Context

Students (and many staff) in this school do not have personal email addresses. Requiring email for
Supabase Auth would block account creation for a large part of the user base and add friction for
everyone else.

## Decision

- Users sign in with a **username** only.
- Supabase Auth is used unchanged, mapping each username to a deterministic synthetic address:
  `<lowercase-username>@jeb.internal` (domain constant `SYNTHETIC_EMAIL_DOMAIN`).
- Usernames are 3–30 characters, `[a-z0-9][a-z0-9._-]{2,29}`, globally unique (enforced in
  `profiles.username` and mirrored in `auth.users.email`), and immutable after creation.
- There is no public signup. Admins create accounts with a one-time temporary password and the
  profile flag `must_change_password`, which is cleared after the forced first change.
- Because students cannot receive mail, password reset for students is admin-assisted: an admin
  triggers a reset that issues a new temporary password. An optional `recovery_email` can be stored
  for staff who want self-service later.

## Consequences

- The `jeb.internal` domain must never be routable; it is purely an Auth key. Password reset emails
  must never be sent to synthetic addresses.
- Changing a username later would mean migrating the Auth email; we treat usernames as permanent to
  avoid that class of bugs.
- Admin UI must surface the temporary password exactly once at creation/reset time.
