# TemuTutor — backend starter (Neon + Express)

This update adds an initial Express API and Neon PostgreSQL connection while preserving the existing HTML, CSS, and JavaScript frontend.

## Requirements

- Node.js 20 or newer
- npm
- A Neon PostgreSQL connection string

## Setup

1. Open this project folder in VS Code.
2. Open the integrated terminal in the project root.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Copy `.env.example` to `.env`.
5. In Neon Console, open **Connect** for the `production` branch and `neondb` database. Copy the pooled connection string into `DATABASE_URL` in `.env`.
6. Keep the connection string private. Do not paste it into chat, frontend JavaScript, screenshots, or Git.
7. Start the app:

   ```bash
   npm run dev
   ```

8. Open `http://localhost:3000`.
9. Test `http://localhost:3000/api/health`. A successful response includes `"database":"connected"`.

## What this starter does

- Serves the existing static frontend from Express.
- Provides `GET /api` and `GET /api/health`.
- Connects to Neon using the `pg` Pool driver.
- Keeps database credentials on the server in `.env`.

## Important: not migrated yet

The existing `js/supabase.js` and frontend scripts are intentionally unchanged in this first backend step. Authentication and application API routes are not wired yet. Do not delete or disable the Supabase code until the replacement flows have been implemented and tested.

Neon's Managed Better Auth is hosted by Neon; it does not require us to run a separate Better Auth server. We will wire its SDK and the app's profile mapping in the next stage after verifying this API/database connection.
