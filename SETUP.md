# GST-Billing — cloud, no login
WARNING: this is a public database configuration, suitable only for non-sensitive test data. Anyone with the public API can read, edit and delete saved invoices. Personal use does not make a public API private.

1. Back up existing cloud and local invoices separately before deploying.
2. In the existing Supabase project, verify billing_shared_invoices exists. If missing, run supabase-setup.sql first. Do not recreate or drop an existing table.
3. Only if intentionally enabling public access, run enable-public-cloud-delete.sql in SQL Editor. This replaces the named company-only policy if present. Review other existing policies separately.
4. Keep the existing project URL and publishable key in supabase-config.js. Never use a secret/service role key.
5. Deploy all files to the existing Vercel site. Remove obsolete login-only files from the deployed project. Refresh the page.
6. Test with a disposable invoice: save, refresh on another device, delete with confirmation, refresh on both devices. Cloud deletion is permanent. Existing local invoices are not automatically migrated; use Import Backup if appropriate.

No live database calls or browser tests were performed. No data was modified during packaging. Drafts and saved invoices retain the original cloud workflow. Only saved invoices have a delete button. For real customer records use authenticated or private access instead.
