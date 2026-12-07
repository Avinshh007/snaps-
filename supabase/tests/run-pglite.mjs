// Optional offline SQL smoke test. For example:
// npm install --prefix /tmp/snaps-db-test --no-audit --no-fund @electric-sql/pglite
// PGLITE_MODULE=/tmp/snaps-db-test/node_modules/@electric-sql/pglite/dist/index.js node supabase/tests/run-pglite.mjs
import { readFile } from 'node:fs/promises';
import { isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.PGLITE_MODULE;
const moduleSpecifier = modulePath && isAbsolute(modulePath) ? pathToFileURL(modulePath).href : modulePath || '@electric-sql/pglite';
const { PGlite } = await import(moduleSpecifier);
const db = new PGlite();

async function run(relativePath) {
  await db.exec(await readFile(new URL(relativePath, import.meta.url), 'utf8'));
  console.log('PASS ' + relativePath);
}

try {
  // Only Supabase's auth schema/JWT helper are emulated; the SQL and RLS run in PostgreSQL.
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    grant usage on schema auth to anon,authenticated;
  `);
  await run('../migrations/20261206201000_cms_schema.sql');
  await run('../migrations/20261206202000_cms_legacy_content.sql');
  await run('./cms_rls.sql');
  await db.exec("update public.reviews set status='archived' where legacy_key='sc-1'");
  await run('../migrations/20261206202000_cms_legacy_content.sql');
  const check = await db.query("select status from public.reviews where legacy_key='sc-1'");
  if (check.rows[0]?.status !== 'archived') throw new Error('Seed rerun resurrected archived content');
  console.log('PASS legacy seed rerun does not resurrect archived content');
} finally {
  await db.close();
}
