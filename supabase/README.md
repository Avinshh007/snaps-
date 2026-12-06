# Snap Stories database setup

Run this first against a **staging/preview project**. Do not execute test fixtures on production. Keep public sign-ups off; a Supabase Auth account without an active CMS profile cannot manage anything.

1. In Supabase Dashboard, open your project and its **Connect** dialog. Copy the **Project URL** and **Publishable key** (`sb_publishable_…`). Put those into Netlify as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the correct deploy context. Do not use a secret/service-role key. See [Supabase API keys](https://supabase.com/docs/guides/api/api-keys).
2. Open **SQL Editor → New query**. Paste the entire [schema migration](migrations/20261206201000_cms_schema.sql) and click **Run**. After it succeeds, open a new query, paste the entire [legacy content migration](migrations/20261206202000_cms_legacy_content.sql), and click **Run**. The schema is a one-time migration. The seed has an internal receipt so rerunning it cannot restore deleted or archived migrated content. If managing the project with Supabase CLI, apply these same migrations through the CLI rather than also using the editor.
3. In **Authentication**, disable **Allow new users to sign up**, keep the email provider enabled, and make sure anonymous sign-ins are disabled. Under **Authentication → URL Configuration**, set **Site URL** to the correct canonical site for this database and add the exact approved origin and recovery path used by the dashboard for this deploy context. Do not allow a broad Netlify wildcard for a production database. See [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls).
4. In **Authentication → Users**, invite the first owner or create the account with the proper email verification workflow. Copy their **User UID** after creation. In **SQL Editor → New query**, run the following after replacing the two placeholders. Do not send an account password through chat.

   ```sql
   insert into public.profiles (id, display_name, role)
   values ('REPLACE_WITH_AUTH_USER_UID'::uuid, 'Snap Stories Owner', 'owner');
   ```

5. For future team members, first invite them in Supabase Auth. Then the active owner assigns the Auth UID a management profile in the CMS. An Auth invite alone does not grant CMS permission. Do not delete an owner's Auth account before transferring business access; the last active owner is protected in the database. Inactivity removes CMS access immediately, even with an existing Auth session.
6. On preview, sign in at `/admin`, verify CMS content and trial publish/archive workflows, confirm protected media and recovery work, and check commercial/contact values. The initial `cms_enabled` marker is **false** to keep the existing homepage during preparation. After verification and explicit production approval, an owner may switch it to true through Website Settings (or in SQL Editor with the update below). This switch is deliberately irreversible: afterwards a draft, unpublish or archive must never cause hardcoded content to return.

   ```sql
   update public.site_settings set value='true'::jsonb where key='cms_enabled';
   ```

## Migration and moderation

- The one-time seed preserves the four existing playable Instagram reel links and references their original bundled thumbnails. The code repository contains no source video for those reels. Do not copy media from Instagram automatically. When the client supplies an approved original, upload it once in the dashboard, place the new asset where needed, and archive the old placement after confirming the replacement.
- The seed preserves approved-on-site testimonial screenshots as legacy references and keeps the three unverified text stories already present in the source as **drafts**, never creating new endorsements. Before cutover confirm the original screenshot content and permission; archive any screenshot the client cannot approve. The old screenshots are already public static files. Archiving stops the new CMS from serving them in the UI, but cannot erase historic copies or cached public URLs. New uploads belong only in private managed storage.
- All package prices, booking options, terms, and contact values start from the original site. Terms and pricing are not changed by the migrations. The seed separates the existing booking cities from additional marquee locations. No invented offers, shoot dates, or monthly archives are seeded.
- Soft archive is the normal action and is reversible. Permanent Cloudinary deletion is owner-only, starts by locking the archived record and removing archived placements, and is blocked by live placements or image references. Delete results must be confirmed with Cloudinary before the database row is removed; retry failed deletes safely via the server.
- Use the documented backup and client account-transfer steps before handover. SQL migrations describe the schema and initial data; they are not a backup of client uploads and changes.

## Regression tests

On a disposable migrated Supabase PostgreSQL database, run [tests/cms_rls.sql](tests/cms_rls.sql) as `postgres` to exercise roles, publishing, archive/deletion and audit permissions. The test runs in a transaction and rolls back. For offline smoke tests, see the invocation in [tests/run-pglite.mjs](tests/run-pglite.mjs). The offline harness cannot test Supabase emails, hosted authentication, Netlify or Cloudinary.
