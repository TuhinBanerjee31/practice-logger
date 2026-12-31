# Practice Logger

A **React + Vite + Supabase** self-practice tracker with a **3-minute countdown timer**, **15-second answer window**, **"Why?" reflection prompt**, **Review Queue**, **History**, and **Insights**.

## Local Development

1. Run [`supabase/schema.sql`](supabase/schema.sql) in your Supabase **SQL Editor**.
2. Copy `.env.example` to `.env` and add your Supabase **Project URL** and **Publishable key** (`sb_publishable_...`).
3. Install & start:
   ```bash
   pnpm install
   pnpm run dev
   ```
   Open `http://localhost:5173`.

## Deploy to Vercel (Free)

1. Push this repo to GitHub (`.env` is gitignored).
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add these two **Environment Variables** in Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
4. Click **Deploy**.
5. In **Supabase → Authentication → URL Configuration**, set **Site URL** (and add to **Redirect URLs**) to your live `https://your-app.vercel.app` URL.
