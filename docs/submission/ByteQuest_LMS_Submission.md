# ByteQuest — Final capstone submission

Fill in every blank before submitting. Rename files with your group number
(e.g. `Group07_ByteQuest_User_Manual.pdf`).

## Group

| Field | Value |
|---|---|
| Group number | |
| Project title | ByteQuest: A Gamified 2D Simulation Platform for Computer Systems Servicing NC II |
| Institution | |
| Program / section | |
| Adviser | |

| Member | Role |
|---|---|
| | Project manager / |
| | Mobile developer |
| | Web developer |
| | Database / QA |

## Links

| Deliverable | Link |
|---|---|
| GitHub repository (evaluator access granted) | https://github.com/mikeangelocasono/ByteQuest-Capstone-Project |
| Hosted web dashboard | https://bytequest-alpha.vercel.app |
| Landing page (APK download) | |
| APK direct download (v1.2.0) | |
| Demo video | |

## Files attached to the LMS

| File | Description |
|---|---|
| `GroupXX_ByteQuest_User_Manual.pdf` | User manual for learners, instructors, and administrators |
| `GroupXX_ByteQuest_Feature_Evidence.pdf` | Screenshot proof of each required feature |
| `GroupXX_ByteQuest_v1.2.0.apk` | Android release build |
| `GroupXX_ByteQuest_Demo.mp4` | Full demo video (or link) |
| `GroupXX_ByteQuest_Test_Accounts.pdf` | One account per role (from `ByteQuest_Test_Accounts.md`) |

## Required features → where they are implemented

| Checklist requirement | Implementation |
|---|---|
| Real-time notifications | `notifications` table in Supabase Realtime; triggers in `supabase/migrations/20261113062554_learner_activity_notifications.sql` and `20261215090000_staff_notifications_and_account_security.sql`; learner screen `ByteQuest-Mobile-App/lib/screens/notifications/`; staff bell `ByteQuest-Web-Dashboard/src/components/notifications/NotificationBell.tsx`; deadline reminders `src/app/api/internal/notifications/deadline-reminders/route.ts` |
| Email verification on sign-up | `supabase/config.toml` (`enable_confirmations = true`), `supabase/templates/confirmation.html`, `src/app/api/auth/confirm/route.ts`, `src/app/auth/confirmed/page.tsx`, mobile sign-up dialog |
| Admin-created accounts with emailed temporary password + forced change | `src/app/api/admin/users/route.ts`, `src/app/api/admin/users/[id]/route.ts`, `src/lib/auth/account-security.ts`, `src/app/api/auth/change-password/route.ts`, `src/lib/auth/session-gate.ts`, `src/app/auth/change-password/page.tsx`, mobile `change_password_screen.dart` (forced mode) |
| Forgot / reset password | `src/app/api/auth/recovery/route.ts`, `src/app/auth/recover/page.tsx`, `supabase/templates/recovery.html`, mobile `forgot_password_screen.dart` |
| Activity logs | `audit_events` table; sign-in/out `src/app/api/auth/session-event/route.ts`; admin page with search and filters `src/app/logs/page.tsx` |
