# ByteQuest — Evaluator test accounts

> Fill in the passwords **only in the copy you submit to the LMS**, never in the public repository.
> Create these accounts in the production project before submission: sign in as the
> administrator, open **Users → Create account**, then sign in once as each account and set the
> password below at the forced password-change screen.

| Role | Where to sign in | Email | Password | Notes |
|---|---|---|---|---|
| Administrator | https://bytequest-alpha.vercel.app/login | | | Full access: users, logs, settings |
| Instructor | https://bytequest-alpha.vercel.app/login | | | Owns the demo class "CSS NC II – Section A" |
| Learner | ByteQuest Android app (v1.2.0) | | | Enrolled in the demo class, has sample progress |

## What each account can verify

**Administrator**
1. Users → Create account → a temporary password is emailed (or shown once if email is not configured).
2. Users → open an account → *Issue temporary password*.
3. Activity logs → search a name, filter by *Sign-in, sign-out & passwords*, by role, outcome and date.
4. Notification bell → "Account created" notices from other administrators.

**Instructor**
1. Classes → demo class → assign a quiz or homework.
2. Notification bell → updates live when the learner submits (no refresh).
3. Evaluations → grade and release results.

**Learner**
1. App → Notifications → the new assignment appears in real time; mark read / unread.
2. Complete a mission and the assigned quiz/homework.
3. Sign out → *Forgot password* → reset by email link.

## Fresh sign-up (email verification)

Sign up in the app with any mailbox you can open. Sign-in is refused until the link in
"Confirm your ByteQuest email" is opened; the link lands on `/auth/confirmed`.
