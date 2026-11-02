# JEB School Management System — Data Reference

> Single source of truth for the demo/testing data, accounts, and database state.
> Last updated: 2026-10-25

---

## 1. Project

| Item               | Value                                                      |
| ------------------ | ---------------------------------------------------------- |
| App name           | JEB OS (JEB Schools & Colleges)                            |
| Repo               | `Ahmed-Rehmat-Khan/JEB_School_Management_System` (private) |
| Web app dir        | `apps/web`                                                 |
| Framework          | Next.js 16.4.2 (App Router), React 19.3.1, Tailwind v4     |
| DB                 | Supabase (Postgres) — schema + RLS                         |
| Default dev server | `http://127.0.0.1:3002` (prod build, `next start -p 3002`) |

---

## 2. Campuses

| Code    | Name                            | UUID                                   |
| ------- | ------------------------------- | -------------------------------------- |
| `MAWBC` | MAWBC Boys Campus (Blue/Brown)  | `00000000-0000-0000-0000-000000000002` |
| `MINGC` | MINGC Girls Campus (Pink/White) | `00000000-0000-0000-0000-000000000003` |
| `GROUP` | Head office (no campus)         | `null`                                 |

School row: `code = JEB`, id `00000000-0000-0000-0000-000000000001`.

Campus theme is applied via `data-campus` attribute: `group` / `mawbc` / `mingc`.

---

## 3. Academic Year

| Field      | Value                                  |
| ---------- | -------------------------------------- |
| Name       | 2026-2027                              |
| Is current | yes                                    |
| ID         | `00000000-0000-0000-0000-000000000003` |

---

## 4. Sections (10 total)

Class 7-A → MINGC, Class 8-A → MAWBC, the rest shared (`campus_id = null`).

| Class                            | Campus                |
| -------------------------------- | --------------------- |
| Class 1-A … Class 6-A, 9-A, 10-A | shared (all campuses) |
| Class 7-A                        | MINGC only            |
| Class 8-A                        | MAWBC only            |

---

## 5. Accounts & Passwords (demo/testing)

All passwords follow the `<name>123` pattern for easy typing. Auth email = `${username}@jeb.internal`.

### Admins (3)

| Username      | Password     | Campus                | Role  |
| ------------- | ------------ | --------------------- | ----- |
| `hamida.jeb`  | `hamida123`  | GROUP (both campuses) | admin |
| `shabana.jeb` | `shabana123` | MAWBC                 | admin |
| `humaira.jeb` | `humaira123` | MINGC                 | admin |

### Teachers (3)

| Username      | Password   | Campus | Full name    |
| ------------- | ---------- | ------ | ------------ |
| `usman.teach` | `usman123` | MAWBC  | —            |
| `sadia.teach` | `sadia123` | MINGC  | —            |
| `imran.teach` | `imran123` | MAWBC  | Imran Khalid |

### Students (5) — all enrolled in 2026-2027

| Username       | Password    | Campus | Class / Roll     | Student code    |
| -------------- | ----------- | ------ | ---------------- | --------------- |
| `ahmad.study`  | `ahmad123`  | MAWBC  | Class 8 · roll 1 | (seeded)        |
| `ayesha.study` | `ayesha123` | MINGC  | Class 7 · roll 2 | (seeded)        |
| `zain.study`   | `zain123`   | MAWBC  | Class 8 · roll 2 | `JEB-2026-0003` |
| `fatima.study` | `fatima123` | MINGC  | Class 7 · roll 1 | `JEB-2026-0004` |
| `hina.study`   | `hina123`   | MINGC  | Class 6 · roll 1 | `JEB-2026-0005` |

### Accountants (2)

| Username    | Password   | Campus |
| ----------- | ---------- | ------ |
| `bilal.acc` | `bilal123` | MAWBC  |
| `sana.acc`  | `sana123`  | MINGC  |

### E2E test account

- Username: `e2e.admin`
- Password: stored in `apps/web/.env.local` as `E2E_ADMIN_PASSWORD` (auto-generated, not committed).
- Created via: `node apps/web/scripts/create-e2e-admin.mjs`

---

## 6. Test scripts

