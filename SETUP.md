# GST-Billing — cloud, no login
WARNING: this is a public database configuration, suitable only for non-sensitive test data. Anyone with the public API can read, edit and delete saved invoices. Personal use does not make a public API private.

1. Back up existing cloud and local invoices separately before deploying.
2. In the existing Supabase project, verify billing_shared_invoices exists. If missing, run supabase-setup.sql first. Do not recreate or drop an existing table.
3. Only if intentionally enabling public access, run enable-public-cloud-delete.sql in SQL Editor. This replaces the named company-only policy if present. Review other existing policies separately.
4. Keep the existing project URL and publishable key in supabase-config.js. Never use a secret/service role key.
5. Deploy all files to the existing Vercel site. Remove obsolete login-only files from the deployed project. Refresh the page.
6. Test with a disposable invoice: save, refresh on another device, delete with confirmation, refresh on both devices. Cloud deletion is permanent. Existing local invoices are not automatically migrated; use Import Backup if appropriate.

No live database calls or browser tests were performed. No data was modified during packaging. Drafts and saved invoices retain the original cloud workflow. Only saved invoices have a delete button. For real customer records use authenticated or private access instead.

## Business upgrade
Existing cloud invoices are read without migration. Dashboard excludes drafts and uses the existing GST-inclusive calculation. Historical invoices are unverified until manually reconciled. New invoices saved on this browser are marked unpaid. Product master, customer overrides, payment history and verification are browser-local, not synchronized; use Backup Business Data and Import Business Data separately from invoice backup. No new public cloud permissions are added. Do not use the existing public invoice database for confidential customer data; private access is required before deploying financial records to cloud. The app opens on the original billing screen. Customer matching uses GSTIN or normalized name; verify ambiguous matches. Payment reversal removes the local entry. Existing invoice deletion remains available; avoid deleting invoices with payment history. Browser and live cloud testing are required before production use.

## Reviewed interface update
Menu now has five labeled groups. Saved invoices and pending drafts have separate red Delete buttons. Deletion checks payment records on this browser only; payment records on other devices are not visible. Back up invoices and business data before deployment. Keep issued tax invoices as required by law. No database migration is included in this update. Public cloud access remains unsafe for real customer records; use private access protection. Browser execution testing was blocked by the environment; JavaScript syntax and archive integrity were checked.

## Draft deletion fix
For an existing public test workspace with the earlier delete policy, run fix-draft-delete.sql in Supabase SQL Editor. This changes permissions only, not invoice records. Public access is unsafe for real customer data. Drafts have a separate delete confirmation and current-device pending writes are awaited before deletion.
