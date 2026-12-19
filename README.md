# Visitinglink CRM • Bills update, December 19

For the live application on a Mac, follow START-HERE.txt. With Node 24 and your private database and administrator configuration in place, run `bash Start-CRM.command` in the project directory. The launcher uses http://127.0.0.1:3217/crm. The separate `npm run dev` command normally uses port 3000. Run only one at a time.

## Bills

- Open Bills to see invoices by date. Quotations, Proforma invoices and All follow. Existing sales invoices appear under Invoices and older estimates appear under Quotations. Original IDs and files stay in place.
- Amounts are initially hidden in both views. Select **View amount** for one document or expand **Payment summary** at the bottom for totals, receivables, GST and monthly reports. This controls visibility on screen. Any user with access to the document can reveal its amount. The separate Collection screen keeps its existing layout.
- Summary totals use active invoices matching the search and month, across tabs and status filters. Received is the amount recorded against those invoices, grouped by invoice month. It does not represent bank deposits by payment date. Quotations and proformas do not count as receipts.
- **Record payment** takes the new amount only. Work-plan invoices use project verification. Refresh an invoice after a balance conflict. **Create invoice** on an offer opens a draft to review. Save it to link the two records. A converted offer has **View invoice**. Existing invoices created independently of a quotation are never matched by name alone.
- The single-file offline sample opens Bills with fictional records. It saves sample edits in the browser only. The live build uses MongoDB. The sample cannot initiate real payments or send messages.

## Sales, appointments and delivery

- Open Sales and choose the charcoal **Update call** action to edit interest, record a call or review the linked package and payments. Save a new project in Start Work before sharing it. The desktop project editor opens the customer fields first.
- Appointments use Follow-up, Confirmed and Cancelled. Older completed meetings are included under Confirmed for display. Completing a delivery belongs in Tasks.
- Select a photo or **Unassigned** on a record to open the member grid. Search, filter by role or select the visible results. A filter change preserves other selections. The first appointment selection is the host. All active staff can be recipients, including the owner. Assignment of a visible record does not grant account management permissions.
- The owner can set a display name in Team → Edit name. This leaves the login and role intact.
- A package selection or a payment notice alone does not open a paid task. Verify the receipt against the merchant account. The first verified instalment or recorded payment on a linked invoice creates or updates the delivery task. A matching existing job keeps its assignees. For a new project job, Start Work delivery members carry over. Without them, look in Tasks → Unassigned. Sales contact ownership stays separate.
- Later instalments update the same work record. Clients retains billing history independently of the task. Deleting the job leaves it deleted after later payments. Back up the existing database before upgrading. On the first CRM read, paid linked records are checked for missing delivery entries. Test legacy imports on a staging copy first.

## Interactive sample

Run `node preview/build.cjs` in this folder to recreate the single-file sample, then open `Visitinglink-CRM-Preview.html` in Chrome. Search Appointments by name, phone number or service. Open Sales → Start Work → Save & create customer link → Preview to check Desktop and Phone. The sample uses fictional records and local browser storage. Project links are temporary. Use sample data only. The offline adapter does not provide a live gateway, email, authentication, shared storage or customer link hosting. Do not upload the sample as the live application.

For a sample payment, open Sales → Start Work → Save & create customer link → Simulate advance → Back to CRM. Open Update call for the same person, choose Verify payment, then check Tasks → Paid projects and Clients. This simulation is available only in the offline file.

For the optional browser smoke test, use a development environment with Playwright and Chromium available, then run `node tests/preview.cjs` and `node tests/bills.cjs` after building the sample. CHROMIUM_PATH may point to a local Chromium executable.

## Local login fix

Keep the original .env and .env.local when upgrading. The ZIP contains blank templates. From the folder with package.json run npm ci and npm run dev using Node 24. Local startup creates a missing SESSION_SECRET once, without printing it. For a local production build run npm run setup:local before npm run build and npm start. An existing key is retained. Keep the generated file private. Production and Vercel require an independent persistent SESSION_SECRET configured on the host. Never add it to a NEXT_PUBLIC variable.

Based on the December 16 CRM from the 2:25 pm preview, with its customer flow and QR. This is source code. It contains no customer database or production credentials.

## Before replacing an older version

Keep the old site, browser profile and any existing database intact. In each original browser use Sales → ☰ → Export CRM data. Keep the JSON files private. Back up the entire existing MongoDB database separately. A CRM export alone does not include account credentials, gateway state or every collection. Browser data that was already cleared cannot be reconstructed by this tool.

## Run and deploy

Use Node 24 and npm ci. Copy .env.example to .env.local on your development machine. Both shipped env files are intentionally empty. Set these privately.

