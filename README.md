# Daily Tracker Quest

A local-first lifestyle RPG for **Season I — The Awakening**. Complete real activities, earn EXP and virtual Gold, and unlock original fantasy themes as your character levels up.

## Daily use on Windows

Use Node.js 22. Run `npm ci` and `npm run build` once after setup. Rebuild after pulling app updates. Run `npm ci` again when dependencies change.

Run `start-dtq.bat` from the repository folder to open the production app in Microsoft Edge. It reuses the local server on `http://127.0.0.1:5173` and serves the app at `/daily-tracker-quest/`. Run `start-dtq.bat stop` from a terminal to stop it. Close any Vite dev server occupying port 5173 before starting it.

The launcher keeps the default development origin, including its existing LocalStorage data. Use the same Edge profile. If your old URL used `localhost`, another port, or a hosted site, open that site first and use **Settings → Save Data → Export JSON**. Open the new URL, export any existing save there, then use **Import JSON** to restore the old save. Backups stay outside the repository.

Open the production app once while the server is running and allow the offline cache to finish. **Settings → Performance & Motion** offers Eco, Balanced, and Immersive. Balanced is the default. Immersive adds bounded visual effects and lets you toggle atmospheric particles. The setting is independent of the equipped theme.

## Development

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Vite prints the development URL. Use `npm run dev -- --port 5174` when the production launcher is already running. The preview is served under `/daily-tracker-quest/`.

Quest edits apply when a date is first recorded. Duration entries represent daily totals, and linked reading or drawing sessions supply a second total. The larger figure counts. Quest rewards reconcile with historical corrections, while one-time badges and already-unlocked themes carry forward. Gold purchases remain in the redemption history.

Your save lives in the browser for the current site. Use **Settings → Save Data** to export it before clearing browser data, changing browsers, or moving between the development and hosted versions.

## Vercel

Import the repository from GitHub into a Hobby workspace. Deploy `main` from the repository root. The checked-in configuration runs `npm run build` and publishes `dist` as a static Vite site. The same build also works at the local launcher's subpath and on GitHub Pages.

To move your existing save, open its original localhost URL in the browser profile you usually use. Go to **Settings → Save Data → Export JSON** and keep the file private. Open the Vercel URL in Edge, export any save it already contains, then choose **Import JSON** and confirm the restore. Check your character and a few old entries before putting the backup away. Importing into Vercel stores the records in that browser profile and leaves localhost data intact.

To install the app in Edge, open the Vercel production URL and select **Install this site as an app** from **Settings and more → Apps**, or use the install icon in the address bar. Open it online once so the offline cache can finish.

## GitHub Pages

The project base path is `/daily-tracker-quest/`. With publishing approval, choose **GitHub Actions** under the repository’s **Settings → Pages**, then manually run **Deploy to GitHub Pages** from `main`. The workflow tests and builds the app before uploading `dist`. Pushing to `main` does not trigger deployment.
