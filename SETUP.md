# Secure GST Billing — existing project migration
1. Back up invoices and Business Data from the existing trusted browser. Store backups privately. Verify the admin UID in Authentication > Users matches auth.js and secure-migration.sql.
2. Disable public user signup in Supabase Authentication settings. Do not share the admin password or use a service role key in the browser.
3. In SQL Editor run secure-migration.sql. It replaces all policies on the dedicated existing invoice table and revokes anonymous table access. No invoice rows are changed. The old deployed app will temporarily lose cloud access until the new app is deployed. This is intentional to close public access promptly.
4. Replace project files with this ZIP, remove obsolete public SQL scripts from the repository, commit and deploy. Keep the existing publishable key. Sign in with the account created in Supabase.
5. Verify existing invoice count and totals. Test a disposable draft: edit, sync, delete, refresh. Verify logged-out access is denied. Test on another device. Never delete issued tax invoices without checking retention requirements.
6. Lock / Sign out is under Security. Session persistence is enabled. Only the specified UID has database access. If the account changes, update both the SQL and auth.js.

Limitations: customer overrides, product master and payment history remain browser-local as in the previous version. They are not secured by Supabase RLS or synchronized across devices; use a trusted browser profile and private backups. Payment validation is local only. This migration protects the invoice table, not other tables, storage, or any existing public copies. Review other grants, views and RPCs separately. No live database or browser tests were performed during packaging.
