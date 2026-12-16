# Rhishabh Portfolio

The original portfolio visual design and static content are preserved. CSS and JavaScript are split into maintainable files. A Supabase-powered owner dashboard is included at `/admin.html`.

## Run locally
Serve this folder with a local HTTP server (ES modules do not work reliably from `file://`). For example: `python -m http.server 8000`, then open `http://localhost:8000`.

## Supabase setup
1. Create a Supabase project.
2. Run `supabase/schema.sql` in the SQL Editor.
3. Run `supabase/policies.sql` to create the public image buckets and storage policies.
4. Deploy `supabase/functions/submit-contact` as a Supabase Edge Function. Set its `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `ALLOWED_ORIGIN` secrets. Keep the service-role key only in the Edge Function secrets.
5. Create your owner user in Supabase Authentication (disable public sign-ups after creation).
6. Copy that user's UUID and insert it into `public.owner_accounts`: `insert into public.owner_accounts(user_id) values ('YOUR_AUTH_USER_UUID');`
7. Put the Supabase project URL and publishable/anon key in `js/config.js`. The browser key is public by design; RLS must remain enabled. Never use the service-role key in this project.
8. Add or migrate projects and certificates through the dashboard. Existing bundled portfolio cards remain as a fallback until database records exist.

## Contact form note
The contact form calls the `submit-contact` Supabase Edge Function. It validates fields and rate-limits to five submissions per IP hash per hour. Configure `ALLOWED_ORIGIN` to your exact production origin. CAPTCHA is not included; add Turnstile or equivalent if you need stronger bot protection.

## Owner dashboard
Open `/admin.html` and sign in with the owner account. Owner access is enforced by `owner_accounts` and the `is_portfolio_owner()` database function. RLS policies restrict management operations and private messages.

## Deployment
### GitHub Pages (frontend hosting)
1. Push the contents of this folder to the root of a GitHub repository (for example, `RhishabhPortfolio`).
2. In GitHub, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select `main` and `/(root)`, then save.
4. Wait for the Pages deployment in the repository's **Actions** tab. The site URL will be `https://YOUR_GITHUB_USERNAME.github.io/RhishabhPortfolio/`.
5. Keep the Supabase project URL and publishable/anon key in `js/config.js`. These are public frontend settings; never put the service-role key here.
6. Set the Supabase Edge Function's `ALLOWED_ORIGIN` secret to `https://YOUR_GITHUB_USERNAME.github.io` (origin only; no repository path), so the contact form accepts requests from the published site.

GitHub Pages hosts only the frontend. Supabase remains responsible for authentication, database records, storage, and the contact-message Edge Function. No Netlify or Vercel account is needed. The public portfolio can still display its bundled content before Supabase is configured.

## Structure
- `index.html`, `admin.html`: page structure
- `css/`: tokens, public styles, components, admin and responsive styles
- `js/public/`: portfolio interactions and data rendering
- `js/admin/`: authentication, dashboard, CRUD and inbox modules
- `supabase/`: schema, policies and seed notes
- `images/`: original supplied portfolio images

## Current integration status
- Original static portfolio and hero/certificate interactions retained.
- Modular CSS/JS and dashboard interface implemented.
- Supabase integration is prepared but not connected until you add project credentials and run SQL.
- Database-backed projects/certificates replace bundled cards only when configured and records exist.
- Visitor analytics are not implemented.