- MONGODB_URI and MONGODB_DB must point to persistent MongoDB storage. Use a separate database for development. Keep production pointed to the same database across deployments. Set up full database backups and test restoration.
- ADMIN_USERNAME (owner email), ADMIN_PASSWORD (strong bootstrap password), ADMIN_NAME and SESSION_SECRET (unique random secret, at least 32 bytes). Use a separate random 64-character hex WEB_BACKUP_KEY for encrypted snapshots. Retain the key outside the repository.
- WEB_PUBLIC_URL is the app origin. Set RESEND_API_KEY and RESET_FROM_EMAIL for email recovery and the CLOUDINARY variables for hosted uploads. Configure Razorpay as described below.
- For a migration, import before the first sign-in. Otherwise use npm run dev and open http://localhost:3000/crm. Run npm test and npm run build for validation. Run npm start after building.
- Deploy the project root to Vercel as Next.js with the same variable names in private settings. Use npm run build to include the asset compilation step. Set the production HTTPS URL and confirm network access to MongoDB. Keep .env.local out of source control.

## One-time migration into an empty staging database

Use a trusted JSON export from the old CRM. Check the reported counts, especially unavailable records, before applying. Never import over a live database.

    node --env-file=.env.local scripts/import-records.mjs /private/backup.json
    node --env-file=.env.local scripts/import-records.mjs /private/backup.json --apply

The script does not merge multiple exports. Reconcile duplicates and missing records separately. If an import is interrupted, retry with a fresh staging database. Validate records, assignments, balances and linked files before switching over. Set fresh team PINs and reissue customer links. Reconcile outstanding payments separately.

## Team and project handoff

Sign in as Super Admin and create individual Team accounts with roles and PINs. Assign leads in Sales. For multiple owners choose the public representative under Start Work → Sales & team → Sales contact and save. Update name and photo in Team. Reopen the existing project link to check the contact. Keep customer links private. Staff must sign in individually.

The CRM and customer UI are under app/ and components/. Next.js routes under app/api and the catch-all route delegate to lib/server and backend. No separate Express service is required. The shared CRM document in business_state holds leads, team, tasks, appointments, billing and settings. Project links and details use portal_refs and portal_store. Other collections include billing_drafts, task_messages and gateway_links. Monitor document size as records and photos accumulate. Split large collections before reaching MongoDB's document limit. Only successfully saved changes survive browser removal.

## Payments

Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and a distinct RAZORPAY_WEBHOOK_SECRET. Configure payment_link.paid on the merchant dashboard at your HTTPS origin plus /api/razorpay using that webhook secret. Test with sandbox keys and an isolated database before going live. Never use NEXT_PUBLIC_ for these values.

Open Sales, Start Work and save. Send the customer link. Razorpay creates a fixed INR link using the current server-side instalment. The customer can check payment status or wait for the signed webhook. A matching receipt goes to Sales for final approval. Do not change pricing while a payment link is active. Reconcile interrupted reservations against the Razorpay reference before retrying.

The original image public/visitinglink-qr.webp is a static UPI QR. The payer enters the amount manually. I’ve paid via QR sends a notice only. Verify the actual credit in the business account before confirming in Start Work. Cancel other active payment links when switching methods. Never collect the same instalment twice.

## Catalogue, assignments and login

An active signed-in browser opens /crm without a second HTTP password prompt. The app session expires after 30 days or ends at logout or revocation. Disable any separate proxy password prompt at your own hosting layer if appropriate. Keep the app login enabled.

Super Admin → Packages → + Package updates the shared catalogue. The CRM checks for changes every 10 seconds outside modal forms. Visible customer pages check every 15 seconds when idle. Saved catalogue changes apply to open proposals in the same service category. This build marks individually edited package prices private. For older unconfirmed projects that predate this flag, review negotiated rates in staging before changing the catalogue. An accepted package keeps its saved schedule. The sales creator is the suggested contact on a new project. Team profiles are resolved on the server. This is a single company with multiple staff accounts, not separate vendor databases.

## Reproduce the browser checks

Use a completely isolated copy with a fresh local MongoDB on a dedicated port, MONGODB_DB=proof and disposable .env.local credentials. Never point this test at a live server. Start the production build on localhost:3000 using that same configuration. Install Playwright separately with npm install --no-save --package-lock=false playwright and run npx playwright install chromium. In another terminal run the following command. It creates test records and writes screenshots to the current directory. To repeat it use a new empty database instance.

    ALLOW_DISPOSABLE_TEST=yes node --env-file=.env.local tests/browser-proof.cjs


## Reproduce the database handoff test

Use a new disposable MongoDB instance and empty database named proof, separate from the browser test above. Build the project and start the test copy with WEB_PUBLIC_URL=http://127.0.0.1:3088 and the same private test variables in both terminals. The test creates test users, a project, payments and a deletion password, then removes its own test task. Never run on a shared or live instance.

    npm run build
    npm start -- -H 127.0.0.1 -p 3088

In the other terminal run the command below.

    ALLOW_DISPOSABLE_TEST=yes node --env-file=.env.local tests/handoff.cjs
