# ByteQuest

ByteQuest is a complete capstone project: a gamified Computer Systems Servicing NC II learner application, an Instructor/Admin dashboard, and one shared Supabase backend with authoritative assessment and access-control workflows.

| | |
|---|---|
| **Web dashboard (Instructor / Admin)** | https://bytequest-alpha.vercel.app |
| **Android app (Learner)** | `ByteQuest-v1.2.0.apk` — download from the landing page (`ByteQuest-Landing/`) or the GitHub release |
| **Current version** | 1.2.0 (build 3) |
| **User manual** | [`docs/submission/ByteQuest_User_Manual.pdf`](docs/submission/ByteQuest_User_Manual.pdf) |
| **Demo video** | [`docs/demo-video/`](docs/demo-video/) |

## Features

**Learner (Android app)**
- Sign up with **email verification** (a branded confirmation link must be opened before first sign-in).
- 20 hands-on 2D simulation missions across COC1–COC4 (assemble, cable, configure servers, troubleshoot), in Practice and Assessment modes.
- Class quizzes and homework with deadlines, file uploads, and released results.
- Progress, XP, badges, streaks, and an opt-in class leaderboard.
- **Real-time notifications**: new assignments, graded work, deadline changes, and "due soon" reminders; unread badge, mark read / unread / all read.
- **Forgot / reset password** by secure one-time email link; **forced password change** when an administrator issued a temporary password.

**Instructor (web dashboard)**
- Classes, roster import (CSV), learner directory, and enrolment.
- Assign missions, quizzes (with AI-assisted drafting), and homework; evaluate and release results (never auto-released).
- Performance analytics, learner status board, and exportable reports.
- **Real-time notification bell**: learner submissions, auto-submitted quizzes, and roster sign-ups, with mark read / unread.

**Administrator (web dashboard)**
- Create Instructor/Learner accounts: the system generates a **temporary password, emails it**, expires it after 72 hours, and **forces a password change** at first sign-in. Re-issue a temporary password at any time.
- Change roles, deactivate/restore, and safely remove empty accounts.
- **Activity logs** with search and filters (category, role, outcome, date range) covering sign-in/sign-out, password changes, email verification, account, class, quiz, homework, and mission events.
- TESDA source governance, resource governance, system settings, system analytics and reports.

## Technology stack

| Layer | Technology |
|---|---|
| Mobile | Flutter 3.41 / Dart 3, `supabase_flutter`, Provider |
| Web | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, zod |
| Backend | Supabase: PostgreSQL 15, Auth, Row Level Security, Realtime, Storage |
| Email | Supabase Auth email templates (verification, recovery, password changed) + Resend HTTPS API (temporary-password credentials) |
| Hosting | Vercel (dashboard + daily cron jobs), Supabase Cloud |
| AI (optional) | OpenRouter (instructor quiz drafting, learner practice question generation) |

## System requirements

- **Learner app:** Android 7.0 (API 24) or newer, ~150 MB free storage, internet connection.
- **Dashboard:** current Chrome, Edge, Firefox, or Safari; 1280×720 or larger recommended.
- **Development:** Node.js 20+, pnpm 9, Flutter 3.41+, JDK 17, Android SDK (platform 36), Supabase CLI.

## Installation

