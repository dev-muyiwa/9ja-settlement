# Bundul Assessment

This repository contains a NestJS application plus a local-only automation script for Paramount Plus sign-in. The automation is a CLI tool that accepts credentials from the terminal and prints logs to stdout/stderr. No HTTP APIs are exposed for the automation.

## Contents
- NestJS backend (auth, users, database, logging)
- CLI automation in `src/automation/paramount-plus-login.ts`
- Prisma for database schema and migrations

## API Documentation
- API Docs: [Postman Documentation](https://documenter.getpostman.com/view/42227725/2sB3QNp8jn)

## Tech Stack
- NestJS 11, TypeScript
- Prisma ORM, PostgreSQL
- Puppeteer (automation)
- Winston (logging)
- Jest (testing)

## Prerequisites
- Node.js 18+
- npm (bundled with Node.js)
- PostgreSQL 16+ (for app features that use the DB)
- Google Chrome (recommended for the automation; system Chrome reduces bot detection)

## Getting Started
1. Install dependencies:
   - `npm install`
2. Create a `.env` file in the project root (see Environment section below).
3. (Optional) Prepare the database if you plan to run the Nest app features:
   - `npx prisma generate`
   - `npx prisma migrate deploy`

## Environment Variables
Create `.env` in the project root for the Nest application:
- `DATABASE_URL=postgresql://<username>:<password>@<host>:<port>/<database>`
- `PORT=3000`
- `JWT_SECRET=<your_jwt_secret>`

The automation CLI can also read credentials from environment variables (optional):
- `PARAMOUNT_EMAIL=<your_email>`
- `PARAMOUNT_PASSWORD=<your_password>`
- `HEADLESS=true` (force headless; not recommended due to bot detection)
- `CHROME_PROFILE_DIR=<path_to_chrome_user_profile>` (helps reduce bot detection)

### Windows example (PowerShell)
```powershell
$env:CHROME_PROFILE_DIR="$env:LOCALAPPDATA\Google\Chrome\User Data"
```

## Run the Nest App (optional)
- Dev mode: `npm run start:dev`
- Prod build: `npm run build` then `npm run start:prod`

## Automation: Paramount Plus Login (CLI)
The automation is a script, not an API. It opens a real browser (non-headless by default), navigates to the Paramount Plus sign-in page, fills credentials, and logs status to the terminal.

### Usage
- Positional arguments (email password):
  - `npm run paramount-login -- <email> <password>`
- Named flags:
  - `npm run paramount-login -- --email <email> --password <password>`
- Direct via ts-node:
  - `npx ts-node src/automation/paramount-plus-login.ts --email <email> --password <password>`
- Help:
  - `npm run paramount-login -- --help`

### Behavior
- Prints detailed progress logs to the terminal.
- Exits with code `0` on success; `1` on failure.
- Uses your system Chrome when available; falls back to bundled Chromium.
- Sets realistic headers and environment to reduce bot detection (user agent, sec-ch-ua, languages, timezone, navigator flags).

### Tips to Reduce 403/Forbidden/Bot Detection
- Use your real Chrome profile:
  - Set `CHROME_PROFILE_DIR` to your Chrome user data path.
- Keep the browser visible (do not set `HEADLESS=true`).
- Try again after a short wait; edge/CDN caches can temporarily block.
- If you see a CAPTCHA/interstitial, report details so we can add a warm-up/referrer flow or geolocation tweaks.

## Logs
- CLI logs appear in your terminal.
- Application logs may also be written under `logs/` if the Nest logger is active.

## Scripts
- `start`, `start:dev`, `start:prod`: Run the Nest app
- `build`: Compile the app
- `test`, `test:e2e`: Run tests
- `paramount-login`, `paramount-login:headless`: Run the automation (CLI)

## Project Structure (partial)
```
src/
  app.module.ts
  auth/
  users/
  database/
  logger/
  automation/
    paramount-plus-login.ts   # CLI automation script (entry point)
    automation.config.ts      # (supporting config if needed)
```

## Troubleshooting
- Installation issues: delete `node_modules` and `package-lock.json`, then `npm install`.
- Prisma/DB connection: verify `DATABASE_URL` and that PostgreSQL is running.
- Puppeteer/Chrome not launching: ensure Chrome is installed or remove `channel: 'chrome'` usage; try without `CHROME_PROFILE_DIR`.
- 403/Forbidden at login: see the tips above; using your profile often helps.

## Security Notes
- Do not commit real credentials.
- Prefer using environment variables or a secure .env file (excluded from VCS).
- The automation only logs to your terminal; ensure you run it in a trusted environment.

## License
UNLICENSED (internal assessment) 

