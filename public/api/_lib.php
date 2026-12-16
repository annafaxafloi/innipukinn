<?php
// Shared helpers for the small server-side endpoints.
// Settings live in innipukinn-config.php, one folder ABOVE public_html,
// so they are never served to the web. See config.sample.php.
declare(strict_types=1);

function cfg(): array {
    static $c = null;
    if ($c !== null) return $c;
    $paths = [dirname(__DIR__, 2) . '/innipukinn-config.php', __DIR__ . '/_config.php'];
    foreach ($paths as $p) {
        if (is_file($p)) { $c = require $p; return $c; }
    }
    return $c = [];
}

function json_out(array $data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

// Very small per-IP limit so a script can't flood the mailing list.
function rate_limit(string $bucket, int $max, int $seconds): bool {
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'x';
    $f = sys_get_temp_dir() . '/inni_' . $bucket . '_' . md5($ip);
    $now = time();
    $hits = is_file($f) ? array_filter(array_map('intval', explode(',', (string)file_get_contents($f))), fn($t) => $t > $now - $seconds) : [];
    if (count($hits) >= $max) return false;
    $hits[] = $now;
    @file_put_contents($f, implode(',', $hits), LOCK_EX);
    return true;
}
