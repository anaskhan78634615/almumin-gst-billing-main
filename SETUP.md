# GST-Billing: Delete upgrade

1. Export Backup Invoices from your existing app.
2. In Supabase SQL Editor run secure-delete-migration.sql after replacing REPLACE_WITH_COMPANY_EMAIL with the existing company Auth email. This preserves records but removes anonymous access and restricts all invoice operations to that account. For a fresh database use supabase-setup.sql instead.
3. Deploy updated files, retaining your own supabase-config.js. Login with company Auth credentials.
4. Expand Saved Invoices. Delete a test saved invoice, confirm, refresh on another device. Drafts are not deletable in this update.
5. Keep issued GST invoices for statutory recordkeeping; use Delete for unwanted test/duplicate records only where appropriate.

Existing open public access was unsafe for real customer records. The SQL migration is mandatory. No live database or browser testing was performed.
