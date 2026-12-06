# RAFIQ Supabase Auth and protected routes

## What this change adds
- Arabic RTL email/password sign-in using the existing Supabase project.
- Password reset email and password update flow.
- A protected `/account.html` route for active authenticated profiles.
- A protected `/admin.html` route requiring an active `admin` profile and a successful `is_admin()` database RPC check.
- A reusable guard in `js/supabase-auth.js`.

## Existing security model
The existing `public.profiles` table is the source of application role and account status. Roles include `admin`, `family`, `caregiver`, `nurse`, and `physiotherapist`; statuses include `pending`, `active`, `suspended`, and `rejected`. Existing RLS policies and `public.is_admin()` remain authoritative. This change does not modify database schema, policies, users, or secrets.

## Required Supabase Dashboard configuration
In Authentication → URL Configuration:
- Set Site URL to `https://rafiq-lebanon.pages.dev`.
- Add `https://rafiq-lebanon.pages.dev/**` to Redirect URLs.
- Add any exact Cloudflare Pages preview URLs used for testing; do not use an unrestricted wildcard unless required by the team's preview workflow.

In Authentication → Providers → Email:
- Confirm Email provider is enabled.
- Set the desired email confirmation policy.
- Configure SMTP before relying on password-reset delivery.

## Route integration
For each existing private page, load the guard as a module before loading page data:
```html
<script type="module">
  import { requireAdmin } from "./js/supabase-auth.js";
  const auth = await requireAdmin();
  if (!auth) throw new Error("Access denied");
  // Only after this point initialize admin page data and actions.
</script>
```
Use `requireActiveUser()` for pages available to any active signed-in user, or `requireActiveUser(["family"])` for role-specific pages. The browser guard is a navigation/UI layer only: every sensitive table and operation must remain protected by RLS or a server-side authorization check.

## Important integration limitation
The current frontend repository root file `index.html` was inspected. No existing `admin.html`, `admin.js`, or Supabase browser client module was present at the checked root paths. Therefore this PR adds a protected admin route shell, not a replacement for an existing admin dashboard. Before merging, identify the actual dashboard implementation (if it is hosted in another path/repository) and add the guard before its data initialization.

## Test checklist before merge
1. Sign in with an existing active admin account; `/admin.html` should open.
2. Sign in with an active non-admin account; `/admin.html` should redirect to `/account.html`.
3. Sign in with pending/suspended/rejected profile; protected routes should deny access.
4. Signed-out visitor opening either protected route should be redirected to `/login.html`.
5. Verify password-reset email and return URL on the production domain.
6. Verify RLS denies direct API access even if a user bypasses the page guard.
7. Do not merge or deploy until the above checks pass and the dashboard integration is reviewed.

## Key handling
The browser uses only the Supabase publishable key. Never add a `service_role` key to browser code, GitHub frontend assets, or Cloudflare Pages public variables.
