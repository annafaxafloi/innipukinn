<?php
// Public settings the forms need in the browser. Nothing secret here.
require __DIR__ . '/_lib.php';
$c = cfg();
header('Cache-Control: max-age=300');
json_out([
    'appsScriptUrl' => $c['APPS_SCRIPT_URL'] ?? '',
    'turnstileSiteKey' => $c['TURNSTILE_SITE_KEY'] ?? '',
]);
