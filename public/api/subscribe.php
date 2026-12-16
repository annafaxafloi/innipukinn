<?php
// Púkaklúbburinn sign-up: adds the email (and name, if given) to MailerLite.
require __DIR__ . '/_lib.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') json_out(['ok' => false, 'error' => 'method'], 405);
$in = json_decode((string)file_get_contents('php://input'), true) ?: $_POST;

if (!empty($in['website'])) json_out(['ok' => true]);               // honeypot: pretend it worked
if (!rate_limit('sub', 5, 3600)) json_out(['ok' => false, 'error' => 'slow-down'], 429);

$email = strtolower(trim((string)($in['email'] ?? '')));
$name = mb_substr(trim((string)($in['name'] ?? '')), 0, 80);
$lang = ($in['lang'] ?? 'is') === 'en' ? 'en' : 'is';
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 254) json_out(['ok' => false, 'error' => 'email'], 422);

$c = cfg();
$key = $c['MAILERLITE_API_KEY'] ?? '';
$group = (string)($c['MAILERLITE_GROUP_ID'] ?? '');
if (!$key) json_out(['ok' => false, 'error' => 'not-configured'], 500);

$body = ['email' => $email];
if ($name !== '') $body['fields'] = ['name' => $name];
if ($group !== '') $body['groups'] = [$group];

$ch = curl_init('https://connect.mailerlite.com/api/subscribers');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 15,
    CURLOPT_HTTPHEADER => ['Authorization: Bearer ' . $key, 'Content-Type: application/json', 'Accept: application/json'],
    CURLOPT_POSTFIELDS => json_encode($body),
]);
$res = curl_exec($ch);
$code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($code === 200 || $code === 201) json_out(['ok' => true]);
error_log('MailerLite ' . $code . ': ' . substr((string)$res, 0, 300));
json_out(['ok' => false, 'error' => 'mailerlite'], 502);
