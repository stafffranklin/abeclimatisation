<?php
/**
 * Notifications push (Web Push, clés VAPID).
 * Le contenu est chiffré pour le téléphone (RFC 8291, aes128gcm) : la notification
 * s'affiche même si le téléphone n'a pas encore de réseau pour interroger le serveur.
 * Sans clés de chiffrement (anciens abonnements), envoi vide : le service worker
 * demande alors la dernière notification au serveur.
 */
declare(strict_types=1);

function b64u(string $s): string { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); }

function vapid_keys(): array {
    $pem = setting('vapid_private');
    if (!$pem) {
        $k = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
        openssl_pkey_export($k, $pem);
        setting('vapid_private', $pem);
    }
    $k = openssl_pkey_get_private($pem);
    $d = openssl_pkey_get_details($k);
    $pub = "\x04" . str_pad($d['ec']['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['ec']['y'], 32, "\0", STR_PAD_LEFT);
    return [$k, b64u($pub)];
}

function der_to_raw(string $der): string {
    $p = 2; if (ord($der[1]) & 0x80) $p += ord($der[1]) & 0x7f;
    $p++; $lr = ord($der[$p++]); $r = substr($der, $p, $lr); $p += $lr;
    $p++; $ls = ord($der[$p++]); $s = substr($der, $p, $ls);
    $r = str_pad(ltrim($r, "\0"), 32, "\0", STR_PAD_LEFT); $s = str_pad(ltrim($s, "\0"), 32, "\0", STR_PAD_LEFT);
    return $r . $s;
}

function vapid_header(string $endpoint): string {
    [$key, $pub] = vapid_keys();
    $u = parse_url($endpoint);
    $aud = $u['scheme'] . '://' . $u['host'];
    $h = b64u(json_encode(['typ' => 'JWT', 'alg' => 'ES256']));
    $c = b64u(json_encode(['aud' => $aud, 'exp' => time() + 12 * 3600, 'sub' => 'mailto:info@abeclimatisation.com']));
    openssl_sign($h . '.' . $c, $sig, $key, OPENSSL_ALGO_SHA256);
    return 'vapid t=' . $h . '.' . $c . '.' . b64u(der_to_raw($sig)) . ', k=' . $pub;
}

function b64ud(string $s): string { return (string)base64_decode(strtr($s, '-_', '+/') . str_repeat('=', (4 - strlen($s) % 4) % 4)); }
function hmac(string $k, string $d): string { return hash_hmac('sha256', $d, $k, true); }

/** Chiffre le contenu pour un abonnement (RFC 8291 / RFC 8188, aes128gcm). */
function push_encrypt(string $payload, string $p256dh, string $authB64): ?string {
    $ua = b64ud($p256dh); $auth = b64ud($authB64);
    if (strlen($ua) !== 65 || strlen($auth) < 16) return null;
    $eph = openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']);
    $d = openssl_pkey_get_details($eph);
    $as = "\x04" . str_pad($d['ec']['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['ec']['y'], 32, "\0", STR_PAD_LEFT);
    $pem = "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $ua), 64, "\n") . "-----END PUBLIC KEY-----\n";
    $uaKey = openssl_pkey_get_public($pem); if (!$uaKey) return null;
    $secret = openssl_pkey_derive($uaKey, $eph, 32); if (!$secret) return null;
    $ikm = hmac(hmac($auth, $secret), "WebPush: info\0" . $ua . $as . "\x01");
    $salt = random_bytes(16);
    $prk = hmac($salt, $ikm);
    $cek = substr(hmac($prk, "Content-Encoding: aes128gcm\0\x01"), 0, 16);
    $nonce = substr(hmac($prk, "Content-Encoding: nonce\0\x01"), 0, 12);
    $ct = openssl_encrypt($payload . "\x02", 'aes-128-gcm', $cek, OPENSSL_RAW_DATA, $nonce, $tag);
    if ($ct === false) return null;
    return $salt . pack('N', 4096) . chr(65) . $as . $ct . $tag;
}

/** Envoie la notification à tous les appareils des personnes visées. Retourne le code HTTP de chaque envoi. */
function push_users(array $userIds, ?array $n = null): array {
    $res = [];
    if (!$userIds || !function_exists('curl_init')) return $res;
    $in = implode(',', array_map('intval', $userIds));
    foreach (all("SELECT * FROM push_subs WHERE user_id IN ($in)") as $s) {
        $body = ''; $hdr = ['TTL: 172800', 'Urgency: high', 'Authorization: ' . vapid_header($s['endpoint'])];
        if ($n && $s['p256dh'] && $s['auth']) {
            $count = (int)val('SELECT COUNT(*) FROM notifs WHERE user_id=? AND lu=0', [$s['user_id']]);
            $enc = push_encrypt(json_encode($n + ['count' => $count], JSON_UNESCAPED_UNICODE), $s['p256dh'], $s['auth']);
            if ($enc !== null) { $body = $enc; $hdr[] = 'Content-Encoding: aes128gcm'; $hdr[] = 'Content-Type: application/octet-stream'; }
        }
        $hdr[] = 'Content-Length: ' . strlen($body);
        $ch = curl_init($s['endpoint']);
        curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_HTTPHEADER => $hdr]);
        $out = curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $err = curl_error($ch);
        curl_close($ch);
        $res[] = ['id' => (int)$s['id'], 'user_id' => (int)$s['user_id'], 'code' => $code, 'host' => parse_url($s['endpoint'], PHP_URL_HOST), 'err' => $err ?: ($code >= 400 ? mb_substr((string)$out, 0, 160) : '')];
        if ($code === 404 || $code === 410) q('DELETE FROM push_subs WHERE id=?', [$s['id']]);
        else q('UPDATE push_subs SET last_code=?, last_t=? WHERE id=?', [$code, now_ms(), $s['id']]);
    }
    return $res;
}
