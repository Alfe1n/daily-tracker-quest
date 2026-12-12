# Daily Tracker Quest

A local-first lifestyle RPG for **Season I — The Awakening**. Complete real activities, earn EXP and virtual Gold, and unlock original fantasy themes as your character levels up.

## Run locally

Use Node.js 22.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Vite prints the development URL. The production preview is served under `/daily-tracker-quest/`. Open the production app online once so its service worker can cache the app for offline use.

Quest edits apply when a date is first recorded. Duration entries represent daily totals, and linked reading or drawing sessions supply a second total. The larger figure counts. Quest rewards reconcile with historical corrections, while one-time badges and already-unlocked themes carry forward. Gold purchases remain in the redemption history.

Your save lives in the browser for the current site. Use **Settings → Save Data** to export it before clearing browser data, changing browsers, or moving between the development and hosted versions.

## GitHub Pages

The project base path is `/daily-tracker-quest/`. With publishing approval, choose **GitHub Actions** under the repository’s **Settings → Pages**, then manually run **Deploy to GitHub Pages** from `main`. The workflow tests and builds the app before uploading `dist`. Pushing to `main` does not trigger deployment.
