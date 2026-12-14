# ByteQuest

ByteQuest is a gamified 2D simulation learning platform for Computer Systems Servicing (CSS) NC II. Learners practise hands-on missions in an Android app; instructors and administrators use a web dashboard to publish quizzes, evaluate work and release results in real time.

- **Landing page:** https://bytequest-landing.vercel.app
- **Web dashboard (instructor and admin):** https://bytequest-alpha.vercel.app
- **Android app (APK v1.2.0):** [GitHub release v1.2.0](https://github.com/Yukata02/bytequest-landing/releases/tag/v1.2.0)
- **User manual:** [downloads/ByteQuest_User_Manual.pdf](downloads/ByteQuest_User_Manual.pdf)
- **Demo video (9:38):** [resources/bytequest-demo.mp4](resources/bytequest-demo.mp4)

Team: Ivan Manguilimotan, John Lloyd Ganaban and Arthur Jhun General (BSIT 4D), Institute of Computing, Davao del Norte State College.

## Installation

### Learners: Android app

1. Requires Android 7.0 or newer and an internet connection.
2. On the phone, download `ByteQuest_v1.2.0.apk` from the [v1.2.0 release](https://github.com/Yukata02/bytequest-landing/releases/tag/v1.2.0). If Chrome warns about the file, tap **Download anyway**.
3. Open the downloaded file. When asked, allow **Install unknown apps** for your browser, then go back.
4. Tap **Install**, then **Open**.
5. Tap **Sign up** to create a learner account, or sign in with the account your administrator gave you.
6. To update, install the newer APK over the old one. Progress is stored online, so nothing is lost.

APK SHA-256: `CCA4444BCE54CCDC24E0248137BA6EF5D85A3A834F2DB9F15163DAC25AB54344`

### Instructors and administrators: web dashboard

Nothing to install. Open https://bytequest-alpha.vercel.app in a current browser and sign in with the account issued by the administrator.

## About this repository

This repository holds the public landing page. The sections below describe it.

## Landing page

A static, single-page site for ByteQuest. It has no build step, so any static host (Vercel, Netlify, GitHub Pages) can serve this folder as is.

### Sections

The design follows ByteQuest's own design system: Plus Jakarta Sans, electric blue `#0B63F6`, light surfaces, and the orange from the logo as the accent. The page has these sections, top to bottom:

1. **Hero:** a parts tray on an anti-static mat. Real component cutouts from the app's assets are installed one by one, next to the app and the mascot.
2. **Missions:** tabs for the four competencies, each listing its five real missions with a screen.
3. **Practice and assessment:** the two modes side by side, then the interaction loop.
4. **Results:** submit, then evaluate, then release, with the Evaluation Center and the learner's Progress screen.
5. **Demo:** the narrated video. A chapter timeline below it is sized to each chapter's length, followed by the current chapter's narration and the downloads.
6. **For the whole class:** analytics, then points and levels.
7. **Get started:** a learner card and an instructor card, then **Install the Android app**: version, requirements, the APK download, the user manual, and install steps.
8. **Footer:** team, group, institution and contact (all from `CONFIG`), and the TESDA disclaimer.

### Files

- `index.html`: the whole page, including its CSS and JavaScript.
- `images/`: the logo mark, the mascot, COC icons and part cutouts (WebP files taken from `ByteQuest-Mobile-App/assets`), and app screenshots. Class and learner names in the screenshots are sample data.
- `downloads/`: `ByteQuest_User_Manual.pdf` (copied from `docs/submission/`) and the Android release build. **Copy the APK here as `downloads/ByteQuest-v1.2.0.apk` before deploying.** APK files are gitignored, so either deploy from a folder that has it or point `CONFIG.apk` at a GitHub release asset.
- `resources/`: the demo video, poster, captions, chapters and transcript. These are copies from `docs/demo-video/`, which also has the scripts to re-render the video.

### Updating

The `CONFIG` block at the top of the script in `index.html` holds the settings you can change:

- `dashboard`: the instructor dashboard URL. It is currently `https://bytequest-alpha.vercel.app/`.
- `version`, `released`: shown on the install card.
- `apk`: the APK file or release link used by **Download APK**. Default `downloads/ByteQuest-v1.2.0.apk`.
- `manual`: the user manual PDF.
- `group`, `institution`, `contact`: shown in the footer; each line is hidden while empty.
- `team`: team member cards, for example `{ name: "Full Name", role: "System Developer", photo: "images/name.jpg" }`. The section shows no cards while this list is empty.

The capstone checklist requires the team, institution and contact on the page: fill them in before submission.

The same script holds the hero's tray parts in the `parts` array and the competencies and missions in the `cocs` array.

If you re-render the demo video, copy the new files from `docs/demo-video/` into `resources/`. The chapter buttons read their times from `resources/chapters.json`.

### Previewing locally

```powershell
python -m http.server 8000 --directory ByteQuest-Landing
```

Then open http://localhost:8000. Open the page through a local server: the chapter list does not load when `index.html` is opened directly from disk.

### Deploying to Vercel

Create a new Vercel project with `ByteQuest-Landing` as its root directory, the "Other" framework preset and no build command.