| Script                        | Location                                       | Purpose                                                       |
| ----------------------------- | ---------------------------------------------- | ------------------------------------------------------------- |
| `jeb-student-form-check.mjs`  | `C:\PROGRA~1\KMSpico\temp\opencode\`           | Student campus flow (8 checks)                                |
| `jeb-section-count-check.mjs` | `C:\PROGRA~1\KMSpico\temp\opencode\`           | Section counts (head 10 / MAWBC 9 / MINGC 9)                  |
| `jeb-academics-ui-check.mjs`  | `C:\PROGRA~1\KMSpico\temp\opencode\`           | Academics UI + PATCH guards                                   |
| `jeb-full-check.mjs`          | `C:\PROGRA~1\KMSpico\temp\opencode\`           | 9-role portal sweep                                           |
| `jeb-count-check.mjs`         | `C:\PROGRA~1\KMSpico\temp\opencode\`           | (misc count check)                                            |
| `create-e2e-admin.mjs`        | `apps/web/scripts/`                            | Idempotent e2e admin creation                                 |
| `seed-demo-accounts.mjs`      | `apps/web/scripts/`                            | Idempotent demo roster seeder (teachers/students/accountants) |
| Playwright e2e                | `apps/web/e2e/{auth,academics,public}.spec.ts` | 8 browser tests                                               |

Playwright must run with `$env:E2E_BASE_URL = 'http://127.0.0.1:3002'` (dev HMR is broken).

---

## 7. QA results (last run)

| Suite                    | Result                     |
| ------------------------ | -------------------------- |
| Unit tests (shared)      | 78 / 78 ✅                 |
| Typecheck (shared + web) | clean ✅                   |
| ESLint (web)             | clean ✅                   |
| Playwright e2e           | 8 / 8 ✅                   |
| Student campus flow      | 8 / 8 ✅                   |
| Section campus counts    | 5 / 5 ✅                   |
| Academics UI + guards    | 5 / 5 ✅                   |
| Full portal sweep        | 9 / 9 ✅                   |
| **Total**                | **125 checks, 0 failures** |

---

## 8. Git history (recent commits)

| Commit    | Message                                                                        |
| --------- | ------------------------------------------------------------------------------ |
| `141fe27` | scripts: idempotent demo roster seeder (3 teachers, 5 students, 2 accountants) |
| `dbb02ab` | ui: premium pass — ledger typography, motion-safe reveals, tactile states      |
| `4ba8531` | ci: defer CI workflow (pending `workflow` scope)                               |
| `1e8e014` | remove `__pycache__` pyc files, ignore                                         |
| `1b82755` | initial commit (511 files)                                                     |

Remote: `https://github.com/Ahmed-Rehmat-Khan/JEB_School_Management_System` (PRIVATE, branch `main`).

---

## 9. Known gaps / pending

- `.github/workflows/ci.yml` is untracked + gitignored — needs `gh auth login --scopes workflow` from the user's terminal to push.
- Dev `next dev` HMR is broken (`ERR_INVALID_HTTP_RESPONSE`) — QA runs on prod server only.
- QA scripts live in `C:\PROGRA~1\KMSpico\temp\opencode\` — moving them into `scripts/qa/` was offered but not confirmed by the user.
- `e2e.admin` password is auto-generated and only stored in the gitignored `.env.local`.
- Demo passwords are easy-to-type (`<name>123`) — fine for dev, **do not reuse in production**.

---

## 10. Quick reference — useful commands

```powershell
# Restart prod server
Get-NetTCPConnection -LocalPort 3002 -State Listen | % { Stop-Process -Id $_.OwningProcess -Force }
Start-Process node_modules\.bin\next.cmd -ArgumentList start,-p,3002 -WorkingDirectory apps\web -RedirectStandardOutput "C:\PROGRA~1\KMSpico\temp\opencode\jeb-prod-3002.log" -RedirectStandardError "C:\PROGRA~1\KMSpico\temp\opencode\jeb-prod-3002-err.log" -WindowStyle Hidden

# Re-seed demo accounts
cd apps\web; node scripts\seed-demo-accounts.mjs

# Re-run e2e
cd apps\web; $env:E2E_BASE_URL = 'http://127.0.0.1:3002'; npx playwright test
```