1. **Database.** Create a Supabase project, then from the repository root run `supabase link --project-ref <ref>` and `supabase db push` (applies `supabase/migrations/` in order). In the Supabase dashboard → Authentication: enable **Confirm email**, set the Site URL to the dashboard URL, add `<dashboard>/auth/recover` and `<dashboard>/api/auth/confirm` to the redirect allow-list, configure custom SMTP, and paste the templates from `supabase/templates/` (confirmation, recovery, password changed).
2. **Dashboard.** `cd ByteQuest-Web-Dashboard`, copy `.env.example` to `.env.local`, fill it in (table below), then `pnpm install && pnpm dev`. Deploy with Vercel (root directory `ByteQuest-Web-Dashboard`), adding the same variables; `vercel.json` registers the daily cron jobs.
3. **Mobile.** `cd ByteQuest-Mobile-App`, copy `.env.example` to `.env`, fill it in, then `flutter pub get && flutter run`.
   **Release APK:** release builds are signed with the private keystore named in `android/key.properties` (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`; both files are gitignored, so keep a backup: every update must use the same key). Then:
   ```bash
   flutter build apk --release \
     --dart-define=BQ_SUPABASE_URL=https://<project>.supabase.co \
     --dart-define=BQ_SUPABASE_ANON_KEY=<publishable key> \
     --dart-define=BQ_PRACTICE_API_URL=https://<dashboard>/api/learner/practice
   ```
   Output: `build/app/outputs/flutter-apk/app-release.apk`. Copy it to `ByteQuest-Landing/downloads/ByteQuest-v<version>.apk` for the landing page.
4. **First administrator.** Sign up once, then promote the account in SQL: `update public.profiles set role = 'admin' where email = '<you>';` (all later accounts are created from **Users → Create account**).

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Dashboard | Browser-safe Supabase connection |
| `SUPABASE_SERVICE_ROLE_KEY` | Dashboard (server only) | Account provisioning, audit writes, cron jobs |
| `BYTEQUEST_SITE_URL` | Dashboard | Public dashboard URL used in email links |
| `RESEND_API_KEY`, `BYTEQUEST_EMAIL_FROM` | Dashboard (server only) | Emails temporary-password credentials (if empty, the password is shown once to the admin) |
| `CRON_SECRET` | Dashboard (server only) | Protects `/api/internal/*` cron routes |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Dashboard (server only, optional) | AI quiz drafting |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Mobile `.env` | Learner app Supabase connection |
| `PRACTICE_API_URL` | Mobile `.env` | Dashboard base URL for practice, recovery, session audit, password change |

### Test accounts

Evaluator test accounts (one per role) are listed in [`docs/submission/ByteQuest_Test_Accounts.md`](docs/submission/ByteQuest_Test_Accounts.md). They are not stored in this repository's code.

## Team

See [`docs/submission/ByteQuest_LMS_Submission.md`](docs/submission/ByteQuest_LMS_Submission.md) for the group number, members and roles, adviser, and institution.

## Repository map

- `ByteQuest-Mobile-App/` — Flutter/Dart learner application, simulations, missions, quizzes, resources, progress, results, and mobile platform projects.
- `ByteQuest-Web-Dashboard/` — Next.js/TypeScript Instructor and Admin dashboard, authentication, RBAC, analytics, reports, and realtime UI integration.
- `supabase/` — shared PostgreSQL/Auth/Storage/RLS/Realtime backend, ordered migrations, and rollback-only database lifecycle tests.
- `docs/` — project, audit, architecture, capstone, TESDA provenance, design, and historical documentation.
- `scripts/` — shared maintenance, provisioning, verification, and authenticated lifecycle scripts.

Supabase Auth and PostgreSQL are the shared identity and data authority. Roles are `learner`, `instructor`, and `admin`; assessment evaluation, criterion results, finalization, release, audit events, and gamification-side effects remain database-authoritative.

All 20 catalog mission IDs use the typed 2D `MissionSimulationScreen` for the
normal learner practice path. Server-issued `authoritative_mission_v1`
activities and the protected COC2 cable assessment retain their explicit
authoritative adapters; unknown mission IDs and template names fail closed.

The root `package.json` contains only the Node dependencies needed by repository-level Supabase and lifecycle scripts; the dashboard has its own package manifest and lockfile.

## Development commands

Mobile:

```bash
cd "ByteQuest-Mobile-App"
flutter pub get
flutter run
```

Web:

```bash
cd ByteQuest-Web-Dashboard
pnpm install
pnpm dev
```

Web verification:

```bash
cd ByteQuest-Web-Dashboard
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

Mobile verification:

```bash
cd "ByteQuest-Mobile-App"
flutter pub get
flutter test
flutter analyze
flutter build apk --debug
```

Shared Supabase commands are run from the repository root. The
`20260807085500_initial_schema.sql` artifact bootstraps an empty local database;
an existing database that already records migration version `20260807085500`
skips that baseline and receives only later forward migrations. Never use
`migration repair` or `db push --include-all` to make the histories agree.

For an isolated local stack:

```bash
supabase db reset --local
supabase test db
```

The rollback tests create fixtures inside transactions and leave the local
database unchanged. Do not point these commands at the live project.

Authenticated web/database lifecycle checks are exposed as scripts in `scripts/` and package commands in `ByteQuest-Web-Dashboard/package.json`. They require the local dashboard environment and appropriate test credentials.

The panel workflows (one active class per learner, roster skip and sign-up claim, and homework submission rules with uploads, grading and release) run against the local stack only with `pnpm test:panel-local` from `ByteQuest-Web-Dashboard`. They need the local `db`, `auth`, `rest`, `kong` and `storage` services and the accounts from `node scripts/local-qa-fixtures.mjs`; each run creates labelled `E2E panel <run>` records and archives its classes afterwards.

## Configuration and secrets

Copy `ByteQuest-Web-Dashboard/.env.example` to `ByteQuest-Web-Dashboard/.env.local` and provide the shared Supabase URL and browser-safe publishable/anonymous key. The Supabase service-role and OpenRouter keys are server-only and must never be placed in Flutter assets or variables prefixed with `NEXT_PUBLIC_`. Set `BYTEQUEST_E2E_PASSWORD` locally before running authenticated lifecycle scripts. The mobile app keeps its local `.env` for the Supabase URL and anonymous key; it is gitignored.

Never commit service-role keys, database passwords, access tokens, or local environment files.

## Documentation

Current acceptance, architecture, assessment, security, mobile, and deployment records are in `docs/`. Files under `docs/archive/` are retained historical records and are not current implementation guidance. Official TESDA source material and project-approved operational decisions remain distinct from gamification rules; ByteQuest does not issue TESDA certification or imply TESDA endorsement.
