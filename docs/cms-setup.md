# Snap Stories CMS: preview, verification and launch

**Do not merge to main until the preview acceptance checklist passes and the owner approves.** Use the existing Netlify project. A Deploy Preview does not replace the production site. Do not run test data against production.

## 1. Supabase (preview first)

1. In the correct Supabase project, open **Connect** and copy the **Project URL**. Open **Settings → API Keys** and copy the **publishable key** (`sb_publishable_…`). These two values are intended for browser use. Do not copy a secret key, service-role key, database password, or connection string into Netlify for this CMS.
2. Open **SQL Editor → New query**. In the pull request's `supabase/migrations/` folder, open each migration in filename order, choose **Raw**, copy the complete contents into a fresh query, and click **Run**. Stop on errors rather than rerunning arbitrary fragments. Follow the seed instructions in `supabase/` before cutover. Use a test project or a clean project that is not yet serving production; don't run regression test fixtures in production.
3. Open **Authentication → Sign In / Providers** and disable **Allow new users to sign up**. Keep Email enabled. Do not enable public or anonymous signup. Under **Authentication → Users**, create or invite the first owner, use that person's work email, and copy their Auth user UUID. Do not share a password. Add that UUID to `public.profiles` using the SQL Editor as a project owner (replace the placeholders):
   ```sql
   insert into public.profiles (id, display_name, role, active)
   values ('AUTH-USER-UUID'::uuid, 'Snap Stories Owner', 'owner', true);
   ```
4. Under **Authentication → URL Configuration** add the exact preview URL ending in `/admin` (or the recovery path indicated in the dashboard). On launch set **Site URL** to the canonical live origin and add its exact recovery URL too. No broad wildcard that trusts previews for unrelated branches. Remove retired URLs.
5. Test password reset mail. Use [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) before handover if resets/invites must reach staff outside the Supabase project team: Supabase's default sender is restricted and rate-limited. Use a client-owned sender account, turn on available account MFA for infrastructure access, and keep two recovery-capable infrastructure owners where supported.

## 2. Cloudinary

In **Cloudinary Console → Settings → API Keys**, locate **Cloud name**, **API Key**, and **API Secret** under the correct product environment. Do not create public/unsigned presets for this CMS. Leave Cloudinary samples and unrelated assets alone. The CMS uploads as authenticated assets and its Netlify function verifies access; do not change their Cloudinary delivery type to `upload` (public). The CMS accepts JPEG/PNG/WebP up to 8 MB, or MP4/MOV up to 80 MB and 90 seconds. The server checks the stored asset before marking it ready. If the same free Cloudinary environment serves both preview and production, use CMS-specific assets and keep test data separate from approved originals. Use an entirely separate environment when available and approved.

## 3. Existing Netlify project (Deploy Previews context, not Production)

Open **Project configuration → Environment variables → Add a variable**. Select *Deploy Previews* rather than all deploy contexts on initial setup. Limit secrets to **Functions** when the account supports scope selection. On plans without scopes, set the values in Netlify anyway, never expose them via Vite, and only build trusted code with credentials present.

