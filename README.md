# EMS Campus Console

V1 event management system built on top of the cloned UI starter and adapted to your clarified workflow:

- student login with `registration number + phone number`
- hashed and salted student credentials
- local SQL-backed seed data using Node's built-in `node:sqlite`
- event registration for individual and team events
- individual examples such as dance and singing competitions
- team registration with roster capture
- judge approval/rejection for pending and waitlisted requests
- judge login and live score draft updates
- admin judge management with add/remove and event assignment controls
- admin visibility into team rosters and the live scoreboard
- admin event creation with team-size control
- judge score drafts that must be admin-validated before lock

## Seeded Student Login

- Name: `Nikchaya Lamsal`
- Registration Number: `202300302`
- Phone Number / V1 Password: `8436715819`

## Seeded Judge Logins

- `sandeep.judge` / `JUDGE1001`
- `aastha.judge` / `JUDGE1002`
- `prabin.judge` / `JUDGE1003`

## Routes

- `/` student portal and public leaderboard
- `/judge` judge request review and scoring panel
- `/admin` admin event setup, judge management, team overview, and scoreboard console

## Tech Stack

- Next.js 16
- React 19
- Tailwind CSS 4
- TypeScript
- Node.js 22
- SQLite via `node:sqlite`

## Getting Started

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

The default dev script uses webpack because Turbopack can panic on some Windows/OneDrive setups. To try Turbopack directly, run:

```bash
npm run dev:turbo
```

Open `http://localhost:3000`.

## Free Deployment on Vercel

This project is ready for Vercel's free Hobby plan as a demo deployment.

1. Push this folder to a GitHub repository.
2. Open `https://vercel.com/new` and import the repository.
3. Keep the detected framework as `Next.js`.
4. Add this environment variable in Vercel Project Settings:

```text
EMS_SESSION_SECRET=use-a-long-random-secret-here
```

5. Deploy. Vercel will run `npm install` and `npm run build`.

The deployed app uses `node:sqlite`, so `package.json` pins Node.js 22. On Vercel, the SQLite file is stored in `/tmp`; this is good for showing the project online for free, but the data can reset after a redeploy or cold start. For a real event with permanent registrations and scores, move the database to a hosted free-tier database such as Neon, Supabase, or Turso.

## Available Scripts

```bash
npm run dev
npm run dev:turbo
npm run build
npm run start
npm run lint
```

## Project Structure

```text
app/
  actions.ts        Server actions for login, registration, admin validation
  admin/page.tsx    Admin console
  judge/page.tsx    Judge scoring panel
  globals.css       Tailwind and visual theme
  layout.tsx        Root layout
  page.tsx          Student portal
lib/
  auth.ts           Signed session helper
  db.ts             SQLite schema, seed data, query helpers
data/
  ems.sqlite        Generated local database file on first run
```

## Notes

- The SQLite layer uses Node's experimental `node:sqlite` module in Node 22.
- This V1 keeps the login flow intentionally simple to match your college workflow, but the credentials are not stored in plain text.
- New events created from the admin console automatically get a default five-metric rubric and a starter advancement rule.
- Admin manages judges and event assignments; assigned judges maintain request review and score drafts.
