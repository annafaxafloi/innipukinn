<?php
// Copy this file to innipukinn-config.php in the folder ABOVE public_html
// (on Hostinger: domains/innipukinnfestival.is/innipukinn-config.php)
// and fill in the values. Never put it inside public_html.
return [
    // MailerLite: Integrations > API > Generate new token
    'MAILERLITE_API_KEY' => '',
    // MailerLite: Subscribers > Groups > Púkaklúbburinn, the number in the URL
    'MAILERLITE_GROUP_ID' => '',
    // Google Apps Script web app URL (Deploy > Manage deployments), ends in /exec
    'APPS_SCRIPT_URL' => '',
    // Optional: Cloudflare Turnstile site key. Leave empty to skip the bot check.
    'TURNSTILE_SITE_KEY' => '',
];