| Name | Value | Scope if available |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase Project URL | Builds and Functions |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key | Builds and Functions |
| `VITE_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | Builds and Functions |
| `CLOUDINARY_API_KEY` | Cloudinary API key | Functions; mark sensitive |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | Functions; mark sensitive |
| `VITE_CMS_REQUIRED` | `true` at production cutover; refuses builds missing Supabase configuration | Builds |

Set the public values and secret values in separate entries; none go in GitHub, screenshots, a client guide with real values, or ChatGPT. Existing environment variables such as the Google Maps option should be retained. For the public GitHub repository, in **Project configuration → Build & deploy → Continuous deployment**, leave untrusted deploys set to **Require approval** or **Build without sensitive variables**, not **Build without restrictions**. Only approve a reviewed, trusted preview. Prevent unreviewed code from running under the owners' Netlify credentials.

Use the preview URL on the pull request or in **Deploys**; changing settings alone does not rebuild an existing preview. Check that **Deploy Previews** are enabled. The checked-in config builds `dist` and handles SPA routes after functions; a direct refresh of `/`, `/admin`, and `/monthly-gallery` should load the corresponding page, not a 404. Function errors must be JSON/HTTP errors, not SPA HTML. Vite's ordinary preview does not run Netlify Functions; use Netlify Dev for local function integration.

Sources: [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Cloudinary credentials](https://cloudinary.com/documentation/developer_onboarding_faq_find_credentials), [Netlify environment variables](https://docs.netlify.com/build/environment-variables/get-started/), [Netlify Deploy Previews](https://docs.netlify.com/deploy/deploy-types/deploy-previews/).

## 4. Content cutover

- Before configuring a new CMS, the legacy site uses the same bundled public content. After enabling the CMS in production, keep `VITE_CMS_REQUIRED=true` so an accidentally incomplete configuration cannot rebuild to legacy mode. Load the seed and compare against current production: reels/links, review screenshots (check consent), package prices and quote rules, FAQs, cities, phone/WhatsApp and social links. Do not seed a mock review as a real customer review.
- Verify the owner and editor accounts, content order, chosen opening month in India time, and contact settings on the preview. Create a test album and upload an authorized test image/video. Verify the same video appears in all chosen destinations without a second Cloudinary asset. Archive and restore it, then verify logged-out access to a previously visible protected media URL returns no media after archive. A previously downloaded file cannot be revoked.
- Then enable the CMS using the seed/cutover instructions. Test intentional empty/unpublished sections and simulated service failure: old hardcoded entries must not reappear after activation. Do not disable CMS or roll back to a pre-CMS deploy to repair a content issue after cutover (it would serve bundled legacy content). Use a verified CMS-aware deploy and restore database content separately.
- Preserve bundled assets and existing externally hosted Instagram reels until matching media and permissions have been verified; don't try to download or rehost without the source files and rights. The site can stop linking to externally hosted reels, but it cannot revoke independently public Instagram URLs or historical public assets. Replace with originals uploaded privately via the CMS if the client requires archive access control.
- Review all items in the next section and get owner approval before merging. At launch copy only approved data, add production-specific values in the Production context, and verify the first production deploy directly. Avoid allowing an old preview to retain access to the production database after launch.

## 5. Acceptance checklist on hosted preview

- [ ] All three routes load directly and after refresh on the Netlify URL.
- [ ] Owner and editor sign in, refresh maintains session, logout removes access, password reset opens the correct host, an account without an active profile can't read/write staff data.
- [ ] Editor can edit content but cannot change role assignments or sensitive settings. Anonymous requests and fabricated/tampered sessions cannot upload, write, delete or read private media.
- [ ] Upload PNG/JPEG and MP4/MOV as supported; validate phone upload, progress, custom and automatic thumbnails, oversize/wrong-type handling, and genuine failures. Test Range playback and seek on mobile Safari and Android Chrome.
- [ ] Test homepage reorder, replacement, zero/one/many reels, and animation; test monthly current/default in IST, category filters, archives, playback, empty and error states. Published changes appear on refresh without any deployment.
- [ ] Publish/edit/archive a genuine review; verify photo permission and reusable media; verify package availability, displayed quote/price, and booking option agree.
- [ ] Booking uses a future calendar date, honors mandatory terms, allows manual venue/GPS/map pin, and **Continue** opens the correct prefilled WhatsApp draft (do not send a test to real customers). Creator application still opens its draft.
- [ ] Check existing logo/design/scroll camera, package and review cards, navigation and creator application. Check portrait/landscape and keyboard navigation.
- [ ] Test archive recovery, owner safeguards, and the activity trail. Physical deletion is intentionally separate from recoverable archive; verify the deleted asset cannot be referenced and replacement works after a failure.
- [ ] Record build/lint/test results, preview URL, provider account and backup owner, and cutover approver.

## 6. Ownership, backups and costs

Use a client-owned organization/account for GitHub, the existing Netlify project, Supabase, Cloudinary, the SMTP sender, and the domain registrar. Invite managers only to the CMS for daily editing, not to infrastructure. Confirm team transfer/ownership and billing before removing a previous owner; keep the existing production custom domain and DNS configuration. Record domain expiry/auto-renewal, registrar and DNS access, Netlify custom domains, recovery owners, SMTP setup, and monthly cost expectations in the client's private password manager or runbook. No credentials in this repo.

Use scheduled logical Supabase exports (schema + approved content; retain Auth/role recovery instructions securely), original media backups outside Cloudinary, plus a media manifest mapping originals to CMS records. Version, encrypt, and retain off-platform backups; periodically test restoring into an isolated project. A Git backup is not a database or Cloudinary backup. See [Supabase database backups](https://supabase.com/docs/guides/platform/backups).

Free capacity is finite and account-specific. Check [Supabase pricing](https://supabase.com/pricing) for database/egress/auth limits, [Cloudinary plan comparison](https://cloudinary.com/pricing/compare-plans) for shared storage, transformation and delivery credits, and [Netlify credit usage](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/) (some existing sites are on legacy pricing). Review usage after launch and monthly. Stream only when someone plays, trim reels, prefer vertical H.264 MP4 for compatible lightweight playback, upload thumbnails once, avoid bulk retries, and remove truly unused drafts after backup. Private delivery via Netlify consumes both Cloudinary and Netlify resources and cannot be publicly CDN-cached without weakening instant access revocation. If sustained playback hits limits after optimization, measure whether media egress or function requests dominate before considering any paid plan or a different authenticated delivery architecture. No paid plan is enabled here.
