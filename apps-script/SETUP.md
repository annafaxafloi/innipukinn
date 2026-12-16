# Connecting the forms (about 15 minutes, once)

## 1. MailerLite (Púkaklúbburinn)
1. MailerLite > Integrations > API > Generate new token. Copy it.
2. MailerLite > Subscribers > Groups > open "Púkaklúbburinn" (create it if needed). The number in the address bar is the group ID.
3. Put both in `innipukinn-config.php` (step 4).

## 2. Drive folder for artist uploads
1. In the festival shared drive, create a folder, for example "Innipúkinn 2027 / Innsent frá listamönnum".
2. Open it. The long ID at the end of the address (after `/folders/`) is the folder ID.

## 3. Apps Script in the master sheet
1. Open "Innipúkinn 2027 - Masterskjal" > Extensions > Apps Script.
2. Delete what's in Code.gs and paste in the contents of `Code.gs` from this folder. Save.
3. Project Settings (gear icon) > Script properties > add:
   - `UPLOAD_FOLDER_ID` = the folder ID from step 2
   - `NOTIFY_EMAIL` = puki@innipukinnfestival.is
   - `SITE_ORIGIN` = https://innipukinnfestival.is
   - `TURNSTILE_SECRET` = only if you set up Cloudflare Turnstile (optional)
4. Deploy > New deployment > type "Web app".
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Deploy, approve the permissions, copy the Web app URL (ends in `/exec`).
5. Reload the sheet. A new "Innipúkinn" menu appears.

## 4. Settings file on the server
1. In Hostinger File Manager, go to `domains/innipukinnfestival.is/` (the folder that contains `public_html`, not inside it).
2. Upload `config.sample.php` there and rename it to `innipukinn-config.php`.
3. Edit it and fill in the MailerLite token, group ID and the Apps Script URL.

## Day to day
- Booking tab: set an artist to Confirmed, then Innipúkinn menu > "Create form links for confirmed artists". Send each artist their link.
- When an artist submits, their row appears in Artists, "Info received" turns to Yes in Booking, and you get an email.
- Applications and volunteers land in their tabs with status New, and you get an email for each.

## If you change Code.gs later
Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy. The URL stays the same.
