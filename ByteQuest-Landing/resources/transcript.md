# ByteQuest demo transcript

## Intro (0:00)

This is ByteQuest, a 2D simulation learning platform for Computer Systems Servicing NC II. Everything in this video is the live production system: the web dashboard for administrators and instructors, and the Android app for learners, all connected to one Supabase backend.

## Admin: accounts (0:17)

Part one. The administrator. The administrator signs in to the web dashboard. The overview summarises active learners, instructors, classes and account status across the platform. Here the administrator creates a new learner account. Accounts are real Supabase Auth profiles, and every role or status change is enforced by the database and written to the audit log. Accounts can be searched and opened to manage the role, account status and student ID.

## Admin: audit log (1:06)

The audit log lists every high-impact event, such as account changes, grading and releases, with its actor and time. Administrators also manage audited system settings and review platform analytics, then sign out.

## Instructor: class setup (1:33)

Part two. The instructor. The instructor signs in to their own teaching workspace. The overview shows active learners, work awaiting review, and each learner's follow-up status. The instructor creates a new class, CSS NC II Demo Class, with its class code. Inside the class, the instructor searches for the learner by name or email, and enrolls them.

## Instructor: quiz review (2:18)

Next, a quiz on computer cabling. The instructor previews it exactly as a learner will see it. Every question, including AI drafted ones, must be reviewed and approved by the instructor before the quiz can be published.

## Live publish (2:49)

The instructor selects the demo class, sets a deadline and publishes. On the right is the learner's phone. Within seconds, the new quiz and a notification appear, with no refresh.

## Learner: sign in (3:10)

Part three. The learner, on the Android app. The learner app opens with a short onboarding. The learner signs in with the account the administrator created.

## Notifications (3:53)

The notification centre shows the new quiz. A notification can be marked as read, or as unread again.

## Quiz (4:19)

The learner opens the quiz briefing and starts. Answers save automatically: multiple choice, true or false, identification, a scenario question, and a scenario essay. A timer runs for the whole attempt. The learner submits. Because the quiz has an essay, the result shows awaiting instructor evaluation. Nothing is released automatically.

## Practice mission (5:20)

In Practice, the learner starts a timed COC practice session and opens Mission One, Identify Computer Parts and Tools. In phase one, each part is inspected in the 2D workspace, and each inspection reveals a technical observation. Phase two is a technical decision. The learner selects a safe work set, classifies the processor, memory and power supply, and matches each tool to its target. Wrong choices get specific technical feedback, never just wrong. Then the learner records an observation, runs the readiness test and reads the measured output. Confirming submits twenty three evidence events, and the backend verifies the work.

## Progress (6:44)

Progress, Rewards and Learn update straight away: one mission verified, seventy points, and a first achievement.

## Evaluation (7:07)

Back on the dashboard, the instructor opens the Evaluation Center. Quiz essays, technical assessments and homework move through evaluate, finalize and release. The instructor scores the essay against each rubric criterion and writes feedback for the learner.

## Live release (7:36)

Finalizing locks the scores. Only when the instructor clicks release can the learner see the result. Watch the phone: the notification arrives in real time.

## Released result (8:08)

The learner opens the notification and sees the released score, thirteen out of fourteen, with feedback on every question, the rubric scores, and the instructor's comments.

## Password recovery (8:29)

Finally, the learner logs out. Forgot password sends a recovery link by email, and the app confirms without revealing whether the account exists.

## Analytics and close (9:06)

Instructors also get live performance analytics, and exportable reports built from the same authoritative data. That is ByteQuest. Administrators govern accounts and audit. Instructors author, publish, evaluate and release. And learners practise in real 2D simulations, with every result coming from the backend, in real time. Thank you for watching.

