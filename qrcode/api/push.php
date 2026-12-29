<?php
/**
 * Notifications push (Web Push, clés VAPID), sans contenu chiffré :
 * le téléphone est « réveillé », puis le service worker demande au serveur
 * la dernière notification non lue et l'affiche.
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

function push_users(array $userIds): void {
    if (!$userIds || !function_exists('curl_init')) return;
    $in = implode(',', array_map('intval', $userIds));
    foreach (all("SELECT id, endpoint FROM push_subs WHERE user_id IN ($in)") as $s) {
        $ch = curl_init($s['endpoint']);
        curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => '', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6,
            CURLOPT_HTTPHEADER => ['TTL: 86400', 'Urgency: high', 'Content-Length: 0', 'Authorization: ' . vapid_header($s['endpoint'])]]);
        curl_exec($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($code === 404 || $code === 410) q('DELETE FROM push_subs WHERE id=?', [$s['id']]);
    }
}
