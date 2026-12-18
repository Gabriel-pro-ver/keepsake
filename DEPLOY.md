# Putting Keepsake online (Cloudflare Pages)

## 1. Deploy the website
1. Cloudflare dashboard > **Workers & Pages** > **Create** > **Pages** > **Connect to Git** > choose `keepsake`.
2. Build command: `npm run build`. Output directory: `dist`. Production branch: `main`.
3. Environment variables (Settings > Variables, "Production"):
   - `VITE_SUPABASE_URL` = https://hnlhzrwygwozysdjivgp.supabase.co
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = the `sb_publishable_...` key (safe to be public)
   - `VITE_WHOP_PASS_URL` = https://whop.com/growth-catalyst-coaching-courses-73d7/christmas-pass
   - `VITE_WHOP_PLUS_URL` = https://whop.com/growth-catalyst-coaching-courses-73d7/keepsake-plus-b0
   - `VITE_THEME` = Christmas
4. Save and deploy. You get a `https://keepsake-xxx.pages.dev` address. Family links look like `/s/<id>`; `wrangler.jsonc` (single-page-app mode) makes them work. Cloudflare's newer screen uses deploy command `npx wrangler deploy`, which reads that file.

## 2. Tell Supabase the address
Supabase > Authentication > URL Configuration: set **Site URL** to your live address.

## 3. Switch on payments
1. Supabase > Edge Functions > Secrets, add: `WHOP_WEBHOOK_SECRET` (the `ws_...` value), `WHOP_PASS_ID` = `prod_pDbtCLaNcazbS`, `WHOP_PLUS_ID` = `prod_x9ydbrvVebwoy`.
2. Whop > Developer > Webhooks > add endpoint `https://hnlhzrwygwozysdjivgp.supabase.co/functions/v1/whop-webhook`, event `payment.succeeded`.
3. Test with a real payment of the cheapest plan, then refund it in Whop.

## 4. Songs
Secrets: `MUSIC_COZY`, `MUSIC_PARTY`, `MUSIC_NOSTALGIC`, `MUSIC_TRAILER` (https links to licensed files) and the matching `..._BPM` (and optional `..._OFFSET` = seconds to the first beat).

## 5. Going live with films
Replace `SHOTSTACK_API_KEY` with the PRODUCTION key and set `SHOTSTACK_ENV` to `v1`. Sandbox films are watermarked.

## Known gaps (do in January)
Password reset, email verification, Whop cancellation handling, deleting free users' uploads after about 7 days, Google sign-in.
