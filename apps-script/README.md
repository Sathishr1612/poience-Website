# POIENCE enquiry endpoint: setup (about 15 minutes)

The website form posts to a small Google Apps Script. It stores each enquiry as one row in a private Google Sheet and emails the right team. There is no separate backend or admin dashboard: the team works from the Sheet.

## 1. Create the Sheet and script
1. Sign in with the POIENCE Google account and create a new Google Sheet named **POIENCE Enquiries**. Keep it private (do not share the link publicly).
2. In the Sheet, open **Extensions > Apps Script** and replace the contents of `Code.gs` with the file `apps-script/Code.gs` from this project.
3. Open **Project Settings > Script properties** and add:
   | Property | Value |
   |---|---|
   | `INFO_EMAIL` | the confirmed Info email on the poience.com domain (new customer enquiries go here) |
   | `SUPPORT_EMAIL` | `support@poience.com` once it is confirmed active (existing customer support goes here) |
   | `SHEET_ID` | optional. Only needed if the script is not attached to the Sheet |
4. Run the function `checkSetup` once and approve the permissions (Sheets and Gmail send). It only logs the settings, and sends nothing.

## 2. Deploy
1. **Deploy > New deployment > Web app**.
2. *Execute as*: **Me**. *Who has access*: **Anyone**.
3. Copy the **Web app URL** (it ends in `/exec`).
4. Paste it into `assets/js/config.js` as `ENQUIRY_ENDPOINT`, then publish the site.
5. Every time you change `Code.gs`, use **Deploy > Manage deployments > Edit > New version**, otherwise the live URL keeps running the old code.

## 3. Test before launch (do all of these)
- [ ] Submit a **new owner** enquiry: one row appears, the reference (`POI-yymmdd-0001`) is shown on the thank-you page, the Info email receives it.
- [ ] Submit an **existing owner/tenant support** enquiry: it goes to the Support email, not the Info email.
- [ ] Give an email address: the customer acknowledgement arrives.
- [ ] Double-click Send: still only one row.
- [ ] Type `=1+1` as the name: the Sheet shows the text, not a calculated value.
- [ ] Turn the endpoint off or break the URL: the form must show the failure message, never a fake success.

## How the website protects the form
- Server-side validation of every field and of the enquiry type list.
- Hidden honeypot field plus a minimum fill time to stop simple bots.
- A one-time key per page load, so repeated sends return the same reference and add no extra row.
- Values starting with `= + - @` are stored as plain text (no spreadsheet formula injection).
- No keys or emails are stored in the website code. The browser only knows the public `/exec` URL.

## Using the Sheet
Use a filter view on **Customer relationship** (New / Existing) and **Enquiry type**. Update the **Enquiry status** column by hand: New Enquiry, Contacted, Requirement Confirmed, Assessment/Inspection Scheduled, Quotation Shared, Awaiting Approval, Service Confirmed, In Progress, Completed, Closed.
