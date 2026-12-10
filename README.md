# Health Tracker

A mobile-first fitness and nutrition tracking web app for multiple users. Each person signs in with their own account, and their goals, food log, workouts and body measurements are stored separately and sync across their devices.

Live at **https://fitness.bains.com** (Vercel project `macro-tracker`).

## Features
- **Daily Dashboard** with live macro progress bars. You pick each day's type (training / rest / optional), and the targets follow it. New users start on neutral starter goals and are prompted to set their own.
- **Food Logger** with quick-add common meals, custom entries, per-meal grouping, and **photo scanning** that estimates macros from a picture of your plate
- **Workout Log** for type, duration, perceived effort, and notes, plus the last 7 days
- **Body Tracking** for weight / body fat / water / visceral fat (e.g. from a Withings scale), with per-metric goals and actual-vs-goal trend charts
- **Weekly Summary** with protein-hit / workout completion at a glance and a protein streak counter
- **Ask**: an AI chat for health, nutrition and training questions
- **Dark mode**, bottom nav, one-handed mobile layout, installable as a home-screen app

## How multi-user works
- **Accounts**: sign-in is handled by [Clerk](https://clerk.com). Who may sign up (open vs. invite-only) is set in the Clerk dashboard under *User & Authentication → Restrictions*.
- **Per-user storage**: `/api/state` verifies the Clerk session token and reads or writes only that user's data in Upstash Redis, under `ft:state:user:<userId>`. A user can't read or change anyone else's data.
- **Browser cache**: each user's data is also cached in `localStorage` under `ft_state_v1:<userId>`, with AI chat history under `ft_ask_messages_v1:<userId>`. All cached user data is wiped while the app is signed out. Local data is never copied into a newly signed-in account, so a shared browser can't leak one person's data to the next.
- **Email allowlist (backstop)**: if `ALLOWED_EMAILS` is set, the API checks the user's verified Clerk email against it, so even an account created despite Clerk's sign-up restrictions gets no data or AI access.
- **AI usage limits**: `/api/ask` and `/api/photo-macros` require sign-in and are capped per user per day (UTC), with counters kept in Redis. When Redis is unreachable, AI requests are refused.

## Stack
- Vite + React 19, Tailwind CSS v4
- Vercel serverless functions in `api/`
- Clerk for authentication
- Upstash Redis for per-user state and rate limits
- Vercel AI SDK through the Vercel AI Gateway (Claude Haiku for Ask, Claude Sonnet for photo scanning)

## Environment variables
| Variable | Purpose |
| --- | --- |
| `CLERK_PUBLISHABLE_KEY` (or `VITE_CLERK_PUBLISHABLE_KEY`) | Clerk frontend key, injected at build time |
| `CLERK_SECRET_KEY` | Verifies session tokens in the API |
| `KV_REST_API_URL` / `KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) | Upstash Redis connection |
| `AI_GATEWAY_API_KEY` | AI Gateway access when running outside Vercel (on Vercel the project's OIDC token is used) |
| `ALLOWED_EMAILS` | Optional. Comma-separated emails allowed to use the app's API (verified Clerk emails only). Anyone else signed in gets an "Invite only" screen. Unset = every signed-in user is allowed |
| `AI_ASK_DAILY_LIMIT` | Optional. Ask questions per user per day (default `50`) |
| `AI_PHOTO_DAILY_LIMIT` | Optional. Photo scans per user per day (default `20`) |

Installing Clerk and Upstash from the Vercel Marketplace sets their variables automatically. Pull them locally with `vercel env pull .env.local`.

## Develop
```bash
npm install
vercel dev   # runs the app and the /api functions together
```
`npm run dev` starts the Vite frontend only (http://localhost:5173). Sign-in works, but sync and AI calls to `/api` will fail without `vercel dev`.

## Build & deploy
```bash
npm run build
```
Outputs to `dist/`. Pushing to `main` deploys to production on Vercel; other branches get preview deployments.
