# Keepsake
Upload your moments, get a film, keep it in your vault. React + Vite front end, Supabase (auth, database, storage, edge functions), Shotstack (video), Whop (payments).

## Run it
    npm install
    npm run dev        # works with no keys at all (local demo mode)

Add keys from `.env.example` to `.env.local` to switch on the real backend.

## Backend
- `supabase/migrations/` : database, security rules, storage. Run in order.
- `supabase/functions/render` : paid users only; builds the film recipe and sends it to Shotstack.
- `supabase/functions/render-status` : collects the finished MP4 into our storage.
- `supabase/functions/whop-webhook` : unlocks a plan after a verified Whop payment.
- Looks live in `render/index.ts` (RECIPES). Seasonal colours live in `src/theme.ts`.
